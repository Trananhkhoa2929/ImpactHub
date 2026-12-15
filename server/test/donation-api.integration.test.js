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
  const donate = (c, u, data = {}) => call('POST', `/campaigns/${c.id}/donations`, u,
    { donationId: randomUUID(), amount: '10000', ...data });
  const wallet = async (u) => (await pool.query('SELECT balance::text FROM wallet WHERE user_id = $1', [u.id])).rows[0].balance;
  const total = async (c) => (await pool.query('SELECT amount_raised::text AS amount FROM campaign WHERE id = $1', [c.id])).rows[0].amount;

  await t.test('health stays public; wallet and create require a real DONOR role', async () => {
    const u = await user(); const organizerOnly = await user(2); const c = await campaign(u);
    assert.equal((await call('GET', '/donations/health')).status, 200);
    assert.equal((await call('GET', '/donations/wallet')).status, 401);
    assert.equal((await call('GET', '/donations/wallet', organizerOnly)).status, 403);
    assert.equal((await donate(c, null)).status, 401);
    assert.equal((await donate(c, organizerOnly)).status, 403);
    assert.equal((await call('GET', '/donations/wallet', u)).body.balance, '2500000');
  });

  await t.test('successful donation commits record, debit and campaign total together; exact JSON money', async () => {
    const u = await user(); const c = await campaign(u);
    const created = await donate(c, u, { message: 'Thank you', donorId: 'attacker', status: 'PENDING', method: 'SANDBOX_GATEWAY' });
    assert.equal(created.status, 201);
    assert.equal(created.body.donorId, u.id);
    assert.equal(created.body.amount, '10000');
    assert.equal(created.body.currency, 'VND');
    assert.equal(created.body.status, 'SUCCESS');
    assert.equal(created.body.method, 'DEMO_WALLET');
    assert.equal(await wallet(u), '2490000');
    assert.equal(await total(c), '10000');
    assert.equal((await call('GET', `/donations/${created.body.id}`, u)).status, 200);
  });

  await t.test('invalid and insufficient requests leave balance, total and history unchanged', async () => {
    const u = await user(); const c = await campaign(u);
    for (const data of [{ amount: '9999' }, { amount: 10000.1 }, { message: 'x'.repeat(201) }, { donationId: 'bad' }, { isAnonymous: 'false' }]) {
      assert.equal((await donate(c, u, data)).status, 400);
    }
    const denied = await donate(c, u, { amount: '2500001' });
    assert.equal(denied.status, 409);
    assert.equal(denied.body.code, 'INSUFFICIENT_BALANCE');
    assert.equal(await wallet(u), '2500000');
    assert.equal(await total(c), '0');
    assert.equal((await call('GET', '/donations', u)).body.total, 0);
  });

  await t.test('closed, draft, unapproved and expired campaigns refuse donations; Vietnam deadline day remains eligible', async () => {
    const u = await user();
    for (const c of [await campaign(u, 'CLOSED'), await campaign(u, 'DRAFT'), await campaign(u, 'PENDING_APPROVAL'), await campaign(u, 'ACTIVE', '2026-12-04')]) {
      assert.equal((await donate(c, u)).body.code, 'CAMPAIGN_NOT_ACCEPTING_DONATIONS');
    }
    now = new Date('2026-12-04T17:30:00Z');
    assert.equal((await donate(await campaign(u, 'ACTIVE', '2026-12-05'), u)).status, 201);
    now = new Date('2026-12-05T03:00:00Z');
  });

  await t.test('matching retry returns 200, including after full wallet spend and campaign closure', async () => {
    const u = await user(); const c = await campaign(u); const donationId = randomUUID();
    assert.equal((await donate(c, u, { donationId, amount: '2500000' })).status, 201);
    await pool.query("UPDATE campaign SET status='CLOSED',closed_at=now() WHERE id=$1", [c.id]);
    assert.equal((await donate(c, u, { donationId, amount: '2500000' })).status, 200);
    assert.equal(await wallet(u), '0');
    assert.equal(await total(c), '2500000');
    assert.equal((await call('GET', '/donations', u)).body.total, 1);
  });

  await t.test('reused UUID rejects changed amount/message/anonymity/campaign/owner without exposing a record', async () => {
    const u = await user(); const other = await user(); const c = await campaign(u); const otherCampaign = await campaign(u);
    const donationId = randomUUID();
    await donate(c, u, { donationId });
    for (const changes of [{ amount: '20000' }, { message: 'Changed' }, { isAnonymous: true }]) {
      assert.equal((await donate(c, u, { donationId, ...changes })).body.code, 'IDEMPOTENCY_CONFLICT');
    }
    assert.equal((await donate(otherCampaign, u, { donationId })).status, 409);
    assert.equal((await donate(c, other, { donationId })).status, 409);
    assert.equal((await call('GET', `/donations/${donationId}`, other)).status, 404);
    assert.equal(await wallet(u), '2490000');
    assert.equal(await wallet(other), '2500000');
  });

  await t.test('two concurrent retries debit once; two different requests cannot overdraw a wallet', async () => {
    const u = await user(); const c = await campaign(u); const donationId = randomUUID();
    const repeated = await Promise.all([donate(c, u, { donationId }), donate(c, u, { donationId })]);
    assert.deepEqual(repeated.map((r) => r.status).sort(), [200, 201]);
    assert.equal(await wallet(u), '2490000');
    const other = await campaign(u);
    const competing = await Promise.all([donate(c, u, { amount: '2000000' }), donate(other, u, { amount: '2000000' })]);
    assert.deepEqual(competing.map((r) => r.status).sort(), [201, 409]);
    assert.equal(await wallet(u), '490000');
  });

  await t.test('cross-owner concurrent UUID collision has one winner and only one debit', async () => {
    const a = await user(); const b = await user(); const ca = await campaign(a); const cb = await campaign(b); const donationId = randomUUID();
    const results = await Promise.all([donate(ca, a, { donationId }), donate(cb, b, { donationId })]);
    assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
    assert.deepEqual([await wallet(a), await wallet(b)].sort(), ['2490000', '2500000']);
  });

  await t.test('database failure after debit rolls back all three writes', async (sub) => {
    const u = await user(); const c = await campaign(u); const donationId = randomUUID();
    sub.mock.method(console, 'error', () => {});
    await pool.query(`CREATE FUNCTION reject_donation_test() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN IF NEW.id = '${c.id}'::uuid THEN RAISE EXCEPTION 'Test rollback'; END IF; RETURN NEW; END; $$;
      CREATE TRIGGER reject_donation_test BEFORE UPDATE ON campaign FOR EACH ROW EXECUTE FUNCTION reject_donation_test();`);
    assert.equal((await donate(c, u, { donationId })).status, 500);
    assert.equal(await wallet(u), '2500000');
    assert.equal(await total(c), '0');
    assert.equal((await call('GET', '/donations', u)).body.total, 0);
    await pool.query('DROP TRIGGER reject_donation_test ON campaign; DROP FUNCTION reject_donation_test()');
    assert.equal((await donate(c, u, { donationId })).status, 201);
  });

  await t.test('public donor list protects anonymous identity; private history pagination retains total on empty pages', async () => {
    const u = await user(); const other = await user(); const c = await campaign(u);
    await donate(c, u, { isAnonymous: true, message: 'Public message' });
    const donors = await call('GET', `/campaigns/${c.id}/donors`);
    assert.equal(donors.status, 200);
    assert.equal(donors.body.items[0].donorName, 'Anonymous');
    assert.equal(donors.body.items[0].message, 'Public message');
    assert.equal(JSON.stringify(donors.body).includes(u.id), false);
    assert.equal(JSON.stringify(donors.body).includes('Private Donor Name'), false);
    assert.equal((await call('GET', '/donations', other)).body.total, 0);
    const history = await call('GET', '/donations?page=2&pageSize=1', u);
    assert.equal(history.body.items.length, 0);
    assert.equal(history.body.total, 1);
    assert.equal((await call('GET', '/donations?pageSize=100', u)).status, 400);
    assert.equal((await call('GET', `/campaigns/${(await campaign(u, 'DRAFT')).id}/donors`)).status, 404);
  });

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

  await t.test('sandbox session requires owner; matching retry returns same link; duplicate signed IPN credits once without wallet debit', async () => {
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
    assert.equal((await donate(c, u, { donationId })).status, 409);
    const query = signedIpn(donationId);
    const responses = await Promise.all([ipn(query), ipn(query)]);
    assert.deepEqual(responses.map((r) => r.body.RspCode).sort(), ['00','02']);
    assert.equal(await wallet(u), '2500000');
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
    assert.equal(await wallet(u), '2500000');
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
    assert.equal(await wallet(u), '2500000');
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
      assert.equal(await wallet(u), '2500000');
    } finally { gateway.baseUrl = oldBase; now = oldNow; await emulator.app.close(); }
  });

  await t.test('an old SANDBOX_GATEWAY record cannot replay as a wallet donation; DB constraints remain enforced', async () => {
    const u = await user(); const c = await campaign(u); const donationId = randomUUID();
    await pool.query(`INSERT INTO donation(id,donor_id,campaign_id,amount,method) VALUES ($1,$2,$3,10000,'SANDBOX_GATEWAY')`, [donationId, u.id, c.id]);
    await pool.query('UPDATE campaign SET amount_raised=10000 WHERE id=$1', [c.id]);
    assert.equal((await donate(c, u, { donationId })).status, 409);
    assert.equal(await wallet(u), '2500000');
    await assert.rejects(pool.query(`INSERT INTO donation(id,donor_id,campaign_id,amount) VALUES ($1,$2,$3,9999)`, [randomUUID(), u.id, c.id]), { code: '23514' });
    await assert.rejects(pool.query('UPDATE wallet SET balance=-1 WHERE user_id=$1', [u.id]), { code: '23514' });
    const { rows } = await pool.query(`SELECT c.id FROM campaign c WHERE c.amount_raised <>
      (SELECT coalesce(sum(d.amount),0) FROM donation d WHERE d.campaign_id=c.id)`);
    assert.equal(rows.length, 0);
  });
});
