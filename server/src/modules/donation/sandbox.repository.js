function fromRow(row) {
  return row ? { id: row.id, donorId: row.donor_id, campaignId: row.campaign_id,
    purpose: row.purpose, createdAt: row.created_at, amount: BigInt(row.amount), message: row.message, isAnonymous: row.is_anonymous,
    checkoutUrl: row.checkout_url, expiresAt: row.expires_at, status: row.status,
    responseCode: row.provider_response_code, failureReason: row.failure_reason, confirmedAt: row.confirmed_at } : null;
}

export class SandboxRepository {
  constructor(pool) { this.pool = pool; }

  async findById(id, tx = this.pool, lock = false) {
    const { rows } = await tx.query(`SELECT s.*, s.amount::text AS amount FROM sandbox_payment_session s
      WHERE id=$1 ${lock ? 'FOR UPDATE' : ''}`, [id]);
    return fromRow(rows[0]);
  }

  async insert(donorId, input, checkout, tx) {
    const { rows } = await tx.query(
      `INSERT INTO sandbox_payment_session(id,donor_id,campaign_id,amount,message,is_anonymous,checkout_url,expires_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *, amount::text AS amount`,
      [input.id, donorId, input.campaignId, input.amount.toString(), input.message, input.isAnonymous, checkout.checkoutUrl, checkout.expiresAt]);
    return fromRow(rows[0]);
  }

  async insertTopUp(donorId, input, checkout, tx) {
    const { rows } = await tx.query(
      `INSERT INTO sandbox_payment_session(id,donor_id,campaign_id,purpose,amount,checkout_url,expires_at)
       VALUES ($1,$2,NULL,'WALLET_TOP_UP',$3,$4,$5) RETURNING *, amount::text AS amount`,
      [input.id, donorId, input.amount.toString(), checkout.checkoutUrl, checkout.expiresAt]);
    return fromRow(rows[0]);
  }

  async listTopUps(donorId, { page, pageSize }) {
    const { rows } = await this.pool.query(
      `SELECT *, amount::text AS amount FROM sandbox_payment_session
       WHERE donor_id=$1 AND purpose='WALLET_TOP_UP' ORDER BY created_at DESC, id DESC LIMIT $2 OFFSET $3`,
      [donorId, pageSize, (page - 1) * pageSize]);
    return rows.map(fromRow);
  }

  async confirm(id, { success, transactionNo, responseCode, failureReason = null }, tx) {
    await tx.query(`UPDATE sandbox_payment_session SET status=$2, provider_transaction_no=$3,
      provider_response_code=$4, failure_reason=$5, confirmed_at=now() WHERE id=$1`,
      [id, success ? 'SUCCESS' : 'FAILED', success ? transactionNo : null, responseCode, failureReason]);
  }
}
