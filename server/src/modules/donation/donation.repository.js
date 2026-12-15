const DONATION_COLUMNS = `d.id, d.donor_id AS "donorId", d.campaign_id AS "campaignId",
  d.amount::text AS amount, d.method, d.status, d.message, d.is_anonymous AS "isAnonymous",
  d.created_at AS "createdAt", 'VND' AS currency`;

export class DonationRepository {
  constructor(pool) { this.pool = pool; }

  async findWalletByUserId(userId, tx = this.pool, lock = false) {
    const { rows } = await tx.query(
      `SELECT user_id AS "userId", balance::text, updated_at AS "updatedAt"
       FROM wallet WHERE user_id = $1 ${lock ? 'FOR UPDATE' : ''}`, [userId]);
    return rows[0] ?? null;
  }

  // Serialize a confirmation UUID, even if concurrent callers use different users/campaigns.
  async lockConfirmation(id, tx) {
    // PGlite serializes transactions on its single embedded connection.
    if(tx.kind!=='pglite') await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1::text, 0))', [id]);
  }

  async findDonationById(id, tx = this.pool) {
    const { rows } = await tx.query(`SELECT ${DONATION_COLUMNS} FROM donation d WHERE d.id = $1`, [id]);
    return rows[0] ?? null;
  }

  async insertDonation(donorId, input, tx, method = 'DEMO_WALLET') {
    await tx.query(
      `INSERT INTO donation(id, donor_id, campaign_id, amount, message, is_anonymous, method)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [input.id, donorId, input.campaignId, input.amount.toString(), input.message, input.isAnonymous, method]);
    return this.findDonationById(input.id, tx);
  }

  async updateWallet(userId, balance, tx) {
    await tx.query('UPDATE wallet SET balance = $2, updated_at = now() WHERE user_id = $1',
      [userId, balance.toString()]);
  }

  async listByDonor(donorId, { page, pageSize }) {
    const { rows } = await this.pool.query(
      `SELECT ${DONATION_COLUMNS}, c.title AS "campaignTitle" FROM donation d
       JOIN campaign c ON c.id = d.campaign_id WHERE d.donor_id = $1
       ORDER BY d.created_at DESC, d.id DESC LIMIT $2 OFFSET $3`,
      [donorId, pageSize, (page - 1) * pageSize]);
    const { rows: [count] } = await this.pool.query('SELECT count(*)::int AS total FROM donation WHERE donor_id = $1', [donorId]);
    return { items: rows, total: count.total, page, pageSize };
  }

  async listCampaignDonors(campaignId, { page, pageSize }) {
    // Public response must never contain donor IDs/emails or an anonymous donor's name.
    const { rows } = await this.pool.query(
      `SELECT d.id, d.amount::text, 'VND' AS currency, d.message, d.created_at AS "createdAt",
              CASE WHEN d.is_anonymous THEN 'Anonymous' ELSE u.full_name END AS "donorName"
       FROM donation d JOIN user_account u ON u.id = d.donor_id WHERE d.campaign_id = $1
       ORDER BY d.created_at DESC, d.id DESC LIMIT $2 OFFSET $3`,
      [campaignId, pageSize, (page - 1) * pageSize]);
    const { rows: [count] } = await this.pool.query('SELECT count(*)::int AS total FROM donation WHERE campaign_id = $1', [campaignId]);
    return { items: rows, total: count.total, page, pageSize };
  }
}
