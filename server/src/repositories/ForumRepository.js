// Both post queries use p for the post, c for the comment and $1 for the viewer.
export const commentFields = `
  'id', c.id, 'parentId', c.parent_id,
  'reactions', (SELECT count(*) FROM comment_reaction cr WHERE cr.comment_id=c.id),
  'myReaction', (SELECT type FROM comment_reaction cr WHERE cr.comment_id=c.id AND cr.user_id=$1)`;

const postFields = `
  p.id, p.title, p.status, p.author_id AS "authorId", COALESCE(p.author_id = $1, false) AS "isAuthor", u.full_name AS "authorName", p.content,
  p.created_at AS "createdAt", p.updated_at AS "updatedAt", i.url AS "imageUrl", p.campaign_id AS "campaignId",
  (SELECT count(*)::int FROM comment c WHERE c.post_id = p.id) AS "commentCount",
  (SELECT count(*)::int FROM reaction r WHERE r.post_id = p.id) AS "reactionCount",
  (SELECT type FROM reaction r WHERE r.post_id = p.id AND r.user_id = $1) AS "myReaction",
  EXISTS (SELECT FROM post_report r WHERE r.post_id = p.id AND r.reporter_id = $1) AS "reported"`;
const postTables = 'post p JOIN user_account u ON u.id = p.author_id LEFT JOIN post_image i ON i.post_id = p.id';

export class ForumRepository {
  constructor(pool) {
    this.pool = pool;
  }

  async list({ userId, query, page, pageSize }) {
    const { rows } = await this.pool.query(
      `
      SELECT ${postFields} FROM ${postTables}
      WHERE p.status = 'PUBLISHED' AND ($2 = '' OR strpos(lower(concat_ws(' ',p.title,p.content,u.full_name)), lower($2)) > 0)
      ORDER BY p.created_at DESC, p.id DESC LIMIT $3 OFFSET $4`,
      [userId, query, pageSize + 1, (page - 1) * pageSize],
    );
    return { items: rows.slice(0, pageSize), page, hasMore: rows.length > pageSize };
  }

  async get(id, userId, db = this.pool) {
    const { rows } = await db.query(
      `
      SELECT ${postFields}, COALESCE((
        SELECT json_agg(json_build_object(${commentFields}, 'authorName', a.full_name,
          'content', c.content, 'createdAt', c.created_at) ORDER BY c.created_at, c.id)
        FROM comment c JOIN user_account a ON a.id = c.author_id WHERE c.post_id = p.id
      ), '[]') AS comments
      FROM ${postTables} WHERE p.id = $2 AND p.status NOT IN ('DELETED','REMOVED') AND (p.status='PUBLISHED' OR p.author_id=$1)`,
      [userId, id],
    );
    return rows[0];
  }

  async insert(tx, authorId, content, image, title, campaignId = null) {
    const {
      rows: [{ id }],
    } = await tx.query(
      "INSERT INTO post (author_id, content, title, campaign_id) VALUES ($1, $2::text, coalesce(nullif($3::text, ''), left($2::text, 70)), $4) RETURNING id",
      [authorId, content, title, campaignId],
    );
    if (image) {
      await tx.query('INSERT INTO post_image (post_id, url, public_id) VALUES ($1, $2, $3)', [
        id,
        image.url,
        image.publicId,
      ]);
    }
    return this.get(id, authorId, tx);
  }

  async isOwnActiveCampaign(id, userId) {
    const { rows } = await this.pool.query(
      "SELECT 1 FROM campaign WHERE id = $1 AND organizer_id = $2 AND status = 'ACTIVE'",
      [id, userId],
    );
    return rows.length === 1;
  }

  async lock(tx, id) {
    const { rows } = await tx.query('SELECT author_id, status FROM post WHERE id = $1 FOR UPDATE', [id]);
    return rows[0];
  }

  async update(tx, id, content, title) {
    // Without its own title a post is listed under the start of its text, which must follow an edit.
    await tx.query(
      'UPDATE post SET content=$2::text,title=coalesce($3::text,CASE WHEN title=left(content,70) THEN left($2::text,70) ELSE title END),updated_at=now() WHERE id=$1',
      [id, content, title || null],
    );
  }

  async setStatus(tx, id, status) {
    await tx.query('UPDATE post SET status = $2, updated_at = now() WHERE id = $1', [id, status]);
  }

  async hasComment(tx, postId, commentId) {
    const result = await tx.query('SELECT 1 FROM comment WHERE post_id=$1 AND id=$2', [postId, commentId]);
    return result.rows.length > 0;
  }

  async comment(tx, id, userId, content, parentId = null) {
    await tx.query('INSERT INTO comment (post_id, author_id, content, parent_id) VALUES ($1, $2, $3, $4)', [
      id,
      userId,
      content,
      parentId,
    ]);
  }

  async reactToComment(tx, commentId, userId, type) {
    if (type === null) {
      await tx.query('DELETE FROM comment_reaction WHERE comment_id=$1 AND user_id=$2', [commentId, userId]);
      return;
    }
    await tx.query(
      `INSERT INTO comment_reaction (comment_id,user_id,type) VALUES ($1,$2,$3)
      ON CONFLICT (comment_id,user_id) DO UPDATE SET type=excluded.type`,
      [commentId, userId, type],
    );
  }

  async react(tx, id, userId, type) {
    if (type === null) {
      await tx.query('DELETE FROM reaction WHERE post_id = $1 AND user_id = $2', [id, userId]);
      return;
    }
    await tx.query(
      `INSERT INTO reaction (post_id, user_id, type) VALUES ($1, $2, $3)
      ON CONFLICT (post_id, user_id) DO UPDATE SET type = EXCLUDED.type`,
      [id, userId, type],
    );
  }

  async report(tx, id, userId, reason, details = '') {
    const result = await tx.query(
      `INSERT INTO post_report (post_id, reporter_id, reason,details)
      VALUES ($1, $2, $3,$4) ON CONFLICT (post_id, reporter_id) DO NOTHING`,
      [id, userId, reason, details],
    );
    return result.rowCount === 1;
  }

  async listReported() {
    const { rows } = await this.pool.query(`
      SELECT p.id, p.content, u.full_name AS "authorName", count(*)::int AS "reportCount",
        min(r.created_at) AS "reportedAt"
      FROM post_report r JOIN post p ON p.id = r.post_id
      JOIN user_account u ON u.id = p.author_id
      WHERE r.status = 'OPEN' AND p.status IN ('PUBLISHED','DELETED')
      GROUP BY p.id, u.full_name ORDER BY min(r.created_at), p.id`);
    return rows;
  }

  async getReported(id, userId, db) {
    const { rows } = await db.query(
      `
      SELECT ${postFields}, (
        SELECT json_agg(json_build_object('id', r.id, 'reason', r.reason,'details',r.details,
          'createdAt', r.created_at) ORDER BY r.created_at, r.id)
        FROM post_report r WHERE r.post_id = p.id AND r.status = 'OPEN'
      ) AS reports FROM ${postTables}
      WHERE p.id = $2 AND p.status = 'PUBLISHED'
      AND EXISTS (SELECT FROM post_report r WHERE r.post_id = p.id AND r.status = 'OPEN')`,
      [userId, id],
    );
    return rows[0];
  }

  async resolveReports(tx, id, status, adminId = null) {
    const result = await tx.query(
      `
      UPDATE post_report SET status = $2, resolved_at = now(), resolved_by = $3
      WHERE post_id = $1 AND status = 'OPEN'`,
      [id, status, adminId],
    );
    return result.rowCount;
  }
}
