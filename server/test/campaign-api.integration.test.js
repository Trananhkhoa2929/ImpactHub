// HTTP tests of the campaign and review routes against a real PostgreSQL database.
// Runs only when TEST_DATABASE_URL is set; that database is EMPTIED first, so never point it at real data.
//   TEST_DATABASE_URL=postgresql://… npm test
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { readFile,readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../src/app.js';
import { createModules } from '../src/container.js';
import { PasswordHasher } from '../src/services/PasswordHasher.js';
import '../src/config/database.js'; // registers the DATE / BIGINT parsers

const url = process.env.TEST_DATABASE_URL;
const skip = url ? false : 'TEST_DATABASE_URL is not set';
const PASSWORD = 'Test@2026';
let pool;
let server;
let base;
let now = new Date('2026-12-05T03:00:00Z'); // 10:00 in Vietnam
const uploads = [];
const deleted = [];

const fakeStorage = {
  async upload(file) {
    const ref = { url: `https://img.test/${uploads.length}.png`, publicId: `test/${uploads.length}` };
    uploads.push({ ref, size: file.size });
    return ref;
  },
  async delete(publicId) { deleted.push(publicId); },
};

async function call(method, route, { token, json, form } = {}) {
  const headers = {};
  if (token) headers.authorization = `Bearer ${token}`;
  let body;
  if (json) { headers['content-type'] = 'application/json'; body = JSON.stringify(json); }
  if (form) {
    body = new FormData();
    for (const [key, value] of Object.entries(form)) {
      if (key === 'cover') body.append('cover', new Blob([value.bytes], { type: value.type }), value.name);
      else body.append(key, String(value));
    }
  }
  const res = await fetch(base + route, { method, headers, body });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

const PNG = { bytes: new Uint8Array([137, 80, 78, 71]), type: 'image/png', name: 'cover.png' };
const FULL = { title: 'Clean water', summary: 'Water for schools', story: 'Long story', goalAmount: '1000000', deadline: '2026-12-31' };
const tokens = {};

before(async () => {
  if (skip) return;
  pool = new pg.Pool({ connectionString: url, max: 5 });
  const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../database/migrations');
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  for(const file of (await readdir(dir)).filter(f=>f.endsWith('.sql')).sort()) await pool.query(await readFile(path.join(dir,file),'utf8'));
  const hash = await new PasswordHasher(4).hash(PASSWORD);
  const users = [['admin@t.test', 'Admin', [1, 2, 4]], ['org@t.test', 'Org One', [1, 2]], ['org2@t.test', 'Org Two', [1, 2]], ['donor@t.test', 'Donor Only', [1]]];
  for (const [email, name, roles] of users) {
    const { rows } = await pool.query('INSERT INTO user_account (email, password_hash, full_name) VALUES ($1, $2, $3) RETURNING id', [email, hash, name]);
    for (const role of roles) await pool.query('INSERT INTO user_role VALUES ($1, $2)', [rows[0].id, role]);
  }
  const modules = await createModules({ pool, imageStorage: fakeStorage, clock: () => now });
  server = createApp(modules).listen(0);
  base = `http://127.0.0.1:${server.address().port}/api`;
  for (const [key, email] of [['admin', 'admin@t.test'], ['org', 'org@t.test'], ['org2', 'org2@t.test'], ['donor', 'donor@t.test']]) {
    const res = await call('POST', '/auth/login', { json: { email, password: PASSWORD } });
    assert.equal(res.status, 200);
    tokens[key] = res.body.token;
  }
});

after(async () => {
  server?.close();
  await pool?.end();
});

test('login: wrong password → 401 with one message for both cases', { skip }, async () => {
  const res = await call('POST', '/auth/login', { json: { email: 'org@t.test', password: 'nope' } });
  assert.equal(res.status, 401);
  assert.equal(res.body.message, 'The email or password is incorrect.');
});

test('UC-10 / UC-12 / UC-13: create, submit, review and publish', { skip }, async () => {
  // Guest and a user without the Organizer role cannot create (BR-16, BR-01).
  assert.equal((await call('POST', '/campaigns', { form: { title: 'x' } })).status, 401);
  assert.equal((await call('POST', '/campaigns', { token: tokens.donor, form: { title: 'x' } })).status, 403);

  // E1: missing fields on submit; the uploaded cover is deleted again.
  const invalid = await call('POST', '/campaigns', { token: tokens.org, form: { title: 'T', submit: 'true', cover: PNG } });
  assert.equal(invalid.status, 400);
  assert.deepEqual(Object.keys(invalid.body.fields).sort(), ['deadline', 'goalAmount', 'story', 'summary']);
  assert.equal(deleted.at(-1), uploads.at(-1).ref.publicId);

  // A2: save a draft with the title only.
  const saved = await call('POST', '/campaigns', { token: tokens.org, form: { title: 'Draft only' } });
  assert.equal(saved.status, 201);
  assert.equal(saved.body.status, 'DRAFT');

  // Main flow: submit → PENDING_APPROVAL, not public (BR-03).
  const created = await call('POST', '/campaigns', { token: tokens.org, form: { ...FULL, submit: 'true', cover: PNG } });
  assert.equal(created.status, 201);
  assert.equal(created.body.status, 'PENDING_APPROVAL');
  const id = created.body.id;
  assert.equal((await call('GET', `/campaigns/${id}`)).status, 404);
  assert.equal((await call('GET', `/campaigns/${id}`, { token: tokens.org })).status, 200);
  assert.equal((await call('GET', '/campaigns')).body.items.some((c) => c.id === id), false);

  // UC-12: only administrators see the queue (BR-04).
  assert.equal((await call('GET', '/admin/campaigns/pending', { token: tokens.org })).status, 403);
  const queue = await call('GET', '/admin/campaigns/pending', { token: tokens.admin });
  assert.deepEqual(queue.body.items.map((c) => c.id), [id]);

  // UC-13 E3: a non-administrator cannot decide.
  assert.equal((await call('POST', `/admin/campaigns/${id}/decision`, { token: tokens.org, json: { decision: 'APPROVED' } })).status, 403);
  // E4: Reject needs a reason; the status is unchanged.
  const noReason = await call('POST', `/admin/campaigns/${id}/decision`, { token: tokens.admin, json: { decision: 'REJECTED', reason: ' ' } });
  assert.equal(noReason.status, 400);
  assert.equal(noReason.body.message, 'Explain what must be corrected before resubmission.');

  const approved = await call('POST', `/admin/campaigns/${id}/decision`, { token: tokens.admin, json: { decision: 'APPROVED' } });
  assert.equal(approved.status, 200);
  assert.equal(approved.body.status, 'ACTIVE');
  // E1: a second decision is refused.
  const again = await call('POST', `/admin/campaigns/${id}/decision`, { token: tokens.admin, json: { decision: 'APPROVED' } });
  assert.equal(again.status, 409);
  assert.equal(again.body.message, 'This campaign is no longer pending. Refresh the list.');

  // FR-04.3: now public.
  assert.equal((await call('GET', `/campaigns/${id}`)).status, 200);
  assert.equal((await call('GET', '/campaigns')).body.items.some((c) => c.id === id), true);
  const reviews = (await call('GET', `/admin/campaigns/${id}`, { token: tokens.admin })).body.reviews;
  assert.equal(reviews.length, 1);
  assert.equal(reviews[0].decision, 'APPROVED');
});

test('UC-11: edit, re-approval, rejection with reason, resubmit and close', { skip }, async () => {
  const id = (await call('POST', '/campaigns', { token: tokens.org, form: { ...FULL, title: 'Books', submit: 'true', cover: PNG } })).body.id;
  await call('POST', `/admin/campaigns/${id}/decision`, { token: tokens.admin, json: { decision: 'APPROVED' } });

  // E1 / BR-18: another organizer cannot edit or close it.
  assert.equal((await call('PATCH', `/campaigns/${id}`, { token: tokens.org2, form: { title: 'Mine now' } })).status, 403);
  assert.equal((await call('POST', `/campaigns/${id}/close`, { token: tokens.org2, json: {} })).status, 403);

  // E3: the status the organizer saw has changed.
  const stale = await call('PATCH', `/campaigns/${id}`, { token: tokens.org, form: { title: 'New', expectedStatus: 'DRAFT' } });
  assert.equal(stale.status, 409);
  assert.equal(stale.body.message, 'This campaign has changed. Refresh the page to see its current status.');

  // Step 9: a BR-02 change of an ACTIVE campaign → PENDING_APPROVAL and hidden; the old cover is replaced.
  const edited = await call('PATCH', `/campaigns/${id}`, { token: tokens.org, form: { goalAmount: '2000000', expectedStatus: 'ACTIVE', cover: PNG } });
  assert.equal(edited.status, 200);
  assert.equal(edited.body.status, 'PENDING_APPROVAL');
  assert.equal(edited.body.goalAmount, 2000000);
  assert.equal((await call('GET', `/campaigns/${id}`)).status, 404);
  // A pending campaign cannot be edited.
  assert.equal((await call('PATCH', `/campaigns/${id}`, { token: tokens.org, form: { title: 'x' } })).status, 409);

  // UC-13 reject with a reason → the organizer sees it (BR-15).
  await call('POST', `/admin/campaigns/${id}/decision`, { token: tokens.admin, json: { decision: 'REJECTED', reason: 'Show the budget.' } });
  const mine = (await call('GET', '/my/campaigns', { token: tokens.org })).body.find((c) => c.id === id);
  assert.equal(mine.status, 'REJECTED');
  assert.equal(mine.rejectionReason, 'Show the budget.');

  // A3: editing a rejected campaign saves it as DRAFT; A4: submit again.
  const redraft = await call('PATCH', `/campaigns/${id}`, { token: tokens.org, form: { story: 'Budget: …', expectedStatus: 'REJECTED' } });
  assert.equal(redraft.body.status, 'DRAFT');
  const resubmitted = await call('POST', `/campaigns/${id}/submit`, { token: tokens.org, json: { expectedStatus: 'DRAFT' } });
  assert.equal(resubmitted.body.status, 'PENDING_APPROVAL');
  await call('POST', `/admin/campaigns/${id}/decision`, { token: tokens.admin, json: { decision: 'APPROVED' } });
  const reviews = (await call('GET', `/admin/campaigns/${id}`, { token: tokens.admin })).body.reviews;
  assert.deepEqual(reviews.map((r) => r.decision), ['APPROVED', 'REJECTED', 'APPROVED']);

  // A1 (FR-03.3): close; CLOSED stays public and read-only.
  const closed = await call('POST', `/campaigns/${id}/close`, { token: tokens.org, json: { expectedStatus: 'ACTIVE' } });
  assert.equal(closed.body.status, 'CLOSED');
  assert.ok(closed.body.closedAt);
  assert.equal((await call('GET', `/campaigns/${id}`)).status, 200);
  assert.equal((await call('PATCH', `/campaigns/${id}`, { token: tokens.org, form: { title: 'x' } })).status, 409);
  assert.equal((await call('POST', `/campaigns/${id}/close`, { token: tokens.org, json: {} })).status, 409);
});

test('BR-09: automatic close after the deadline day; approval refused after the deadline (UC-13 E5)', { skip }, async () => {
  const active = (await call('POST', '/campaigns', { token: tokens.org, form: { ...FULL, title: 'Ends soon', deadline: '2026-12-06', submit: 'true', cover: PNG } })).body.id;
  await call('POST', `/admin/campaigns/${active}/decision`, { token: tokens.admin, json: { decision: 'APPROVED' } });
  const waiting = (await call('POST', '/campaigns', { token: tokens.org, form: { ...FULL, title: 'Waits too long', deadline: '2026-12-06', submit: 'true', cover: PNG } })).body.id;

  now = new Date('2026-12-06T16:59:00Z'); // 23:59 on the deadline day in Vietnam: still ACTIVE
  assert.equal((await call('GET', `/campaigns/${active}`)).body.status, 'ACTIVE');

  now = new Date('2026-12-06T17:00:00Z'); // 00:00 on 7 Dec in Vietnam
  assert.equal((await call('GET', `/campaigns/${active}`)).body.status, 'CLOSED');
  const late = await call('POST', `/admin/campaigns/${waiting}/decision`, { token: tokens.admin, json: { decision: 'APPROVED' } });
  assert.equal(late.status, 409);
  assert.match(late.body.message, /deadline has passed/);
  now = new Date('2026-12-05T03:00:00Z');
});

test('cover upload: only PNG or JPG; the database CHECK keeps BR-02 even if a service is bypassed', { skip }, async () => {
  const gif = await call('POST', '/campaigns', { token: tokens.org, form: { title: 'Gif', cover: { bytes: new Uint8Array([71, 73, 70]), type: 'image/gif', name: 'a.gif' } } });
  assert.equal(gif.status, 400);
  assert.equal(gif.body.fields.cover, 'Choose a PNG or JPG cover image.');
  const { rows: [{ id: orgId }] } = await pool.query("SELECT id FROM user_account WHERE email = 'org@t.test'");
  await assert.rejects(pool.query("INSERT INTO campaign (organizer_id, title, status) VALUES ($1, 'x', 'PENDING_APPROVAL')", [orgId]), /ck_campaign_br02/);
  await assert.rejects(pool.query("INSERT INTO campaign (organizer_id, title, status) VALUES ($1, 'x', 'PUBLISHED')", [orgId]), /check/);
});
