import { commentFields } from './repositories/ForumRepository.js';
import { Router } from 'express';
import { publicUser, requireUser, requireAdmin, requireOrganizer } from './auth.js';
import { id, text, choice, image, fail } from './validation.js';
import { badRequest } from './shared/errors.js';
import { parseCampaignData, Messages } from './domain/Campaign.js';
// Safety limit of the web form; PA2 and PA3 set no maximum goal.
const MAX_GOAL = 1000000000000,
  GOAL_LIMIT = 'Enter a goal of at most 1,000,000,000,000 VND.';
const statuses = {
  DRAFT: 'Draft',
  PENDING_APPROVAL: 'Pending',
  ACTIVE: 'Approved',
  REJECTED: 'Rejected',
  CLOSED: 'Closed',
};
const postStatuses = { PUBLISHED: 'Approved', HIDDEN: 'Hidden', REMOVED: 'Deleted', DELETED: 'Deleted' };
const dateOnly = (v) => (v ? (typeof v === 'string' ? v.slice(0, 10) : v.toISOString().slice(0, 10)) : '');
const toCampaign = (r) => ({
  id: r.id,
  ownerId: r.organizer_id,
  title: r.title,
  summary: r.summary || '',
  story: r.story || '',
  organizer: r.organizer,
  category: r.category,
  goal: Number(r.goal_amount || 0),
  raised: Number(r.amount_raised),
  donors: Number(r.donors),
  days: Math.max(0, Math.ceil((new Date(dateOnly(r.deadline) + 'T23:59:59Z').getTime() - Date.now()) / 86400000) || 0),
  endDate: dateOnly(r.deadline),
  status: statuses[r.status],
  image: r.cover_image_url || undefined,
  reviewReason: r.rejection_reason || '',
});
const toPost = (r) => ({
  id: r.id,
  ownerId: r.author_id,
  title: r.title || r.content.slice(0, 70),
  body: r.content,
  author: r.author,
  date: new Date(r.created_at).toISOString(),
  image: r.image || undefined,
  campaignId: r.campaign_id || undefined,
  status: postStatuses[r.status],
  reviewReason: r.review_reason || '',
  mine: r.mine,
  hidden: ['HIDDEN', 'REMOVED', 'DELETED'].includes(r.status),
  reported: r.reported,
  openReport: r.open_report,
  reportReason: r.report_reason || '',
  reactions: Number(r.reactions),
  myReaction: r.my_reaction,
  comments: r.comments || [],
});
const toDonation = (r) => ({
  id: r.id,
  campaign: r.campaign_id,
  campaignTitle: r.campaign_title,
  amount: Number(r.amount),
  date: new Date(r.created_at).toISOString(),
  message: r.message || '',
  anonymous: r.is_anonymous,
  method: r.method,
});
function fileFromData(value) {
  if (!value) return undefined;
  const checked = image(value);
  const [header, base64] = checked.split(',');
  const mimetype = header.slice(5, header.indexOf(';')),
    buffer = Buffer.from(base64, 'base64');
  return { buffer, mimetype, size: buffer.length, originalname: 'upload.' + mimetype.split('/')[1] };
}
export function webRoutes({ db, campaignService, campaignReviewService, forumService }) {
  const r = Router();
  r.get('/bootstrap', async (req, res) => {
    const u = req.user,
      admin = u?.role === 'Admin',
      uid = u?.id || null;
    await campaignService.closeExpired(campaignService.today());
    const cs = (
      await db.query(
        `SELECT c.*,u.full_name AS organizer,
    (SELECT count(DISTINCT d.donor_id) FROM donation d WHERE d.campaign_id=c.id) AS donors
    FROM campaign c JOIN user_account u ON u.id=c.organizer_id
    WHERE c.status IN ('ACTIVE','CLOSED') OR c.organizer_id=$1 OR $2::boolean
    ORDER BY c.created_at DESC`,
        [uid, admin],
      )
    ).rows.map(toCampaign);
    const ps = (
      await db.query(
        `SELECT p.*,u.full_name AS author,i.url AS image,coalesce(p.author_id=$1,false) AS mine,
    (SELECT count(*) FROM reaction x WHERE x.post_id=p.id) AS reactions,
   (SELECT type FROM reaction x WHERE x.post_id=p.id AND x.user_id=$1) AS my_reaction,
   EXISTS(SELECT 1 FROM post_report rr WHERE rr.post_id=p.id AND (rr.reporter_id=$1 OR ($2::boolean AND rr.status='OPEN'))) AS reported,
   ($2::boolean AND EXISTS(SELECT 1 FROM post_report rr WHERE rr.post_id=p.id AND rr.status='OPEN')) AS open_report,
   CASE WHEN $2::boolean THEN (SELECT string_agg(rr.reason||CASE WHEN rr.details='' THEN '' ELSE ' - '||rr.details END,E'\\n' ORDER BY rr.created_at,rr.id)
      FROM post_report rr WHERE rr.post_id=p.id AND rr.status='OPEN') ELSE NULL END AS report_reason,
   COALESCE((SELECT json_agg(json_build_object(${commentFields},'author',a.full_name,'body',c.content) ORDER BY c.created_at,c.id)
      FROM comment c JOIN user_account a ON a.id=c.author_id WHERE c.post_id=p.id),'[]'::json) AS comments
   FROM post p JOIN user_account u ON u.id=p.author_id LEFT JOIN post_image i ON i.post_id=p.id
    WHERE (p.status NOT IN ('DELETED','REMOVED') AND (p.status='PUBLISHED' OR p.author_id=$1 OR $2::boolean))
      OR ($2::boolean AND p.status='DELETED'
        AND EXISTS(SELECT 1 FROM post_report rr WHERE rr.post_id=p.id AND rr.status='OPEN'))
    ORDER BY p.created_at DESC`,
        [uid, admin],
      )
    ).rows.map((p) => toPost({ ...p, review_reason: admin || p.mine ? p.review_reason : '' }));
    const members = admin
      ? (
          await db.query(
            `SELECT u.id,u.full_name AS name,u.email,
              coalesce((SELECT initcap(r.name) FROM user_role ur JOIN role r ON r.id=ur.role_id WHERE ur.user_id=u.id
                ORDER BY CASE r.name WHEN 'ADMIN' THEN 0 WHEN 'ORGANIZER' THEN 1 WHEN 'VOLUNTEER' THEN 2 ELSE 3 END LIMIT 1),'Donor') AS role,
              ARRAY(SELECT r.name FROM user_role ur JOIN role r ON r.id=ur.role_id WHERE ur.user_id=u.id ORDER BY r.id) AS roles
              FROM user_account u ORDER BY u.full_name`,
          )
        ).rows
      : [];
    const donations = uid
      ? (
          await db.query(
            'SELECT d.*,c.title AS campaign_title FROM donation d JOIN campaign c ON c.id=d.campaign_id WHERE d.donor_id=$1 ORDER BY d.created_at DESC',
            [uid],
          )
        ).rows.map(toDonation)
      : [];
    const balance = uid
      ? Number((await db.query('SELECT balance FROM wallet WHERE user_id=$1', [uid])).rows[0]?.balance || 0)
      : 0;
    res.json({ account: u ? publicUser(u) : null, campaigns: cs, posts: ps, members, donations, balance });
  });
  function campaignInput(b) {
    const state = choice(b.status, ['Draft', 'Pending'], 'submission status');
    // Only the types and the safety limits are checked here. The rules and messages of PA3 Table 6.2.3 are in domain/Campaign.js,
    // which reports every invalid field of the form at once (UC-10 E1).
    for (const [key, label] of [
      ['title', 'Title'],
      ['summary', 'Summary'],
      ['story', 'Story'],
      ['endDate', 'End date'],
    ])
      text(b[key], label, 20000, false);
    const goal = b.goal == null ? '' : String(b.goal);
    if (Number(goal) > MAX_GOAL) throw badRequest(GOAL_LIMIT, { goalAmount: GOAL_LIMIT });
    const data = parseCampaignData({
      title: b.title,
      summary: b.summary,
      story: b.story,
      goalAmount: goal,
      deadline: b.endDate,
      ...(b.category === undefined ? {} : { category: b.category }),
    });
    if (b.image != null && typeof b.image !== 'string') fail(400, 'Image must be text.');
    // BR-02: a campaign cover is a PNG or JPG file.
    if (b.image?.startsWith('data:') && !/^data:image\/(png|jpeg);/.test(b.image))
      throw badRequest(Messages.cover, { cover: Messages.cover });
    return {
      data,
      submit: state === 'Pending',
      file: b.image?.startsWith('data:') ? fileFromData(b.image) : undefined,
    };
  }
  r.post('/campaigns', requireOrganizer, async (req, res) => {
    const { data, submit, file } = campaignInput(req.body || {});
    const campaign = await campaignService.createCampaign(req.user.id, data, file, submit);
    res.status(201).json(campaign);
  });
  r.patch('/campaigns/:id', requireOrganizer, async (req, res) => {
    const { data, submit, file } = campaignInput(req.body || {});
    const target = id(req.params.id);
    res.json(await campaignService.updateCampaign(req.user.id, target, data, file, req.body.expectedStatus, submit));
  });
  r.post('/campaigns/:id/close', requireOrganizer, async (req, res) =>
    res.json(await campaignService.closeCampaign(req.user.id, id(req.params.id), req.body?.expectedStatus)),
  );
  r.post('/campaigns/:id/review', requireAdmin, async (req, res) =>
    res.json(
      await campaignReviewService.decide(
        req.user.id,
        id(req.params.id),
        choice(req.body?.decision, ['Approved', 'Rejected'], 'decision').toUpperCase(),
        text(req.body?.reason, 'Reason', 1000, req.body?.decision === 'Rejected'),
      ),
    ),
  );
  r.get('/posts/mine', requireUser, async (req, res) => {
    const { rows } = await db.query(
      `SELECT id, COALESCE(NULLIF(title,''),left(content,70)) AS title,
    status,created_at AS "createdAt" FROM post
    WHERE author_id=$1 AND status <> 'DELETED'
    ORDER BY created_at DESC,id DESC`,
      [req.user.id],
    );
    res.set('Cache-Control', 'private, no-store').json(rows);
  });
  r.post('/posts', requireUser, async (req, res) => {
    const b = req.body || {};
    res
      .status(201)
      .json(
        await forumService.publish(
          req.user.id,
          b.body,
          fileFromData(b.image),
          text(b.title, 'Title', 160, false),
          b.campaignId,
        ),
      );
  });
  r.patch('/posts/:id', requireUser, async (req, res) =>
    res.json(await forumService.update(id(req.params.id), req.user.id, req.body?.body, req.body?.title)),
  );
  r.delete('/posts/:id', requireUser, async (req, res) => {
    await forumService.remove(id(req.params.id), req.user.id);
    res.json({ ok: true });
  });
  r.post('/posts/:id/comments', requireUser, async (req, res) =>
    res
      .status(201)
      .json(await forumService.comment(id(req.params.id), req.user.id, req.body?.body, req.body?.parentId)),
  );
  r.put('/posts/:id/comments/:commentId/reaction', requireUser, async (req, res) =>
    res.json(await forumService.reactToComment(id(req.params.id), req.params.commentId, req.user.id, req.body?.type)),
  );
  r.put('/posts/:id/reaction', requireUser, async (req, res) =>
    res.json(await forumService.react(id(req.params.id), req.user.id, req.body?.type)),
  );
  r.post('/posts/:id/report', requireUser, async (req, res) =>
    res
      .status(201)
      .json(
        await forumService.report(
          id(req.params.id),
          req.user.id,
          req.body?.reason,
          text(req.body?.details, 'Details', 500, false),
        ),
      ),
  );
  r.post('/posts/:id/moderate', requireAdmin, async (req, res) => {
    const action = choice(req.body?.action, ['dismiss', 'hide', 'remove'], 'moderation action');
    await forumService.moderate(
      id(req.params.id),
      req.user.id,
      { dismiss: 'DISMISSED', hide: 'HIDDEN', remove: 'REMOVED' }[action],
    );
    res.json({ ok: true });
  });
  return r;
}
