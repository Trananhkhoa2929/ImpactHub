import { CampaignReview, ReviewDecision } from '../domain/CampaignReview.js';
import { audit } from '../db.js';
import { badRequest, notFound, forbidden } from '../shared/errors.js';
import { todayInVietnam } from '../shared/clock.js';

// PA3 CampaignReviewService (Campaign Review Module, CP-REVIEW): FR-04.1, FR-04.2.
// The ADMIN role is checked by AuthMiddleware.requireRole before every call (BR-04).
export class CampaignReviewService {
  constructor({ campaignRepository, campaignReviewRepository, transactionManager, clock = () => new Date() }) {
    Object.assign(this, { campaignRepository, campaignReviewRepository, transactionManager, clock });
  }

  /** UC-12: the Pending Approval queue. */
  listPending(page) {
    return this.campaignRepository.listPending(page);
  }

  /** UC-12 step 4: the submitted details and earlier decisions. */
  async getForReview(campaignId) {
    const campaign = await this.campaignRepository.findById(campaignId);
    if (!campaign) throw notFound();
    const reviews = await this.campaignReviewRepository.listByCampaign(campaign.id);
    return { campaign, reviews };
  }

  /** UC-13 in one transaction: findForUpdate, approve(today) or reject(reason), review insert, update. */
  async decide(adminId, campaignId, decision, reason) {
    return this.transactionManager.run(async (tx) => {
      const campaign = await this.campaignRepository.findForUpdate(campaignId, tx);
      if (!campaign) throw notFound();
      if(campaign.organizerId===adminId)throw forbidden('You cannot review your own submission.');
      if (!Object.values(ReviewDecision).includes(decision)) {
        throw badRequest('Choose Approve or Reject.', { decision: 'Choose Approve or Reject.' });
      }
      // The status is checked first (UC-13 E1), then the reason (E4) and the deadline (E5).
      if (decision === ReviewDecision.APPROVED) campaign.approve(todayInVietnam(this.clock()));
      else campaign.reject(reason);
      const review = CampaignReview.create(campaign.id, adminId, decision, reason);
      await this.campaignReviewRepository.insert(review, tx);
      await this.campaignRepository.update(campaign, tx);
      await audit(tx,adminId,'review_'+decision.toLowerCase(),'campaign',campaign.id,{reason:reason||''});
      return this.campaignRepository.findById(campaign.id, tx);
    });
  }
}
