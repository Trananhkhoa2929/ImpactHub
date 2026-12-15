import { pageOf } from './CampaignController.js';

// PA3 CampaignReviewController (FR-04.1, FR-04.2). Every route requires the ADMIN role (BR-04).
export class CampaignReviewController {
  constructor({ campaignReviewService }) {
    this.campaignReviewService = campaignReviewService;
  }

  /** GET /api/admin/campaigns/pending */
  listPending = async (req, res) => {
    const result = await this.campaignReviewService.listPending(pageOf(req.query));
    res.json({ ...result, items: result.items.map((c) => c.toJSON()) });
  };

  /** GET /api/admin/campaigns/{id} */
  get = async (req, res) => {
    const { campaign, reviews } = await this.campaignReviewService.getForReview(req.params.id);
    res.json({ ...campaign.toJSON(), reviews });
  };

  /** POST /api/admin/campaigns/{id}/decision  body: { decision: 'APPROVED' | 'REJECTED', reason? } */
  decide = async (req, res) => {
    const { decision, reason } = req.body ?? {};
    res.json(await this.campaignReviewService.decide(req.user.id, req.params.id, decision, reason));
  };
}
