import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SandboxService } from '../src/modules/donation/sandbox.service.js';

// Unit tests of the simulated VNPay payment (F09). The repositories and the gateway are fakes; the rules are the real ones.
const ID = '11111111-1111-4111-8111-111111111111';
const CAMPAIGN = '22222222-2222-4222-8222-222222222222';
const NOW = new Date('2026-12-23T03:00:00Z');
const LATER = new Date('2026-12-23T03:15:00Z');
const donationBody = { donationId: ID, amount: '10000', message: 'Good luck', isAnonymous: true };
const topUpBody = { donationId: ID, amount: '10000' };
const url = (id) => 'https://web.test/simulate?ref=' + id;
const stored = (changes = {}) => ({
  id: ID, donorId: 'donor', campaignId: CAMPAIGN, purpose: 'DONATION', amount: 10000n, message: 'Good luck', isAnonymous: true,
  status: 'PENDING', checkoutUrl: url(ID), expiresAt: LATER, createdAt: NOW, ...changes,
});
const topUp = (changes = {}) => stored({ purpose: 'WALLET_TOP_UP', campaignId: null, message: null, isAnonymous: false, ...changes });

function setup({ session = null, wallet = { balance: '5000' }, donation = null, campaign = {}, hosted = true, verified, configured = true } = {}) {
  const calls = [], state = { session };
  const target = campaign && { canReceiveDonation: () => campaign.open !== false };
  const service = new SandboxService({
    clock: () => NOW,
    transactionManager: { run: (work) => work({}) },
    gateway: {
      hosted, configured, available: async () => configured, hostedCheckoutUrl: url,
      createCheckout: () => ({ checkoutUrl: url(ID), expiresAt: LATER }),
      signHostedOutcome: (s, outcome) => ({ id: s.id, amount: s.amount * 100n, success: outcome === 'success' }),
      verifyIpn: (query) => (verified === undefined ? query : verified),
    },
    sandboxRepository: {
      findById: async () => state.session,
      insert: async (donorId, input, checkout) => (state.session = stored({ donorId, ...input, ...checkout })),
      insertTopUp: async (donorId, input, checkout) => (state.session = topUp({ donorId, ...input, ...checkout })),
      listTopUps: async () => [topUp()],
      confirm: async (_id, result) => {
        calls.push(['confirm', result.success, result.failureReason]);
        state.session = { ...state.session, status: result.success ? 'SUCCESS' : 'FAILED', failureReason: result.failureReason };
      },
    },
    donationRepository: {
      lockConfirmation: async () => {},
      findDonationById: async () => donation,
      findWalletByUserId: async () => wallet,
      updateWallet: async (_donor, balance) => calls.push(['wallet', balance]),
      insertDonation: async (_donor, input, _tx, method) => calls.push(['donation', input.amount, method]),
    },
    campaignRepository: {
      findForUpdate: async () => target,
      addDonationAmount: async (_id, amount) => calls.push(['campaign', amount]),
    },
  });
  return { service, calls };
}
const status = (code) => (error) => error.status === code;

test('settings name the kind of simulator and whether it can be used', async () => {
  assert.deepEqual(await setup().service.settings(), { provider: 'VNPAY', mode: 'hosted-simulator', configured: true, available: true });
  assert.equal((await setup({ hosted: false }).service.settings()).mode, 'local-simulator');
});

test('a VNPay donation opens one session; the same ID is replayed and other data is refused', async () => {
  const { service, calls } = setup();
  const first = await service.create('donor', CAMPAIGN, donationBody);
  assert.deepEqual([first.replayed, first.session.status, first.session.amount, first.session.checkoutUrl], [false, 'PENDING', '10000', url(ID)]);
  assert.equal((await service.create('donor', CAMPAIGN, donationBody)).replayed, true);
  for (const change of [{ amount: '20000' }, { message: 'Other' }, { isAnonymous: false }])
    await assert.rejects(service.create('donor', CAMPAIGN, { ...donationBody, ...change }), { code: 'IDEMPOTENCY_CONFLICT' });
  await assert.rejects(service.create('someone else', CAMPAIGN, donationBody), { code: 'IDEMPOTENCY_CONFLICT' });
  assert.deepEqual(calls, []); // Nothing is credited before the payment is confirmed.
});

test('a VNPay donation needs an open campaign and an unused ID', async () => {
  await assert.rejects(setup({ campaign: null }).service.create('donor', CAMPAIGN, donationBody), status(404));
  await assert.rejects(setup({ campaign: { open: false } }).service.create('donor', CAMPAIGN, donationBody), { code: 'CAMPAIGN_NOT_ACCEPTING_DONATIONS' });
  await assert.rejects(setup({ donation: { id: ID } }).service.create('donor', CAMPAIGN, donationBody), { code: 'IDEMPOTENCY_CONFLICT' });
  await assert.rejects(setup().service.create('donor', CAMPAIGN, { ...donationBody, amount: '9999' }), status(400));
});

