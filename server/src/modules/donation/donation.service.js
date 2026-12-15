import { conflict, notFound } from '../../shared/errors.js';
import { todayInVietnam } from '../../shared/clock.js';
import { assertMatchingDonation, isUuid, parseDonation } from './donation.model.js';

export class DonationService {
  constructor({ donationRepository, sandboxRepository, campaignRepository, transactionManager, clock = () => new Date() }) {
    Object.assign(this, { donationRepository, sandboxRepository, campaignRepository, transactionManager, clock });
  }

  async getWallet(userId) {
    const wallet = await this.donationRepository.findWalletByUserId(userId);
    if (!wallet) throw notFound('Không tìm thấy ví demo của bạn.');
    return { ...wallet, currency: 'VND' };
  }

  async makeDonation(donorId, campaignId, body) {
    const input = parseDonation(body, campaignId);
    return this.transactionManager.run(async (tx) => {
      await this.donationRepository.lockConfirmation(input.id, tx);
      const existing = await this.donationRepository.findDonationById(input.id, tx);
      if (existing) {
        // Retry is checked before current eligibility/balance, including a campaign closed since success.
        assertMatchingDonation(existing, donorId, input);
        return { donation: existing, replayed: true };
      }

      if (await this.sandboxRepository.findById(input.id, tx)) {
        throw conflict('Mã xác nhận thuộc phiên thanh toán mô phỏng.', 'IDEMPOTENCY_CONFLICT');
      }

      // Lock order shared with other campaign writes: campaign first, then donor wallet.
      const campaign = await this.campaignRepository.findForUpdate(input.campaignId, tx);
      if (!campaign) throw notFound('Không tìm thấy chiến dịch.');
      if (!campaign.canReceiveDonation(todayInVietnam(this.clock()))) {
        throw conflict('Chiến dịch hiện không nhận donation.', 'CAMPAIGN_NOT_ACCEPTING_DONATIONS');
      }
      const wallet = await this.donationRepository.findWalletByUserId(donorId, tx, true);
      if (!wallet) throw notFound('Không tìm thấy ví demo của bạn.');
      const balance = BigInt(wallet.balance);
      if (balance < input.amount) throw conflict('Số dư ví demo không đủ.', 'INSUFFICIENT_BALANCE');

      // All three changes use this one connection and transaction (BR-08, BR-11, ADR-004).
      const donation = await this.donationRepository.insertDonation(donorId, input, tx);
      await this.donationRepository.updateWallet(donorId, balance - input.amount, tx);
      await this.campaignRepository.addDonationAmount(campaign.id, input.amount, tx);
      return { donation, replayed: false };
    });
  }

  async getDonation(donorId, id) {
    if (!isUuid(id)) throw notFound('Không tìm thấy donation.');
    const donation = await this.donationRepository.findDonationById(id);
    if (!donation || donation.donorId !== donorId) throw notFound('Không tìm thấy donation.');
    return donation;
  }

  listHistory(donorId, page) {
    return this.donationRepository.listByDonor(donorId, page);
  }

  async listDonors(campaignId, page) {
    if (!isUuid(campaignId)) throw notFound('Không tìm thấy chiến dịch.');
    const campaign = await this.campaignRepository.findById(campaignId);
    if (!campaign?.isPublic()) throw notFound('Không tìm thấy chiến dịch.');
    return this.donationRepository.listCampaignDonors(campaignId, page);
  }
}
