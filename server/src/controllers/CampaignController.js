import { parseCampaignData } from '../domain/Campaign.js';

// PA3 CampaignController (FR-03.1–FR-03.4). Routes are those of PA3 §4.2 (Figure 4.2.3).

export function pageOf(query) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const pageSize = Math.min(50, Math.max(1, Number.parseInt(query.pageSize, 10) || 12));
  return { page, pageSize };
}

const isTrue = (value) => value === true || value === 'true' || value === '1';

export class CampaignController {
  constructor({ campaignService }) {
    this.campaignService = campaignService;
  }

  /** GET /api/campaigns */
  list = async (req, res) => {
    const result = await this.campaignService.listPublicCampaigns(pageOf(req.query));
    res.json({ ...result, items: result.items.map((c) => c.toJSON()) });
  };

  /** GET /api/campaigns/{id} */
  get = async (req, res) => {
    res.json(await this.campaignService.getCampaign(req.params.id, req.user?.id ?? null));
  };

  /** POST /api/campaigns (multipart; submit = false → DRAFT, true → PENDING_APPROVAL) */
  create = async (req, res) => {
    const body = req.body ?? {};
    const campaign = await this.campaignService.createCampaign(req.user.id, parseCampaignData(body), req.file, isTrue(body.submit));
    res.status(201).json(campaign);
  };

  /** GET /api/my/campaigns */
  listMine = async (req, res) => {
    res.json(await this.campaignService.listMyCampaigns(req.user.id));
  };

  /** PATCH /api/campaigns/{id} (multipart or JSON; expectedStatus guards UC-11 E3) */
  update = async (req, res) => {
    const body = req.body ?? {};
    res.json(await this.campaignService.updateCampaign(req.user.id, req.params.id, parseCampaignData(body), req.file, body.expectedStatus));
  };

  /** POST /api/campaigns/{id}/submit */
  submit = async (req, res) => {
    res.json(await this.campaignService.submitCampaign(req.user.id, req.params.id, req.body?.expectedStatus));
  };

  /** POST /api/campaigns/{id}/close */
  close = async (req, res) => {
    res.json(await this.campaignService.closeCampaign(req.user.id, req.params.id, req.body?.expectedStatus));
  };
}
