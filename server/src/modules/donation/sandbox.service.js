import { AppError, badRequest, conflict, notFound } from '../../shared/errors.js';
import { todayInVietnam } from '../../shared/clock.js';
import { isUuid, parseDonation, parsePage } from './donation.model.js';
const reply = (RspCode, Message) => ({ RspCode, Message });

export class SandboxService {
  constructor({
    gateway,
    sandboxRepository,
    donationRepository,
    campaignRepository,
    transactionManager,
    clock = () => new Date(),
  }) {
    Object.assign(this, {
      gateway,
      sandboxRepository,
      donationRepository,
      campaignRepository,
      transactionManager,
      clock,
    });
  }

  async settings() {
    return {
      provider: 'VNPAY',
      mode: this.gateway.hosted ? 'hosted-simulator' : 'local-simulator',
      configured: this.gateway.configured,
      available: await this.gateway.available(),
    };
  }

  serialize(session) {
    return {
      id: session.id,
      purpose: session.purpose,
      createdAt: session.createdAt,
      campaignId: session.campaignId,
      amount: session.amount.toString(),
      currency: 'VND',
      method: 'SANDBOX_GATEWAY',
      status: session.status,
      expiresAt: session.expiresAt,
      checkoutUrl:
        session.status === 'PENDING' && new Date(session.expiresAt) > this.clock() ? session.checkoutUrl : null,
      responseCode: session.responseCode,
      failureReason: session.failureReason,
      confirmedAt: session.confirmedAt,
    };
  }

  assertMatches(session, donorId, input) {
    if (
      session.purpose !== 'DONATION' ||
      session.donorId !== donorId ||
      session.campaignId !== input.campaignId ||
      session.amount !== input.amount ||
      session.message !== input.message ||
      session.isAnonymous !== input.isAnonymous
    ) {
      throw conflict('This confirmation ID was already used for a different request.', 'IDEMPOTENCY_CONFLICT');
    }
  }

  async create(donorId, campaignId, body, ipAddress) {
    const input = parseDonation(body, campaignId);
    return this.transactionManager.run(async (tx) => {
      await this.donationRepository.lockConfirmation(input.id, tx);
      const existing = await this.sandboxRepository.findById(input.id, tx);
      if (existing) {
        this.assertMatches(existing, donorId, input);
        return { session: this.serialize(existing), replayed: true };
      }
      if (await this.donationRepository.findDonationById(input.id, tx))
        throw conflict('This confirmation ID has already been used.', 'IDEMPOTENCY_CONFLICT');
      const campaign = await this.campaignRepository.findForUpdate(input.campaignId, tx);
      if (!campaign) throw notFound('The campaign could not be found.');
      if (!campaign.canReceiveDonation(todayInVietnam(this.clock())))
        throw conflict('This campaign is not accepting donations.', 'CAMPAIGN_NOT_ACCEPTING_DONATIONS');
      const checkout = this.gateway.createCheckout(input, this.clock(), ipAddress);
      const session = await this.sandboxRepository.insert(donorId, input, checkout, tx);
      return { session: this.serialize(session), replayed: false };
    });
  }

  async createTopUp(donorId, body, ipAddress) {
    // Share the integer-VND and confirmation-ID rules with donations, without campaign fields.
    const parsed = parseDonation({ donationId: body?.donationId, amount: body?.amount }, body?.donationId);
    const input = { id: parsed.id, amount: parsed.amount };
    return this.transactionManager.run(async (tx) => {
      await this.donationRepository.lockConfirmation(input.id, tx);
      const existing = await this.sandboxRepository.findById(input.id, tx);
      if (existing) {
        if (existing.purpose !== 'WALLET_TOP_UP' || existing.donorId !== donorId || existing.amount !== input.amount) {
          throw conflict('This confirmation ID was already used for a different request.', 'IDEMPOTENCY_CONFLICT');
        }
        return { session: this.serialize(existing), replayed: true };
      }
      if (await this.donationRepository.findDonationById(input.id, tx)) {
        throw conflict('This confirmation ID has already been used.', 'IDEMPOTENCY_CONFLICT');
      }
      if (!(await this.donationRepository.findWalletByUserId(donorId, tx))) {
        throw notFound('Your demo wallet could not be found.');
      }
      const checkout = this.gateway.createCheckout(input, this.clock(), ipAddress);
      const session = await this.sandboxRepository.insertTopUp(donorId, input, checkout, tx);
      return { session: this.serialize(session), replayed: false };
    });
  }

