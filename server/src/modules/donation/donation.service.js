import { notFound } from '../../shared/errors.js';
import { isUuid } from './donation.model.js';

export class DonationService {
  constructor({ donationRepository, campaignRepository }) {
    Object.assign(this, { donationRepository, campaignRepository });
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
