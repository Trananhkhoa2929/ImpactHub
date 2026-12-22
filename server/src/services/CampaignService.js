import { audit } from '../db.js';
import { badRequest } from '../shared/errors.js';
import { Campaign, CampaignStatus, Messages } from '../domain/Campaign.js';
import { AppError, conflict, forbidden, notFound } from '../shared/errors.js';
import { todayInVietnam } from '../shared/clock.js';

// PA3 CampaignService (Campaign Module, CP-CAMPAIGN): FR-03.1–FR-03.4, FR-04.3.

const COVER_UPLOAD_FAILED = 'The cover could not be uploaded. Try again; your data is kept.';
const GOAL_BELOW_RAISED = 'Goal cannot be lower than the amount already raised.';
const OWN_ONLY = 'You can manage only your own campaigns.';

export class CampaignService {
  constructor({ campaignRepository, transactionManager, imageStorage, clock = () => new Date() }) {
    Object.assign(this, { campaignRepository, transactionManager, imageStorage, clock });
  }

  today() {
    return todayInVietnam(this.clock());
  }

  /** ACTIVE and CLOSED campaigns (FR-04.3); runs closeExpired first. */
  async listPublicCampaigns(page) {
    await this.closeExpired(this.today());
    return this.campaignRepository.listPublic(page);
  }

  /** Public detail for ACTIVE and CLOSED; the organizer may also open their own campaign in any status. */
  async getCampaign(campaignId, viewerId) {
    await this.closeExpired(this.today());
    const campaign = await this.campaignRepository.findById(campaignId);
    if (!campaign) throw notFound();
    if (!campaign.isPublic() && campaign.organizerId !== viewerId) throw notFound();
    return campaign;
  }

  /** UC-10: saves a DRAFT (A2) or submits it for review in the same transaction. */
  async createCampaign(organizerId, data, coverFile, submit) {
    const cover = await this.#upload(coverFile);
    try {
      return await this.transactionManager.run(async (tx) => {
        const campaign = Campaign.create(organizerId, data, cover, submit ? this.today() : null);
        if (submit) campaign.submitForReview(this.today());
        const inserted=await this.campaignRepository.insert(campaign, tx);
        await audit(tx,organizerId,submit?'create_pending':'create_draft','campaign',inserted.id);
        return inserted;
      });
    } catch (error) {
      // UC-10 E1, E2: a failed request leaves no file (PA3 §4.4).
      if (cover) await this.#deleteQuietly(cover.publicId);
      throw error;
    }
  }

  /** UC-11 main flow. */
  async listMyCampaigns(organizerId) {
    await this.closeExpired(this.today());
    return this.campaignRepository.listByOrganizer(organizerId);
  }

  /**
   * UC-11 Edit: findForUpdate, status check (E3), updateDetails, update; a replaced cover is deleted.
   * expectedStatus is the status the organizer saw; if it changed meanwhile the edit is refused (E3).
   */
  async updateCampaign(organizerId, campaignId, data, coverFile, expectedStatus, submit = false) {
    const cover = await this.#upload(coverFile);
    let replacedPublicId = null;
    try {
      const campaign = await this.transactionManager.run(async (tx) => {
        const current = await this.#lockOwn(organizerId, campaignId, tx, expectedStatus);
        const previousPublicId = current.coverPublicId;
        const oldStatus=current.status;
        const changed = current.updateDetails(data, cover, this.today(), submit);
        // After the field rules of PA3 Table 6.2.3, so that a goal of 0 gets their message.
        if(data.goalAmount!=null && Number(data.goalAmount)<Number(current.amountRaised))throw badRequest(GOAL_BELOW_RAISED, { goalAmount: GOAL_BELOW_RAISED });
        // BR-09: a rejected campaign goes back to review only after an edit.
        if(submit && current.status===CampaignStatus.REJECTED) throw conflict(Messages.unchangedRejected, 'UNCHANGED');
        if(submit && current.status===CampaignStatus.DRAFT) current.submitForReview(this.today());
        if (!changed && oldStatus===current.status) return current;
        await this.campaignRepository.update(current, tx);
        await audit(tx,organizerId,'update_campaign','campaign',current.id,{from:oldStatus,to:current.status});
        if (cover && previousPublicId && previousPublicId !== cover.publicId) replacedPublicId = previousPublicId;
        return this.campaignRepository.findById(current.id, tx);
      });
      if (replacedPublicId) await this.#deleteQuietly(replacedPublicId);
      return campaign;
    } catch (error) {
      if (cover) await this.#deleteQuietly(cover.publicId);
      throw error;
    }
  }

  /** UC-11 A4: DRAFT → PENDING_APPROVAL. */
  async submitCampaign(organizerId, campaignId, expectedStatus) {
    return this.transactionManager.run(async (tx) => {
      const campaign = await this.#lockOwn(organizerId, campaignId, tx, expectedStatus);
      campaign.submitForReview(this.today());
      await this.campaignRepository.update(campaign, tx);
      await audit(tx,organizerId,'submit_campaign','campaign',campaign.id);
      return this.campaignRepository.findById(campaign.id, tx);
    });
  }

  /** UC-11 A1 (FR-03.3): ACTIVE → CLOSED; donations are blocked and the history is kept. */
  async closeCampaign(organizerId, campaignId, expectedStatus) {
    return this.transactionManager.run(async (tx) => {
      const campaign = await this.#lockOwn(organizerId, campaignId, tx, expectedStatus);
      campaign.close(this.clock());
      await this.campaignRepository.update(campaign, tx);
      await audit(tx,organizerId,'close','campaign',campaign.id);
      return this.campaignRepository.findById(campaign.id, tx);
    });
  }

  /** Automatic close after the deadline day (BR-09, PA3 §4.5); no scheduler on the sleeping free tier. */
  async closeExpired(today) {
    return this.transactionManager.run(async (tx) => {
      const expired = await this.campaignRepository.findExpired(today, tx);
      const now = this.clock();
      for (const campaign of expired) {
        campaign.close(now);
        await this.campaignRepository.update(campaign, tx);
      }
      return expired.length;
    });
  }

  async #lockOwn(organizerId, campaignId, tx, expectedStatus) {
    const campaign = await this.campaignRepository.findForUpdate(campaignId, tx);
    if (!campaign) throw notFound();
    if (campaign.organizerId !== organizerId) throw forbidden(OWN_ONLY); // UC-11 E1, BR-18
    if (expectedStatus && expectedStatus !== campaign.status) throw conflict(Messages.changed, 'STATUS_CHANGED'); // UC-11 E3
    return campaign;
  }

  async #upload(file) {
    if (!file) return null;
    try {
      return await this.imageStorage.upload(file);
    } catch (error) {
      console.error('Cover upload failed:', error.message);
      throw new AppError(502, COVER_UPLOAD_FAILED, { code: 'UPLOAD_FAILED', fields: { cover: COVER_UPLOAD_FAILED } }); // UC-10 E3
    }
  }

  async #deleteQuietly(publicId) {
    try {
      await this.imageStorage.delete(publicId);
    } catch (error) {
      console.error('Cover delete failed:', error.message);
    }
  }
}

export { CampaignStatus };
