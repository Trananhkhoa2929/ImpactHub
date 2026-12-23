import { parsePage } from './donation.model.js';

export class DonationController {
  constructor({ donationService }) { this.donationService = donationService; }

  get = async (req, res) => {
    res.json(await this.donationService.getDonation(req.user.id, req.params.id));
  };

  history = async (req, res) => {
    res.json(await this.donationService.listHistory(req.user.id, parsePage(req.query)));
  };

  donors = async (req, res) => {
    res.json(await this.donationService.listDonors(req.params.id, parsePage(req.query)));
  };
}
