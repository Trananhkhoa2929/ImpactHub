import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Campaign, CampaignStatus, Messages } from '../src/domain/Campaign.js';
import { CampaignService } from '../src/services/CampaignService.js';
import { CampaignReviewService } from '../src/services/CampaignReviewService.js';

// Business rules of UC-04 and UC-10 to UC-13 with repository, storage and transaction doubles.
const ORG = 'organizer', OTHER = 'other', ADMIN = 'admin';
const NOW = new Date('2026-12-21T03:00:00Z');
const FULL = { title: 'Clean water', summary: 'Water for schools', story: 'Story', goalAmount: 1000000, deadline: '2026-12-31' };
const FILE = { buffer: Buffer.from('x'), mimetype: 'image/png' };
const failure = (status, message) => (error) => error.status === status && (message === undefined || error.message === message);
const campaign = (status, extra = {}) => new Campaign({
  id: 'c1', organizerId: ORG, ...FULL, coverImageUrl: '/old.png', coverPublicId: 'old', status, ...extra,
});

function fixture({ stored = null, expired = [], storage = {}, repository = {}, now = NOW } = {}) {
  const calls = [];
  const tx = { query: async (sql, values) => { calls.push(['audit', values]); return { rows: [] }; } };
  const spy = (name, value) => async (...args) => { calls.push([name, ...args]); return typeof value === 'function' ? value(...args) : value; };
  const campaignRepository = {
    insert: spy('insert', (item) => Object.assign(item, { id: 'new' })),
    update: spy('update'), findForUpdate: spy('findForUpdate', stored), findById: spy('findById', stored),
    findExpired: spy('findExpired', expired), listPublic: spy('listPublic', ['public']),
    listByOrganizer: spy('listByOrganizer', ['own']), listPending: spy('listPending', ['pending']), ...repository,
  };
  const imageStorage = { upload: spy('upload', { url: '/new.png', publicId: 'new-cover' }), delete: spy('delete'), ...storage };
  const campaignReviewRepository = { insert: spy('insertReview'), listByCampaign: spy('listReviews', ['review']) };
  const transactionManager = { run: async (work) => work(tx) };
  const deps = { campaignRepository, campaignReviewRepository, imageStorage, transactionManager, clock: () => now };
  const named = (name) => calls.filter((call) => call[0] === name);
  const order = () => calls.map(([name]) => name);
  // [actor, action, entity type, entity ID, details] of every audit event.
  const audits = () => named('audit').map(([, values]) => [...values.slice(0, 4), JSON.parse(values[4])]);
  return { service: new CampaignService(deps), reviews: new CampaignReviewService(deps), named, order, audits, stored, tx };
}

test('UC-04 public list and own list close expired campaigns first', async () => {
  const late = campaign(CampaignStatus.ACTIVE, { deadline: '2026-12-20' });
  const f = fixture({ expired: [late] });
  assert.deepEqual(await f.service.listPublicCampaigns(2), ['public']);
  assert.equal(late.status, CampaignStatus.CLOSED);
  assert.equal(late.closedAt, NOW);
  assert.deepEqual(f.named('findExpired'), [['findExpired', '2026-12-21', f.tx]]);
  assert.deepEqual(f.named('update'), [['update', late, f.tx]]);
  assert.deepEqual(f.named('listPublic'), [['listPublic', 2]]);
  assert.deepEqual(f.order(), ['findExpired', 'update', 'listPublic']);
  const old = campaign(CampaignStatus.ACTIVE, { deadline: '2026-12-20' }), own = fixture({ expired: [old] });
  assert.deepEqual(await own.service.listMyCampaigns(ORG), ['own']);
  assert.equal(old.status, CampaignStatus.CLOSED);
  assert.deepEqual(own.named('listByOrganizer'), [['listByOrganizer', ORG]]);
  assert.deepEqual(own.order(), ['findExpired', 'update', 'listByOrganizer']);
});

test('UC-04 the detail page closes an expired campaign before it is read', async () => {
  const f = fixture({ stored: campaign(CampaignStatus.ACTIVE) });
  await f.service.getCampaign('c1', undefined);
  assert.deepEqual(f.order(), ['findExpired', 'findById']);
  assert.deepEqual(f.named('findById'), [['findById', 'c1']]);
});