test('a top-up opens one session; other data, a used ID and a missing wallet are refused', async () => {
  const { service } = setup();
  assert.equal((await service.createTopUp('donor', topUpBody)).session.purpose, 'WALLET_TOP_UP');
  assert.equal((await service.createTopUp('donor', topUpBody)).replayed, true);
  await assert.rejects(service.createTopUp('donor', { ...topUpBody, amount: '20000' }), { code: 'IDEMPOTENCY_CONFLICT' });
  await assert.rejects(setup({ session: stored() }).service.createTopUp('donor', topUpBody), { code: 'IDEMPOTENCY_CONFLICT' });
  await assert.rejects(setup({ donation: { id: ID } }).service.createTopUp('donor', topUpBody), { code: 'IDEMPOTENCY_CONFLICT' });
  await assert.rejects(setup({ wallet: null }).service.createTopUp('donor', topUpBody), status(404));
});

test('a paid donation is recorded once and does not touch the wallet', async () => {
  const { service, calls } = setup({ session: stored() });
  assert.equal((await service.simulate('donor', ID, { outcome: 'success' })).status, 'SUCCESS');
  assert.equal((await service.simulate('donor', ID, { outcome: 'success' })).status, 'SUCCESS');
  assert.deepEqual(calls, [['donation', 10000n, 'SANDBOX_GATEWAY'], ['campaign', 10000n], ['confirm', true, null]]);
});

test('a paid top-up credits the wallet; a declined or cancelled one does not', async () => {
  const paid = setup({ session: topUp() });
  await paid.service.simulate('donor', ID, { outcome: 'success' });
  assert.deepEqual(paid.calls, [['wallet', 15000n], ['confirm', true, null]]);
  for (const outcome of ['declined', 'cancelled'])
    for (const session of [topUp(), stored()]) {
      const { service, calls } = setup({ session });
      assert.equal((await service.simulate('donor', ID, { outcome })).status, 'FAILED');
      assert.deepEqual(calls, [['confirm', false, 'PAYMENT_NOT_SUCCESSFUL']]);
    }
});

test('a donation to a campaign that closed during the payment is not recorded (BR-10)', async () => {
  const { service, calls } = setup({ session: stored(), campaign: { open: false } });
  const result = await service.simulate('donor', ID, { outcome: 'success' });
  assert.deepEqual([result.status, result.failureReason], ['FAILED', 'CAMPAIGN_NOT_ACCEPTING_DONATIONS']);
  assert.deepEqual(calls, [['confirm', false, 'CAMPAIGN_NOT_ACCEPTING_DONATIONS']]);
});

test('only the owner can pay an open session with a valid outcome', async () => {
  const pay = { outcome: 'success' };
  await assert.rejects(setup({ session: stored() }).service.simulate('other', ID, pay), status(404));
  await assert.rejects(setup().service.simulate('donor', ID, pay), status(404));
  await assert.rejects(setup().service.simulate('donor', 'x', pay), status(404));
  await assert.rejects(setup({ session: stored() }).service.simulate('donor', ID, { outcome: 'free' }), status(400));
  await assert.rejects(setup({ session: stored(), hosted: false }).service.simulate('donor', ID, pay), status(503));
  const expired = setup({ session: stored({ expiresAt: NOW }) });
  await assert.rejects(expired.service.simulate('donor', ID, pay), { code: 'PAYMENT_EXPIRED' });
  assert.equal((await expired.service.getMine('donor', ID)).checkoutUrl, null);
  assert.deepEqual(expired.calls, []);
});

test('a payment session is private; the top-up history is paged', async () => {
  const { service } = setup({ session: stored() });
  assert.equal((await service.getMine('donor', ID)).id, ID);
  await assert.rejects(service.getMine('other', ID), status(404));
  await assert.rejects(service.getMine('donor', 'x'), status(404));
  const list = await service.listTopUps('donor', { page: '1', pageSize: '5' });
  assert.deepEqual([list.items.length, list.page, list.pageSize], [1, 1, 5]);
});

test('a gateway notification is refused when the source, signature, order or amount is wrong', async () => {
  const ok = { id: ID, amount: 1000000n, success: true };
  const local = (options) => setup({ hosted: false, session: stored(), ...options });
  const code = async (options, query = ok) => (await local(options).service.confirmIpn(query)).RspCode;
  assert.equal((await setup({ session: stored() }).service.confirmIpn(ok)).RspCode, '97');
  assert.equal(await code({ verified: null }), '97');
  assert.equal(await code({ session: null }), '01');
  assert.equal(await code({}, { ...ok, amount: 1000001n }), '04');
  assert.equal(await code({ session: stored({ status: 'SUCCESS' }) }), '02');
  assert.equal(await code({}), '00');
});

test('a failed transaction asks the gateway to send the notification again', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { service } = setup({ hosted: false, session: topUp(), wallet: null });
  assert.equal((await service.confirmIpn({ id: ID, amount: 1000000n, success: true })).RspCode, '99');
  const hosted = setup({ session: topUp(), wallet: null });
  await assert.rejects(hosted.service.simulate('donor', ID, { outcome: 'success' }), status(503));
});
