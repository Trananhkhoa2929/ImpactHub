// PA3 CampaignReviewRepository.
export class CampaignReviewRepository {
  constructor(pool) {
    this.pool = pool;
  }

  async insert(review, tx) {
    await tx.query(
      'INSERT INTO campaign_review (campaign_id, admin_id, decision, comment) VALUES ($1, $2, $3, $4)',
      [review.campaignId, review.adminId, review.decision, review.comment],
    );
  }

  /** Earlier decisions on a campaign, newest first (shown to the administrator during review). */
  async listByCampaign(campaignId) {
    const { rows } = await this.pool.query(
      `SELECT r.id, r.decision, r.comment, r.decided_at, u.full_name AS admin_name
       FROM campaign_review r JOIN user_account u ON u.id = r.admin_id
       WHERE r.campaign_id = $1 ORDER BY r.decided_at DESC`,
      [campaignId],
    );
    return rows.map((row) => ({
      id: row.id,
      decision: row.decision,
      comment: row.comment,
      decidedAt: row.decided_at,
      adminName: row.admin_name,
    }));
  }
}
