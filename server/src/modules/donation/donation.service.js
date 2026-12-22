import { AppError, conflict, notFound } from '../../shared/errors.js';
import { todayInVietnam } from '../../shared/clock.js';
import { assertMatchingDonation, isUuid, parseDonation } from './donation.model.js';

// PA3 Table 6.2.5, control 6 (UC-16 E3, E4, E5).
const FAILED = 'Something went wrong while recording your donation. Nothing was deducted from your demo wallet and no donation was recorded. Please try again.';
const CLOSED = 'This campaign no longer accepts donations. Nothing was deducted from your demo wallet. Choose another campaign to support.';

export class DonationService {
  constructor({ donationRepository, sandboxRepository, campaignRepository, transactionManager, clock = () => new Date() }) {
    Object.assign(this, { donationRepository, sandboxRepository, campaignRepository, transactionManager, clock });
  }

  async getWallet(userId) {
    const wallet = await this.donationRepository.findWalletByUserId(userId);
    if (!wallet) throw notFound('Your demo wallet could not be found.');
    return { ...wallet, currency: 'VND' };
  }

  async makeDonation(donorId, campaignId, body) {
    const input = parseDonation(body, campaignId);
    try {
      return await this.transactionManager.run((tx) => this.#record(tx, donorId, input));
    } catch (error) {
      if (error instanceof AppError) throw error;
      console.error(error);
      throw new AppError(500, FAILED, { code: 'DONATION_FAILED' });
    }
  }

  async #record(tx, donorId, input) {
    await this.donationRepository.lockConfirmation(input.id, tx);
    const existing = await this.donationRepository.findDonationById(input.id, tx);
    if (existing) {
      // Retry is checked before current eligibility/balance, including a campaign closed since success.
      assertMatchingDonation(existing, donorId, input);
      return { donation: existing, replayed: true };
    }

    if (await this.sandboxRepository.findById(input.id, tx)) {
      throw conflict('This confirmation ID belongs to a simulated payment session.', 'IDEMPOTENCY_CONFLICT');
    }

    // Lock order shared with other campaign writes: campaign first, then donor wallet.
    const campaign = await this.campaignRepository.findForUpdate(input.campaignId, tx);
    if (!campaign) throw notFound('The campaign could not be found.');
    if (!campaign.canReceiveDonation(todayInVietnam(this.clock()))) {
      throw conflict(CLOSED, 'CAMPAIGN_NOT_ACCEPTING_DONATIONS');
    }
    const wallet = await this.donationRepository.findWalletByUserId(donorId, tx, true);
    if (!wallet) throw notFound('Your demo wallet could not be found.');
    const balance = BigInt(wallet.balance);
    if (balance < input.amount) throw conflict('Your demo wallet balance is insufficient.', 'INSUFFICIENT_BALANCE');

    // All three changes use this one connection and transaction (BR-08, BR-11, ADR-004).
    const donation = await this.donationRepository.insertDonation(donorId, input, tx);
    await this.donationRepository.updateWallet(donorId, balance - input.amount, tx);
    await this.campaignRepository.addDonationAmount(campaign.id, input.amount, tx);
    return { donation, replayed: false };
  }

  async getDonation(donorId, id) {
    if (!isUuid(id)) throw notFound('The donation could not be found.');
    const donation = await this.donationRepository.findDonationById(id);
    if (!donation || donation.donorId !== donorId) throw notFound('The donation could not be found.');
    return donation;
  }

  listHistory(donorId, page) {
    return this.donationRepository.listByDonor(donorId, page);
  }

  async listDonors(campaignId, page) {
    if (!isUuid(campaignId)) throw notFound('The campaign could not be found.');
    const campaign = await this.campaignRepository.findById(campaignId);
    if (!campaign?.isPublic()) throw notFound('The campaign could not be found.');
    return this.donationRepository.listCampaignDonors(campaignId, page);
  }
}