test('UC-04 the current date is the date in Vietnam', async () => {
  for (const [now, today] of [['2026-12-20T16:59:59Z', '2026-12-20'], ['2026-12-20T17:00:00Z', '2026-12-21']]) {
    const f = fixture({ now: new Date(now) });
    assert.equal(await f.service.closeExpired(f.service.today()), 0);
    assert.equal(f.named('findExpired')[0][1], today);
  }
});

test('UC-04 only ACTIVE and CLOSED campaigns are public; the organizer opens an own campaign in any status', async () => {
  for (const status of Object.values(CampaignStatus)) {
    const { service, stored } = fixture({ stored: campaign(status) });
    assert.equal(await service.getCampaign('c1', ORG), stored);
    if (['ACTIVE', 'CLOSED'].includes(status)) assert.equal(await service.getCampaign('c1', undefined), stored);
    else for (const viewer of [undefined, OTHER]) await assert.rejects(service.getCampaign('c1', viewer), failure(404));
  }
  await assert.rejects(fixture().service.getCampaign('missing', ORG), failure(404));
});

test('UC-10 create saves a draft without a cover, or submits a complete campaign', async () => {
  const draft = fixture();
  assert.equal((await draft.service.createCampaign(ORG, { title: 'Only a title' }, undefined, false)).status, CampaignStatus.DRAFT);
  assert.equal(draft.named('upload').length, 0);
  assert.equal(draft.named('insert')[0][2], draft.tx);
  assert.deepEqual(draft.audits(), [[ORG, 'create_draft', 'campaign', 'new', {}]]);
  const sent = fixture();
  const saved = await sent.service.createCampaign(ORG, FULL, FILE, true);
  assert.equal(saved.status, CampaignStatus.PENDING_APPROVAL);
  assert.deepEqual([saved.organizerId, saved.coverImageUrl, saved.coverPublicId], [ORG, '/new.png', 'new-cover']);
  assert.deepEqual(sent.named('upload'), [['upload', FILE]]);
  assert.deepEqual(sent.named('insert'), [['insert', saved, sent.tx]]);
  assert.deepEqual(sent.audits(), [[ORG, 'create_pending', 'campaign', 'new', {}]]);
});

test('UC-10 E1 an invalid submission saves nothing and removes the uploaded cover', async () => {
  const f = fixture();
  await assert.rejects(f.service.createCampaign(ORG, { ...FULL, deadline: '2026-12-21' }, FILE, true),
    (error) => error.status === 400 && error.fields.deadline === Messages.deadline);
  assert.equal(f.named('insert').length, 0);
  assert.deepEqual(f.named('delete'), [['delete', 'new-cover']]);
  await assert.rejects(f.service.createCampaign(ORG, FULL, undefined, true), (error) => error.fields.cover === Messages.cover);
  assert.equal(f.named('delete').length, 1);
});

test('UC-10 E2 a database error is reported even if the cover cannot be removed', async (t) => {
  t.mock.method(console, 'error', () => {});
  const broken = new Error('insert failed');
  const f = fixture({ repository: { insert: async () => { throw broken; } }, storage: { delete: async () => { throw new Error('offline'); } } });
  await assert.rejects(f.service.createCampaign(ORG, FULL, FILE, true), (error) => error === broken);
});

test('UC-10 E3 a failed cover upload stops the request', async (t) => {
  t.mock.method(console, 'error', () => {});
  const f = fixture({ storage: { upload: async () => { throw new Error('offline'); } } });
  await assert.rejects(f.service.createCampaign(ORG, FULL, FILE, true), (error) => error.status === 502 && Boolean(error.fields.cover));
  assert.equal(f.named('insert').length, 0);
});

test('UC-11 only the organizer changes a campaign, and only from the status they saw', async () => {
  const actions = [
    (s, who, expected) => s.updateCampaign(who, 'c1', { title: 'New' }, undefined, expected),
    (s, who, expected) => s.submitCampaign(who, 'c1', expected),
    (s, who, expected) => s.closeCampaign(who, 'c1', expected),
  ];
  for (const action of actions) {
    const f = fixture({ stored: campaign(CampaignStatus.ACTIVE) });
    await assert.rejects(action(f.service, OTHER), failure(403));
    await assert.rejects(action(f.service, ORG, 'DRAFT'), failure(409, Messages.changed));
    assert.equal(f.named('update').length, 0);
    await assert.rejects(action(fixture().service, ORG), failure(404));
  }
});

