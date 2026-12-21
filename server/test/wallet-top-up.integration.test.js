import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, createHmac } from 'node:crypto';
import { openDatabase, migrate } from '../src/db.js';
import { createModules } from '../src/container.js';
import { createApp } from '../src/app.js';
import { VnpayAdapter, signData } from '../src/modules/donation/vnpay.adapter.js';

test('Demo wallet top-up through verified gateway notifications', async t => {
  const db = await openDatabase({ memory: true });
  t.after(() => db.close());
  await migrate(db);
  await migrate(db);
  const gateway = new VnpayAdapter({ baseUrl: 'http://127.0.0.1:4242', tmnCode: 'TOPUP', hashSecret: 'top-up-test-secret', returnUrl: 'http://localhost/return' });
  const modules = await createModules({ pool: db, sandboxGateway: gateway });
  const server = createApp(modules).listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = 'http://127.0.0.1:' + server.address().port + '/api';
  async function call(method, path, user, body, expected = 200) {
    const r = await fetch(base + path, { method, headers: {
      ...(user?.cookie ? { Cookie: user.cookie } : {}),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const data = await r.json();
    assert.equal(r.status, expected, method + ' ' + path + ' ' + JSON.stringify(data));
    if (user && r.headers.get('set-cookie')) user.cookie = r.headers.get('set-cookie').split(';')[0];
    return data;
  }
  async function register(name) {
    const user = {};
    user.account = (await call('POST', '/auth/register', user, { name, email: name + '@topup.test', password: 'TopupTest2026', confirmPassword: 'TopupTest2026', terms: true }, 201)).account;
    return user;
  }
  const donor = await register('Donor'), other = await register('Other'), admin = await register('Admin');
  await db.query('DELETE FROM user_role WHERE user_id=$1', [admin.account.id]);
  await db.query("INSERT INTO user_role(user_id,role_id) SELECT $1,id FROM role WHERE name='ADMIN'", [admin.account.id]);
  const topUp = (user, body, expected = 201) => call('POST', '/donations/wallet/top-ups', user, body, expected);
  const balance = async () => (await call('GET', '/donations/wallet', donor)).balance;
  function ipn(id, overrides = {}) {
    const params = { vnp_TmnCode: 'TOPUP', vnp_TxnRef: id.replaceAll('-', ''), vnp_Amount: '10000000', vnp_ResponseCode: '00', vnp_TransactionStatus: '00', vnp_TransactionNo: '123456', ...overrides };
    return '/donations/sandbox/ipn?' + new URLSearchParams({ ...params, vnp_SecureHash: createHmac('sha512', 'top-up-test-secret').update(signData(params)).digest('hex') });
  }
  let successful;
  await t.test('guest and admin-only accounts cannot fund or read a wallet', async () => {
    for (const user of [null, admin]) {
      const status = user ? 403 : 401;
      await topUp(user, { donationId: randomUUID(), amount: '100000' }, status);
      await call('GET', '/donations/wallet/top-ups', user, undefined, status);
    }
  });
  await t.test('invalid amounts and confirmation IDs do not change the balance', async () => {
    for (const amount of ['9999', '10000.5', '-10000', '10000000000', 'NaN', 1.5]) {
      await topUp(donor, { donationId: randomUUID(), amount }, 400);
    }
    await topUp(donor, { donationId: 'invalid', amount: '100000' }, 400);
    assert.equal(await balance(), '2500000');
  });
  await t.test('creating or replaying checkout never credits money', async () => {
    successful = { donationId: randomUUID(), amount: '100000' };
    const session = await topUp(donor, successful);
    assert.equal(session.purpose, 'WALLET_TOP_UP');
    assert.equal(session.campaignId, null);
    assert.equal(session.status, 'PENDING');
    assert.ok(session.checkoutUrl.startsWith('http://127.0.0.1:4242/vnpay/'));
    await topUp(donor, successful, 200);
    await topUp(donor, { ...successful, amount: '200000' }, 409);
    await topUp(other, successful, 409);
    await call('GET', '/donations/sandbox/' + session.id, other, undefined, 404);
    assert.equal((await call('GET', '/donations/wallet/top-ups', other)).items.length, 0);
    assert.equal(await balance(), '2500000');
  });
  await t.test('a browser return, invalid notification or amount mismatch cannot credit funds', async () => {
    await call('GET', '/donations/sandbox/' + successful.donationId + '?vnp_ResponseCode=00', donor);
    assert.equal((await call('GET', '/donations/sandbox/ipn?vnp_ResponseCode=00')).RspCode, '97');
    assert.equal((await call('GET', ipn(successful.donationId, { vnp_Amount: '20000000' }))).RspCode, '04');
    assert.equal(await balance(), '2500000');
  });
  await t.test('concurrent success callbacks credit exactly once without creating donations', async () => {
    const path = ipn(successful.donationId);
    const results = await Promise.all([call('GET', path), call('GET', path)]);
    assert.deepEqual(results.map(r => r.RspCode).sort(), ['00', '02']);
    assert.equal(await balance(), '2600000');
    assert.equal((await call('GET', '/donations/sandbox/' + successful.donationId, donor)).status, 'SUCCESS');
    await topUp(donor, successful, 200);
    assert.equal((await call('GET', path)).RspCode, '02');
    assert.equal(await balance(), '2600000');
    assert.equal(Number((await db.query('SELECT count(*) AS n FROM donation')).rows[0].n), 0);
  });
  await t.test('declined payments remain failed and never credit the wallet', async () => {
    const donationId = randomUUID();
    await topUp(donor, { donationId, amount: '100000' });
    assert.equal((await call('GET', ipn(donationId, { vnp_ResponseCode: '24', vnp_TransactionStatus: '02', vnp_TransactionNo: '0' }))).RspCode, '00');
    assert.equal((await call('GET', '/donations/sandbox/' + donationId, donor)).status, 'FAILED');
    assert.equal((await call('GET', ipn(donationId, { vnp_TransactionNo: '123457' }))).RspCode, '02');
    assert.equal(await balance(), '2600000');
  });
  await t.test('database failure rolls back the credit and allows a valid callback retry', async () => {
    const donationId = randomUUID();
    await topUp(donor, { donationId, amount: '100000' });
    // A provider transaction number cannot settle two different sessions.
    assert.equal((await call('GET', ipn(donationId))).RspCode, '99');
    assert.equal(await balance(), '2600000');
    assert.equal((await call('GET', '/donations/sandbox/' + donationId, donor)).status, 'PENDING');
    assert.equal((await call('GET', ipn(donationId, { vnp_TransactionNo: '123458' }))).RspCode, '00');
    assert.equal(await balance(), '2700000');
  });
  await t.test('history is private, paginated, and survives fresh reads', async () => {
    const history = await call('GET', '/donations/wallet/top-ups', donor);
    assert.equal(history.items.length, 3);
    assert.equal(history.items.filter(item => item.status === 'SUCCESS').length, 2);
    assert.equal((await call('GET', '/donations/wallet/top-ups?pageSize=1&page=2', donor)).items.length, 1);
    await call('GET', '/donations/wallet/top-ups?page=-1', donor, undefined, 400);
    await call('GET', '/donations/wallet/top-ups?pageSize=100', donor, undefined, 400);
    await db.query("UPDATE sandbox_payment_session SET expires_at=now()-interval '1 minute' WHERE id=$1", [successful.donationId]);
    assert.equal((await call('GET', '/donations/sandbox/' + successful.donationId, donor)).checkoutUrl, null);
  });
});
