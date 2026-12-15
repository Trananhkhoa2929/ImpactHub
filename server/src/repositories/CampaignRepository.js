import { Campaign } from '../domain/Campaign.js';

// PA3 CampaignRepository: all SQL of the campaign table.

const COLUMNS = `
  c.id, c.organizer_id, u.full_name AS organizer_name, c.category, c.title, c.summary, c.story, c.cover_image_url,
  c.cover_public_id, c.goal_amount, c.deadline::text AS deadline, c.amount_raised, c.status, c.rejection_reason,
  c.created_at, c.updated_at, c.closed_at`;
const FROM = 'FROM campaign c JOIN user_account u ON u.id = c.organizer_id';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function toCampaign(row) {
  return new Campaign({
    id: row.id,
    organizerId: row.organizer_id,
    organizerName: row.organizer_name,
    title: row.title,
    category: row.category,
    summary: row.summary,
    story: row.story,
    coverImageUrl: row.cover_image_url,
    coverPublicId: row.cover_public_id,
    goalAmount: row.goal_amount,
    deadline: row.deadline,
    amountRaised: row.amount_raised,
    status: row.status,
    rejectionReason: row.rejection_reason,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    closedAt: row.closed_at,
  });
}

export class CampaignRepository {
  constructor(pool) {
    this.pool = pool;
  }

  async insert(campaign, tx = this.pool) {
    const { rows } = await tx.query(
      `INSERT INTO campaign (organizer_id, title, summary, story, cover_image_url, cover_public_id, goal_amount, deadline, status, category)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id`,
      [campaign.organizerId, campaign.title, campaign.summary, campaign.story, campaign.coverImageUrl,
        campaign.coverPublicId, campaign.goalAmount, campaign.deadline, campaign.status, campaign.category],
    );
    return this.findById(rows[0].id, tx);
  }

  async findById(id, tx = this.pool) {
    if (!UUID_RE.test(String(id))) return null;
    const { rows } = await tx.query(`SELECT ${COLUMNS} ${FROM} WHERE c.id = $1`, [id]);
    return rows[0] ? toCampaign(rows[0]) : null;
  }

  /** SELECT â€¦ FOR UPDATE: every write of a campaign row locks it first (ADR-004). */
  async findForUpdate(id, tx) {
    if (!UUID_RE.test(String(id))) return null;
    const { rows } = await tx.query(`SELECT ${COLUMNS} ${FROM} WHERE c.id = $1 FOR UPDATE OF c`, [id]);
    return rows[0] ? toCampaign(rows[0]) : null;
  }

  /** Public list: ACTIVE and CLOSED campaigns (FR-03.4, FR-04.3), newest first. */
  async listPublic({ page, pageSize }) {
    const { rows } = await this.pool.query(
      `SELECT ${COLUMNS}, count(*) OVER () AS total ${FROM}
       WHERE c.status IN ('ACTIVE', 'CLOSED')
       ORDER BY c.status, c.created_at DESC
       LIMIT $1 OFFSET $2`,
      [pageSize, (page - 1) * pageSize],
    );
    return { items: rows.map(toCampaign), total: rows[0] ? Number(rows[0].total) : 0, page, pageSize };
  }

  /** My campaigns (UC-11): every status, last changed first. */
  async listByOrganizer(organizerId) {
    const { rows } = await this.pool.query(
      `SELECT ${COLUMNS} ${FROM} WHERE c.organizer_id = $1 ORDER BY c.updated_at DESC`,
      [organizerId],
    );
    return rows.map(toCampaign);
  }

  /** Pending campaign queue (UC-12), oldest submission first. */
  async listPending({ page, pageSize }) {
    const { rows } = await this.pool.query(
      `SELECT ${COLUMNS}, count(*) OVER () AS total ${FROM}
       WHERE c.status = 'PENDING_APPROVAL'
       ORDER BY c.updated_at ASC
       LIMIT $1 OFFSET $2`,
      [pageSize, (page - 1) * pageSize],
    );
    return { items: rows.map(toCampaign), total: rows[0] ? Number(rows[0].total) : 0, page, pageSize };
  }

  /** Only after findForUpdate in the same transaction. amount_raised is not written here (ADR-004). */
  async update(campaign, tx) {
    await tx.query(
      `UPDATE campaign SET title = $2, summary = $3, story = $4, cover_image_url = $5, cover_public_id = $6,
              goal_amount = $7, deadline = $8, status = $9, rejection_reason = $10, closed_at = $11, category = $12, updated_at = now()
       WHERE id = $1`,
      [campaign.id, campaign.title, campaign.summary, campaign.story, campaign.coverImageUrl, campaign.coverPublicId,
        campaign.goalAmount, campaign.deadline, campaign.status, campaign.rejectionReason, campaign.closedAt, campaign.category],
    );
  }

  /** Called after findForUpdate, in the same transaction as a successful donation and wallet debit. */
  async addDonationAmount(id, amount, tx) {
    await tx.query('UPDATE campaign SET amount_raised = amount_raised + $2::bigint, updated_at = now() WHERE id = $1',
      [id, amount.toString()]);
  }

  /** ACTIVE campaigns whose deadline is before today, FOR UPDATE SKIP LOCKED (PA3 Â§4.5). */
  async findExpired(today, tx) {
    const { rows } = await tx.query(
      `SELECT ${COLUMNS} ${FROM}
       WHERE c.status = 'ACTIVE' AND c.deadline < $1
       FOR UPDATE OF c SKIP LOCKED`,
      [today],
    );
    return rows.map(toCampaign);
  }
}

