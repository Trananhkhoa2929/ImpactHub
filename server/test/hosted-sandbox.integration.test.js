import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { openDatabase, migrate } from '../src/db.js';
import { createModules } from '../src/container.js';
import { createApp } from '../src/app.js';
import { VnpayAdapter } from '../src/modules/donation/vnpay.adapter.js';
import { sandboxConfig } from '../src/modules/donation/sandbox.config.js';

const config = { VERCEL: '1', PAY_SANDBOX_HOSTED: 'true', CLIENT_ORIGIN: 'https://demo.example.test',
  PAY_SANDBOX_VNPAY_HASH_SECRET: 'ab'.repeat(32) };

test('hosted mode is explicit, requires a private key, and never accepts an external gateway', async () => {
  assert.equal(new VnpayAdapter(sandboxConfig({ VERCEL: '1' })).configured, false);
  assert.equal(new VnpayAdapter(sandboxConfig({ ...config, PAY_SANDBOX_VNPAY_HASH_SECRET: '' })).configured, false);
  assert.equal(new VnpayAdapter(sandboxConfig({ ...config, CLIENT_ORIGIN: 'http://demo.example.test' })).configured, false);
  const gateway = new VnpayAdapter(sandboxConfig({ ...config, PAY_SANDBOX_URL: 'https://sandbox.vnpayment.vn' }));
  assert.equal(gateway.configured, true);
  assert.equal(await gateway.available(), true);
  assert.equal(new URL(gateway.createCheckout({ id: randomUUID(), amount: 10000n }, new Date()).checkoutUrl).origin, config.CLIENT_ORIGIN);
});

test('hosted simulator confirms only the owner’s demo payment, exactly once', async t => {
  const db = await openDatabase({ memory: true });
  t.after(() => db.close());
  await migrate(db);
  let now = new Date('2026-12-22T05:00:00Z');
  const gateway = new VnpayAdapter(sandboxConfig(config));
  const modules = await createModules({ pool: db, sandboxGateway: gateway, clock: () => now });
  const server = createApp(modules).listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = 'http://127.0.0.1:' + server.address().port + '/api';
  async function call(method, path, user, body, expected = 200) {
    const response = await fetch(base + path, {
      method, headers: {
        ...(user?.cookie ? { Cookie: user.cookie } : {}),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      }, ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const result = await response.json();
    assert.equal(response.status, expected, method + ' ' + path + ' ' + JSON.stringify(result));
    if (user && response.headers.get('set-cookie')) user.cookie = response.headers.get('set-cookie').split(';')[0];
    return result;
  }
  async function register(name) {
    const user = {};
    user.account = (await call('POST', '/auth/register', user, { name, email: name + '@hosted.test', password: 'HostedTest2026',
      confirmPassword: 'HostedTest2026', terms: true }, 201)).account;
    return user;
  }
  const donor = await register('HostedDonor'), other = await register('HostedOther');
  const { rows: [campaign] } = await db.query(
    "INSERT INTO campaign(organizer_id,title,summary,story,cover_image_url,cover_public_id,goal_amount,deadline,status) VALUES ($1,'Hosted checkout','Summary','Story','https://example.test/cover.jpg','test/cover',1000000,'2027-12-31','ACTIVE') RETURNING id",
    [other.account.id]);
  const total = async () => (await db.query('SELECT amount_raised::text AS total FROM campaign WHERE id=$1', [campaign.id])).rows[0].total;
  const create = async (amount = '100000') => call('POST', '/campaigns/' + campaign.id + '/sandbox-payments', donor, { donationId: randomUUID(), amount }, 201);
  const settle = (session, outcome, user = donor, expected = 200, extra = {}) => call('POST', '/donations/sandbox/' + session.id + '/simulate',
    user, { outcome, ...extra }, expected);
  const settings = await call('GET', '/donations/sandbox/settings');
  assert.deepEqual(settings, { provider: 'VNPAY', mode: 'hosted-simulator', configured: true, available: true });
  await t.test('checkout is hosted and contributes only after confirmation', async () => {
    const session = await create();
    assert.equal(session.status, 'PENDING');
    assert.equal(await total(), '0');
    await call('GET', '/donations/wallet', donor, undefined, 404);
    await call('POST', '/donations/wallet/top-ups', donor, { donationId: randomUUID(), amount: '100000' }, 404);
    await call('POST', '/campaigns/' + campaign.id + '/donations', donor, { donationId: randomUUID(), amount: '100000' }, 404);
    assert.equal(session.checkoutUrl, config.CLIENT_ORIGIN + '/payments/vnpay/simulate?ref=' + session.id);
    await settle(session, 'success', null, 401);
    await settle(session, 'success', other, 404);
    await settle(session, 'bogus', donor, 400);
    const signed = gateway.signHostedOutcome({ id: session.id, amount: 100000n }, 'success');
    const direct = await call('GET', '/donations/sandbox/ipn?' + new URLSearchParams(signed));
    assert.equal(direct.RspCode, '97');
    const results = await Promise.all([settle(session, 'success', donor, 200, { amount: '9999999999' }), settle(session, 'success')]);
    assert.ok(results.every(result => result.status === 'SUCCESS'));
    assert.equal((await settle(session, 'cancelled')).status, 'SUCCESS');
    assert.equal(await total(), '100000');
  });
  await t.test('decline and cancel never fund the campaign', async () => {
    for (const outcome of ['declined', 'cancelled']) {
      const session = await create();
      assert.equal((await settle(session, outcome)).status, 'FAILED');
      assert.equal((await settle(session, 'success')).status, 'FAILED');
      assert.equal(await total(), '100000');
    }
  });
  await t.test('expired checkout cannot be settled', async () => {
    const session = await create();
    now = new Date(now.getTime() + 16 * 60 * 1000);
    await settle(session, 'success', donor, 409);
    assert.equal((await call('GET', '/donations/sandbox/' + session.id, donor)).checkoutUrl, null);
  });
  await t.test('campaign simulation records one donation and increments its total', async () => {
    const { rows: [campaign] } = await db.query(
      "INSERT INTO campaign(organizer_id,title,summary,story,cover_image_url,cover_public_id,goal_amount,deadline,status) VALUES ($1,'Hosted test','Summary','Story','https://example.test/cover.jpg','test/cover',1000000,'2027-12-31','ACTIVE') RETURNING id",
      [other.account.id]);
    const session = await call('POST', '/campaigns/' + campaign.id + '/sandbox-payments', donor, { donationId: randomUUID(), amount: '50000' }, 201);
    assert.equal(session.purpose, 'DONATION');
    assert.equal((await settle(session, 'success')).status, 'SUCCESS');
    assert.equal((await settle(session, 'success')).status, 'SUCCESS');
    const { rows: [row] } = await db.query('SELECT amount_raised::text AS total FROM campaign WHERE id=$1', [campaign.id]);
    assert.equal(row.total, '50000');
    const { rows: [count] } = await db.query('SELECT count(*)::text AS n FROM donation WHERE id=$1 AND method=$2', [session.id, 'SANDBOX_GATEWAY']);
    assert.equal(count.n, '1');
  });
});