  async listTopUps(donorId, query) {
    const pagination = parsePage(query);
    const sessions = await this.sandboxRepository.listTopUps(donorId, pagination);
    return { items: sessions.map((session) => this.serialize(session)), ...pagination };
  }

  async getMine(donorId, id) {
    if (!isUuid(id)) throw notFound('The payment session could not be found.');
    const session = await this.sandboxRepository.findById(id);
    if (!session || session.donorId !== donorId) throw notFound('The payment session could not be found.');
    return this.serialize(session);
  }

  async simulate(donorId, id, body) {
    if (!this.gateway.hosted || !this.gateway.configured)
      throw new AppError(503, 'The hosted simulator is unavailable.');
    if (!['success', 'declined', 'cancelled'].includes(body?.outcome))
      throw badRequest('Choose a valid simulated payment outcome.');
    if (!isUuid(id)) throw notFound('The payment session could not be found.');
    const session = await this.sandboxRepository.findById(id);
    if (!session || session.donorId !== donorId || session.checkoutUrl !== this.gateway.hostedCheckoutUrl(session.id)) {
      throw notFound('The payment session could not be found.');
    }
    if (session.status !== 'PENDING') return this.serialize(session);
    const result = await this.confirmIpn(this.gateway.signHostedOutcome(session, body.outcome), donorId);
    if (result.RspCode === '03') throw conflict('This payment session has expired.', 'PAYMENT_EXPIRED');
    if (!['00', '02'].includes(result.RspCode))
      throw new AppError(503, 'Payment confirmation did not complete. Try again.');
    return this.getMine(donorId, id);
  }

  async confirmIpn(query, hostedDonorId = null) {
    // The hosted simulator has no public IPN sender; only the authenticated
    // owner can request server-generated notifications in this mode.
    if (Boolean(this.gateway.hosted) !== Boolean(hostedDonorId)) return reply('97', 'Invalid notification source');
    const verified = this.gateway.verifyIpn(query);
    if (!verified) return reply('97', 'Invalid checksum or notification');
    try {
      return await this.transactionManager.run(async (tx) => {
        await this.donationRepository.lockConfirmation(verified.id, tx);
        const session = await this.sandboxRepository.findById(verified.id, tx, true);
        if (!session) return reply('01', 'Order not found');
        if (
          hostedDonorId &&
          (session.donorId !== hostedDonorId || session.checkoutUrl !== this.gateway.hostedCheckoutUrl(session.id))
        )
          return reply('01', 'Order not found');
        if (verified.amount !== session.amount * 100n) return reply('04', 'Invalid amount');
        if (session.status !== 'PENDING') return reply('02', 'Order already confirmed');
        if (hostedDonorId && new Date(session.expiresAt) <= this.clock()) return reply('03', 'Order expired');
        if (session.purpose === 'WALLET_TOP_UP') {
          if (verified.success) {
            const wallet = await this.donationRepository.findWalletByUserId(session.donorId, tx, true);
            if (!wallet) throw notFound('Your demo wallet could not be found.');
            await this.donationRepository.updateWallet(session.donorId, BigInt(wallet.balance) + session.amount, tx);
          }
          await this.sandboxRepository.confirm(
            session.id,
            { ...verified, failureReason: verified.success ? null : 'PAYMENT_NOT_SUCCESSFUL' },
            tx,
          );
          return reply('00', 'Confirm Success');
        }
        const campaign = await this.campaignRepository.findForUpdate(session.campaignId, tx);
        const eligible = Boolean(campaign?.canReceiveDonation(todayInVietnam(this.clock())));
        if (verified.success && eligible) {
          await this.donationRepository.insertDonation(session.donorId, session, tx, 'SANDBOX_GATEWAY');
          await this.campaignRepository.addDonationAmount(session.campaignId, session.amount, tx);
        }
        await this.sandboxRepository.confirm(
          session.id,
          {
            ...verified,
            success: verified.success && eligible,
            failureReason:
              verified.success && !eligible
                ? 'CAMPAIGN_NOT_ACCEPTING_DONATIONS'
                : verified.success
                  ? null
                  : 'PAYMENT_NOT_SUCCESSFUL',
          },
          tx,
        );
        return reply('00', 'Confirm Success');
      });
    } catch (error) {
      console.error('Simulator IPN transaction failed:', error.code || error.name);
      return reply('99', 'Temporary error; retry notification');
    }
  }
}
