import { parsePage } from './donation.model.js';

export class DonationController {
  constructor({ donationService }) { this.donationService = donationService; }

  getWallet = async (req, res) => {
    res.json(await this.donationService.getWallet(req.user.id));
  };

  create = async (req, res) => {
    const result = await this.donationService.makeDonation(req.user.id, req.params.id, req.body);
    res.status(result.replayed ? 200 : 201).json(result.donation);
  };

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
