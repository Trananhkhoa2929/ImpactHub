import { badRequest } from '../shared/errors.js';
import { Messages } from './Campaign.js';

// PA3 §4.3 C4 CampaignReview: the record of one administrator decision (UC-13).
export const ReviewDecision = Object.freeze({ APPROVED: 'APPROVED', REJECTED: 'REJECTED' });

export class CampaignReview {
  constructor({ id = null, campaignId, adminId, decision, comment = null, decidedAt = null }) {
    Object.assign(this, { id, campaignId, adminId, decision, comment, decidedAt });
  }

  /** Static factory; rejects a REJECTED decision without a comment (BR-15). */
  static create(campaignId, adminId, decision, comment) {
    if (!Object.values(ReviewDecision).includes(decision)) {
      throw badRequest('Choose Approve or Reject.', { decision: 'Choose Approve or Reject.' });
    }
    const text = comment === null || comment === undefined ? '' : String(comment).trim();
    if (decision === ReviewDecision.REJECTED && !text) {
      throw badRequest(Messages.reasonRequired, { reason: Messages.reasonRequired });
    }
    return new CampaignReview({ campaignId, adminId, decision, comment: text || null });
  }
}