test('UC-11 an edited draft or rejected campaign becomes DRAFT, or PENDING_APPROVAL when it is sent', async () => {
  for (const status of [CampaignStatus.DRAFT, CampaignStatus.REJECTED]) {
    for (const [submit, expected] of [[false, CampaignStatus.DRAFT], [true, CampaignStatus.PENDING_APPROVAL]]) {
      const f = fixture({ stored: campaign(status) });
      const saved = await f.service.updateCampaign(ORG, 'c1', { story: 'With a budget' }, undefined, status, submit);
      assert.equal(saved.status, expected);
      assert.deepEqual(f.named('findForUpdate'), [['findForUpdate', 'c1', f.tx]]);
      assert.deepEqual(f.named('update'), [['update', f.stored, f.tx]]);
      assert.deepEqual(f.audits(), [[ORG, 'update_campaign', 'campaign', 'c1', { from: status, to: expected }]]);
    }
  }
});

test('UC-11 an unchanged rejected campaign cannot be sent again; saving it changes nothing (BR-09)', async () => {
  const f = fixture({ stored: campaign(CampaignStatus.REJECTED) });
  await assert.rejects(f.service.updateCampaign(ORG, 'c1', { ...FULL }, undefined, 'REJECTED', true), failure(409, Messages.unchangedRejected));
  assert.equal((await f.service.updateCampaign(ORG, 'c1', { ...FULL }, undefined, 'REJECTED', false)).status, CampaignStatus.REJECTED);
  assert.equal(f.named('update').length, 0);
});

test('UC-11 a changed active campaign needs approval again; an unchanged one stays active', async () => {
  const same = fixture({ stored: campaign(CampaignStatus.ACTIVE) });
  assert.equal((await same.service.updateCampaign(ORG, 'c1', { ...FULL }, undefined, 'ACTIVE', true)).status, CampaignStatus.ACTIVE);
  assert.equal(same.named('update').length + same.audits().length, 0);
  const changed = fixture({ stored: campaign(CampaignStatus.ACTIVE) });
  assert.equal((await changed.service.updateCampaign(ORG, 'c1', { title: 'New title' }, undefined, 'ACTIVE', true)).status, CampaignStatus.PENDING_APPROVAL);
  assert.deepEqual(changed.named('update'), [['update', changed.stored, changed.tx]]);
  assert.deepEqual(changed.audits(), [[ORG, 'update_campaign', 'campaign', 'c1', { from: 'ACTIVE', to: 'PENDING_APPROVAL' }]]);
});

test('UC-11 the goal cannot be lower than the amount raised', async () => {
  const at = () => fixture({ stored: campaign(CampaignStatus.ACTIVE, { amountRaised: 500000 }) });
  await assert.rejects(at().service.updateCampaign(ORG, 'c1', { goalAmount: 499999 }), failure(400));
  assert.equal((await at().service.updateCampaign(ORG, 'c1', { goalAmount: 500000 })).goalAmount, 500000);
});

test('UC-11 a replaced cover is deleted after the save; a refused edit deletes only the new one', async () => {
  const saved = fixture({ stored: campaign(CampaignStatus.DRAFT) });
  await saved.service.updateCampaign(ORG, 'c1', {}, FILE);
  assert.deepEqual(saved.named('delete'), [['delete', 'old']]);
  assert.ok(saved.order().indexOf('update') < saved.order().indexOf('delete'));
  const refused = fixture({ stored: campaign(CampaignStatus.CLOSED) });
  await assert.rejects(refused.service.updateCampaign(ORG, 'c1', {}, FILE), failure(409));
  assert.deepEqual(refused.named('delete'), [['delete', 'new-cover']]);
});

