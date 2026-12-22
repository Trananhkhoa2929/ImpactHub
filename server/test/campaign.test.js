import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Campaign, CampaignStatus, Messages, parseCampaignData } from '../src/domain/Campaign.js';
import { CampaignReview } from '../src/domain/CampaignReview.js';

const TODAY = '2026-12-05';
const COVER = { url: 'https://img.test/a.png', publicId: 'local/a.png' };
const FULL = { title: 'Clean water', summary: 'Water for schools', story: 'Story', goalAmount: 1000000, deadline: '2026-12-31' };

const draft = (data = FULL, cover = COVER) => Campaign.create('org-1', data, cover);
const pending = () => { const c = draft(); c.submitForReview(TODAY); return c; };
const active = () => { const c = pending(); c.approve(TODAY); return c; };
const fieldsOf = (fn) => { try { fn(); } catch (error) { return { status: error.status, fields: error.fields, message: error.message }; } return null; };

test('create: new campaign is DRAFT and only the title is required (UC-10 A2)', () => {
  const c = Campaign.create('org-1', { title: 'Only a title' });
  assert.equal(c.status, CampaignStatus.DRAFT);
  assert.equal(c.amountRaised, 0);
  assert.deepEqual(fieldsOf(() => Campaign.create('org-1', { title: '   ' })).fields, { title: Messages.title });
});

test('create: a filled field must already be valid', () => {
  const error = fieldsOf(() => Campaign.create('org-1', { title: 'T', summary: 'x'.repeat(201), goalAmount: 0 }));
  assert.equal(error.status, 400);
  assert.deepEqual(error.fields, { summary: Messages.summary, goalAmount: Messages.goalAmount });
  assert.equal(fieldsOf(() => Campaign.create('org-1', { title: 'x'.repeat(151) })).fields.title, Messages.title);
});

test('create and updateDetails with submit report every invalid BR-02 field at once (UC-10 E1, UC-11 E2)', () => {
  const all = { title: Messages.title, summary: Messages.summary, story: Messages.story, goalAmount: Messages.goalAmount, deadline: Messages.deadline, cover: Messages.cover };
  assert.deepEqual(fieldsOf(() => Campaign.create('org-1', { title: ' ' }, null, TODAY)).fields, all);
  const c = Campaign.create('org-1', { title: 'T' });
  assert.deepEqual(fieldsOf(() => c.updateDetails({ title: '', deadline: TODAY }, null, TODAY, true)).fields, all);
  assert.equal(c.title, 'T');
});

test('submitForReview: all BR-02 fields are required and the deadline is after today (UC-10 E1)', () => {
  const error = fieldsOf(() => Campaign.create('org-1', { title: 'T', deadline: TODAY }).submitForReview(TODAY));
  assert.deepEqual(Object.keys(error.fields).sort(), ['cover', 'deadline', 'goalAmount', 'story', 'summary']);
  const c = pending();
  assert.equal(c.status, CampaignStatus.PENDING_APPROVAL);
});

test('submitForReview: only from DRAFT', () => {
  assert.equal(fieldsOf(() => pending().submitForReview(TODAY)).status, 409);
});

test('approve: PENDING_APPROVAL → ACTIVE; refused when the deadline has passed (UC-13 E5)', () => {
  assert.equal(active().status, CampaignStatus.ACTIVE);
  const late = pending();
  const error = fieldsOf(() => late.approve('2027-01-01'));
  assert.equal(error.status, 409);
  assert.equal(error.message, Messages.deadlinePassed);
  assert.equal(late.status, CampaignStatus.PENDING_APPROVAL);
  // The deadline day itself is still valid (deadline < today is refused).
  const sameDay = pending();
  sameDay.approve('2026-12-31');
  assert.equal(sameDay.status, CampaignStatus.ACTIVE);
});

test('reject: needs a reason (BR-15) and only from PENDING_APPROVAL (UC-13 E1, E4)', () => {
  const c = pending();
  assert.equal(fieldsOf(() => c.reject('  ')).message, Messages.reasonRequired);
  assert.equal(c.status, CampaignStatus.PENDING_APPROVAL);
  c.reject(' Add the school names. ');
  assert.equal(c.status, CampaignStatus.REJECTED);
  assert.equal(c.rejectionReason, 'Add the school names.');
  assert.equal(fieldsOf(() => c.reject('again')).message, Messages.notPending);
  assert.equal(fieldsOf(() => draft().approve(TODAY)).message, Messages.notPending);
});

