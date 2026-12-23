// Uses a unique temporary schema; never resets the user's public schema or data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, createHmac } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { buildServer } from 'pay-sandbox';
import { VnpayAdapter } from '../src/modules/donation/vnpay.adapter.js';
import { readFile,readdir } from 'node:fs/promises';
import pg from 'pg';
import { createModules } from '../src/container.js';
import { createApp } from '../src/app.js';
import { TokenService } from '../src/services/TokenService.js';
import { env } from '../src/config/env.js';

const connectionString = process.env.DONATION_TEST_DATABASE_URL;

test('Donation Module API and PostgreSQL transactions', {
  skip: !connectionString && 'DONATION_TEST_DATABASE_URL is not set',
}, async (t) => {
  const schema = `donation_test_${randomUUID().replaceAll('-', '')}`;
  const admin = new pg.Pool({ connectionString });
  let pool; let server;
  t.after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
    await pool?.end();
    try { await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`); }
    finally { await admin.end(); }
  });
  await admin.query(`CREATE SCHEMA ${schema}`);
  pool = new pg.Pool({ connectionString, max: 8, options: `-c search_path=${schema},public` });
  for (const name of (await readdir(new URL('../../database/migrations/',import.meta.url))).filter(f=>f.endsWith('.sql')).sort()) {
    await pool.query(await readFile(new URL(`../../database/migrations/${name}`, import.meta.url), 'utf8'));
  }
  let now = new Date('2026-12-05T03:00:00Z');
  const gateway = new VnpayAdapter({ baseUrl: 'http://127.0.0.1:1', tmnCode: 'TESTONLY', hashSecret: 'test-only-secret', returnUrl: 'http://localhost/return' });
  const modules = await createModules({ pool, imageStorage: {}, clock: () => now, sandboxGateway: gateway });
  server = createApp(modules).listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const tokenService = new TokenService({ secret: env.jwtSecret, expiresIn: env.jwtExpiresIn, db:pool });

  async function user(role = 1) {
    const { rows: [u] } = await pool.query(
      `INSERT INTO user_account(email, password_hash, full_name) VALUES ($1,'test-hash','Private Donor Name') RETURNING id`,
      [`${randomUUID()}@test.local`]);
    await pool.query('INSERT INTO user_role(user_id, role_id) VALUES ($1,$2)', [u.id, role]);
    return { ...u, token: await tokenService.issue(u) };
  }
  async function campaign(u, status = 'ACTIVE', deadline = '2026-12-31') {
    const { rows: [c] } = await pool.query(
      `INSERT INTO campaign(organizer_id,title,summary,story,cover_image_url,cover_public_id,goal_amount,deadline,status,closed_at)
       VALUES ($1,'Test campaign','Summary','Story','https://img.test/cover.jpg','test/cover',1000000,$2,$3,$4) RETURNING id`,
      [u.id, deadline, status, status === 'CLOSED' ? new Date() : null]);
    return c;
  }
  async function call(method, path, u, body) {
    const response = await fetch(base + path, { method, headers: {
      ...(u ? { Authorization: `Bearer ${u.token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}),
    }, ...(body ? { body: JSON.stringify(body) } : {}) });
    return { status: response.status, body: await response.json() };
  }
  const removedDirectDonation = (c, u, data = {}) => call('POST', `/campaigns/${c.id}/donations`, u,
    { donationId: randomUUID(), amount: '10000', ...data });
  const total = async (c) => (await pool.query('SELECT amount_raised::text AS amount FROM campaign WHERE id = $1', [c.id])).rows[0].amount;

  function signedIpn(id, overrides = {}) {
    const params = { vnp_TmnCode: 'TESTONLY', vnp_TxnRef: id.replaceAll('-', ''), vnp_Amount: '1000000',
      vnp_ResponseCode: '00', vnp_TransactionStatus: '00', vnp_TransactionNo: String(Date.now()) + String(Math.floor(Math.random() * 100000)), ...overrides };
    const query = new URLSearchParams(Object.entries(params).sort(([a],[b]) => a.localeCompare(b)));
    query.set('vnp_SecureHash', createHmac('sha512', 'test-only-secret').update(query.toString()).digest('hex'));
    return query.toString();
  }
  const checkout = (c, u, data = {}) => call('POST', `/campaigns/${c.id}/sandbox-payments`, u,
    { donationId: randomUUID(), amount: '10000', ...data });
  const ipn = (query) => call('GET', `/donations/sandbox/ipn?${query}`);

  await t.test('gateway requires donor role, validates input and disables direct donation', async () => {
    const u = await user(); const organizer = await user(2); const c = await campaign(u);
    assert.equal((await call('GET', '/donations/health')).status, 200);
    assert.equal((await checkout(c, null)).status, 401);
    assert.equal((await checkout(c, organizer)).status, 403);
    for (const amount of ['9999', '10000.5', '-10000']) assert.equal((await checkout(c, u, { amount })).status, 400);
    assert.equal((await removedDirectDonation(c, u)).status, 404);
    assert.equal((await call('GET', '/donations/wallet', u)).status, 404);
    assert.equal(await total(c), '0');
  });
  await t.test('sandbox session requires owner; matching retry returns same link; duplicate signed IPN records donation once', async () => {
    const u = await user(); const c = await campaign(u); const donationId = randomUUID();
    const created = await checkout(c, u, { donationId });
    assert.equal(created.status, 201);
    assert.equal(created.body.status, 'PENDING');
    assert.equal(new URL(created.body.checkoutUrl).hostname, '127.0.0.1');
    assert.equal(new URL(created.body.checkoutUrl).searchParams.get('vnp_Amount'), '1000000');
    assert.equal((await checkout(c, u, { donationId })).body.checkoutUrl, created.body.checkoutUrl);
    assert.equal((await checkout(c, u, { donationId, amount: '20000' })).status, 409);
    assert.equal((await call('GET', `/donations/sandbox/${donationId}`, await user())).status, 404);
    assert.equal((await call('GET', `/donations/sandbox/${donationId}?vnp_ResponseCode=00`, u)).body.status, 'PENDING');
    assert.equal((await removedDirectDonation(c, u, { donationId })).status, 404);
    const query = signedIpn(donationId);
    const responses = await Promise.all([ipn(query), ipn(query)]);
    assert.deepEqual(responses.map((r) => r.body.RspCode).sort(), ['00','02']);
    assert.equal(await total(c), '10000');
    assert.equal((await call('GET', '/donations', u)).body.items[0].method, 'SANDBOX_GATEWAY');
  });

  await t.test('wrong signature/merchant/currency/amount and duplicate fields cannot settle a sandbox session', async () => {
    const u = await user(); const c = await campaign(u); const created = await checkout(c, u); const id = created.body.id;
    const tampered = new URLSearchParams(signedIpn(id)); tampered.set('vnp_Amount', '2000000');
    assert.equal((await ipn(tampered)).body.RspCode, '97');
    assert.equal((await ipn(signedIpn(id, { vnp_TmnCode: 'OTHER' }))).body.RspCode, '97');
    assert.equal((await ipn(signedIpn(id, { vnp_CurrCode: 'USD' }))).body.RspCode, '97');
    assert.equal((await ipn(signedIpn(id, { vnp_Amount: '2000000' }))).body.RspCode, '04');
    assert.equal((await ipn(signedIpn(randomUUID()))).body.RspCode, '01');
    assert.equal((await ipn(signedIpn(id) + '&vnp_Amount=1000000')).body.RspCode, '97');
    assert.equal((await call('GET', `/donations/sandbox/${id}`, u)).body.status, 'PENDING');
    assert.equal(await total(c), '0');
  });

  await t.test('cancelled checkout and campaign closed before success notification create no successful donation', async () => {
    const u = await user(); const c = await campaign(u); const cancelled = await checkout(c, u);
    assert.equal((await ipn(signedIpn(cancelled.body.id, { vnp_ResponseCode: '24', vnp_TransactionStatus: '02' }))).body.RspCode, '00');
    assert.equal((await call('GET', `/donations/sandbox/${cancelled.body.id}`, u)).body.status, 'FAILED');
    const late = await checkout(c, u);
    await pool.query("UPDATE campaign SET status='CLOSED',closed_at=now() WHERE id=$1", [c.id]);
    assert.equal((await ipn(signedIpn(late.body.id))).body.RspCode, '00');
    assert.equal((await call('GET', `/donations/sandbox/${late.body.id}`, u)).body.failureReason, 'CAMPAIGN_NOT_ACCEPTING_DONATIONS');
    assert.equal((await call('GET', '/donations', u)).body.total, 0);
  });

  await t.test('sandbox settlement failure rolls back record/total/session; notification can retry', async (sub) => {
    const u = await user(); const c = await campaign(u); const created = await checkout(c, u);
    sub.mock.method(console, 'error', () => {});
    await pool.query(`CREATE FUNCTION reject_sandbox_test() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN IF NEW.id = '${c.id}'::uuid THEN RAISE EXCEPTION 'Test failure'; END IF; RETURN NEW; END; $$;
      CREATE TRIGGER reject_sandbox_test BEFORE UPDATE ON campaign FOR EACH ROW EXECUTE FUNCTION reject_sandbox_test();`);
    const query = signedIpn(created.body.id);
    assert.equal((await ipn(query)).body.RspCode, '99');
    assert.equal((await call('GET', `/donations/sandbox/${created.body.id}`, u)).body.status, 'PENDING');
    assert.equal((await call('GET', '/donations', u)).body.total, 0);
    assert.equal(await total(c), '0');
    await pool.query('DROP TRIGGER reject_sandbox_test ON campaign; DROP FUNCTION reject_sandbox_test()');
    assert.equal((await ipn(query)).body.RspCode, '00');
  });

  await t.test('pay-sandbox package end-to-end: hosted checkout, signed IPN, success/cancel/decline/expiry', async () => {
    const oldNow = now; const oldBase = gateway.baseUrl;
    const emulator = await buildServer({ config: { host: '127.0.0.1', port: 0,
      providers: { vnpay: { tmnCode: 'TESTONLY', hashSecret: 'test-only-secret',
        ipnUrl: `${base}/donations/sandbox/ipn`, ipnMethod: 'GET', defaultReturnUrl: 'http://localhost/return' } },
    } });
    try {
      const emulatorBase = await emulator.app.listen({ host: '127.0.0.1', port: 0 });
      gateway.baseUrl = emulatorBase; now = new Date();
      const u = await user(); const c = await campaign(u, 'ACTIVE', new Date(now.getTime() + 7 * 86400000).toISOString().slice(0,10));
      assert.equal((await call('GET', '/donations/sandbox/settings')).body.available, true);
      for (const status of ['00','24','51','11']) {
        const created = await checkout(c, u);
        const page = await fetch(created.body.checkoutUrl);
        assert.equal(page.status, 200); assert.match(await page.text(), /pay-sandbox/);
        const response = await fetch(`${emulatorBase}/__sandbox/providers/vnpay/orders/${created.body.id.replaceAll('-', '')}/webhook`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }),
        });
        assert.equal(response.status, 200);
        let result;
        for (let attempt = 0; attempt < 60; attempt++) {
          result = await call('GET', `/donations/sandbox/${created.body.id}`, u);
          if (result.body.status !== 'PENDING') break;
          await delay(50);
        }
        assert.equal(result.body.status, status === '00' ? 'SUCCESS' : 'FAILED');
      }
      assert.equal((await call('GET', '/donations', u)).body.total, 1);
      assert.equal(await total(c), '10000');
    } finally { gateway.baseUrl = oldBase; now = oldNow; await emulator.app.close(); }
  });

  await t.test('a settled record cannot replay as another checkout; DB constraints remain enforced', async () => {
    const u = await user(); const c = await campaign(u); const donationId = randomUUID();
    await pool.query(`INSERT INTO donation(id,donor_id,campaign_id,amount,method) VALUES ($1,$2,$3,10000,'SANDBOX_GATEWAY')`, [donationId, u.id, c.id]);
    await pool.query('UPDATE campaign SET amount_raised=10000 WHERE id=$1', [c.id]);
    assert.equal((await checkout(c, u, { donationId })).status, 409);
    await assert.rejects(pool.query(`INSERT INTO donation(id,donor_id,campaign_id,amount) VALUES ($1,$2,$3,9999)`, [randomUUID(), u.id, c.id]), { code: '23514' });
    const { rows } = await pool.query(`SELECT c.id FROM campaign c WHERE c.amount_raised <>
      (SELECT coalesce(sum(d.amount),0) FROM donation d WHERE d.campaign_id=c.id)`);
    assert.equal(rows.length, 0);
  });
});