test('UC-11 submit accepts only a draft and close accepts only an active campaign', async () => {
  for (const status of Object.values(CampaignStatus)) {
    const submit = fixture({ stored: campaign(status) }), close = fixture({ stored: campaign(status) });
    if (status === CampaignStatus.DRAFT) {
      assert.equal((await submit.service.submitCampaign(ORG, 'c1', status)).status, CampaignStatus.PENDING_APPROVAL);
      assert.deepEqual(submit.named('update'), [['update', submit.stored, submit.tx]]);
      assert.deepEqual(submit.audits(), [[ORG, 'submit_campaign', 'campaign', 'c1', {}]]);
    } else {
      await assert.rejects(submit.service.submitCampaign(ORG, 'c1', status), failure(409));
      assert.equal(submit.named('update').length + submit.audits().length, 0);
    }
    if (status === CampaignStatus.ACTIVE) {
      const closed = await close.service.closeCampaign(ORG, 'c1', status);
      assert.equal(closed.status, CampaignStatus.CLOSED);
      assert.equal(closed.closedAt, NOW);
      assert.deepEqual(close.named('findForUpdate'), [['findForUpdate', 'c1', close.tx]]);
      assert.deepEqual(close.named('update'), [['update', close.stored, close.tx]]);
      assert.deepEqual(close.audits(), [[ORG, 'close', 'campaign', 'c1', {}]]);
    } else {
      await assert.rejects(close.service.closeCampaign(ORG, 'c1', status), failure(409));
      assert.equal(close.named('update').length + close.audits().length, 0);
    }
  }
});

test('UC-12 the queue and the review detail come from the repositories; an unknown campaign is refused', async () => {
  const f = fixture({ stored: campaign(CampaignStatus.PENDING_APPROVAL) });
  assert.deepEqual(await f.reviews.listPending(1), ['pending']);
  assert.deepEqual(f.named('listPending'), [['listPending', 1]]);
  assert.deepEqual(await f.reviews.getForReview('c1'), { campaign: f.stored, reviews: ['review'] });
  assert.deepEqual(f.named('listReviews'), [['listReviews', 'c1']]);
  await assert.rejects(fixture().reviews.getForReview('missing'), failure(404));
});

test('UC-13 a decision changes the status and records one review', async () => {
  for (const [decision, reason, status, comment] of [
    ['APPROVED', '', CampaignStatus.ACTIVE, null], ['REJECTED', ' Add a budget. ', CampaignStatus.REJECTED, 'Add a budget.'],
  ]) {
    const f = fixture({ stored: campaign(CampaignStatus.PENDING_APPROVAL) });
    assert.equal((await f.reviews.decide(ADMIN, 'c1', decision, reason)).status, status);
    const [[, review, tx]] = f.named('insertReview');
    assert.equal(tx, f.tx);
    assert.deepEqual([review.campaignId, review.adminId, review.decision, review.comment], ['c1', ADMIN, decision, comment]);
    assert.deepEqual(f.named('findForUpdate'), [['findForUpdate', 'c1', f.tx]]);
    assert.deepEqual(f.named('update'), [['update', f.stored, f.tx]]);
    assert.deepEqual(f.audits(), [[ADMIN, 'review_' + decision.toLowerCase(), 'campaign', 'c1', { reason }]]);
  }
});

test('UC-13 refused decisions record nothing', async () => {
  const cases = [
    [null, ADMIN, 'APPROVED', '', failure(404)],
    [campaign(CampaignStatus.PENDING_APPROVAL), ORG, 'APPROVED', '', failure(403)],
    [campaign(CampaignStatus.PENDING_APPROVAL), ADMIN, 'MAYBE', '', failure(400)],
    [campaign(CampaignStatus.PENDING_APPROVAL), ADMIN, 'REJECTED', '  ', failure(400, Messages.reasonRequired)],
    [campaign(CampaignStatus.PENDING_APPROVAL, { deadline: '2026-12-20' }), ADMIN, 'APPROVED', '', failure(409, Messages.deadlinePassed)],
    ...['DRAFT', 'ACTIVE', 'REJECTED', 'CLOSED'].map((s) => [campaign(s), ADMIN, 'APPROVED', '', failure(409, Messages.notPending)]),
  ];
  for (const [stored, who, decision, reason, expected] of cases) {
    const f = fixture({ stored });
    await assert.rejects(f.reviews.decide(who, 'c1', decision, reason), expected);
    assert.equal(f.named('insertReview').length + f.named('update').length + f.audits().length, 0);
  }
});