test('updateDetails: REJECTED → DRAFT (UC-11 A3); DRAFT stays DRAFT', () => {
  const c = pending();
  c.reject('Fix it');
  assert.equal(c.updateDetails({ story: c.story }, null, TODAY), false); // BR-09: an edit is required
  assert.equal(c.status, CampaignStatus.REJECTED);
  c.updateDetails({ story: 'Better story' }, null, TODAY);
  assert.equal(c.status, CampaignStatus.DRAFT);
  assert.equal(c.story, 'Better story');
  c.updateDetails({ summary: null }, null, TODAY);
  assert.equal(c.status, CampaignStatus.DRAFT);
  assert.equal(c.summary, null);
});

test('updateDetails: a BR-02 change of an ACTIVE campaign → PENDING_APPROVAL (UC-11 step 9)', () => {
  const c = active();
  assert.equal(c.updateDetails({ title: FULL.title }, null, TODAY), false);
  assert.equal(c.status, CampaignStatus.ACTIVE);
  assert.equal(c.updateDetails({ goalAmount: 2000000 }, null, TODAY), true);
  assert.equal(c.status, CampaignStatus.PENDING_APPROVAL);
  assert.equal(c.isPublic(), false);
});

test('updateDetails: a new cover of an ACTIVE campaign also needs re-approval', () => {
  const c = active();
  c.updateDetails({}, { url: 'https://img.test/b.png', publicId: 'local/b.png' }, TODAY);
  assert.equal(c.status, CampaignStatus.PENDING_APPROVAL);
  assert.equal(c.coverPublicId, 'local/b.png');
});

test('updateDetails: an ACTIVE edit must stay complete; PENDING and CLOSED are refused (UC-11 E2, E3)', () => {
  const c = active();
  assert.deepEqual(fieldsOf(() => c.updateDetails({ story: '' }, null, TODAY)).fields, { story: Messages.story });
  assert.equal(c.status, CampaignStatus.ACTIVE);
  assert.equal(c.story, FULL.story);
  assert.equal(fieldsOf(() => pending().updateDetails({ title: 'x' }, null, TODAY)).status, 409);
  const closed = active();
  closed.close(new Date());
  assert.equal(fieldsOf(() => closed.updateDetails({ title: 'x' }, null, TODAY)).message, Messages.changed);
});

test('close: only ACTIVE → CLOSED; CLOSED is final and stays public (BR-09)', () => {
  const c = active();
  const now = new Date('2026-12-06T03:00:00Z');
  c.close(now);
  assert.equal(c.status, CampaignStatus.CLOSED);
  assert.equal(c.closedAt, now);
  assert.equal(c.isPublic(), true);
  assert.equal(fieldsOf(() => c.close(now)).status, 409);
  assert.equal(fieldsOf(() => draft().close(now)).status, 409);
});

test('canReceiveDonation and progressPercent (BR-10, FR-05.2)', () => {
  const c = active();
  assert.equal(c.canReceiveDonation('2026-12-31'), true);
  assert.equal(c.canReceiveDonation('2027-01-01'), false);
  c.addDonation(250000);
  assert.equal(c.progressPercent(), 25);
  c.addDonation(5000000);
  assert.equal(c.progressPercent(), 100);
  assert.equal(pending().canReceiveDonation(TODAY), false);
});

test('toJSON shows the rejection reason only while REJECTED', () => {
  const c = pending();
  c.reject('Reason');
  assert.equal(c.toJSON().rejectionReason, 'Reason');
  c.updateDetails({ title: 'New' }, null, TODAY);
  assert.equal(c.toJSON().rejectionReason, null);
});

test('parseCampaignData: form strings to CampaignData', () => {
  assert.deepEqual(parseCampaignData({ title: ' T ', summary: '', goalAmount: '1500000', deadline: '2026-12-31' }),
    { title: 'T', summary: null, goalAmount: 1500000, deadline: '2026-12-31' });
  assert.ok(Number.isNaN(parseCampaignData({ goalAmount: '12.5' }).goalAmount));
  assert.deepEqual(parseCampaignData({}), {});
});

test('CampaignReview.create: REJECTED needs a comment (BR-15)', () => {
  assert.equal(fieldsOf(() => CampaignReview.create('c', 'a', 'REJECTED', '')).status, 400);
  assert.equal(fieldsOf(() => CampaignReview.create('c', 'a', 'MAYBE', 'x')).status, 400);
  assert.equal(CampaignReview.create('c', 'a', 'APPROVED').comment, null);
});
