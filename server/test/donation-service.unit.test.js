import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DonationService } from '../src/modules/donation/donation.service.js';

const id = '11111111-1111-4111-8111-111111111111';
const campaignId = '22222222-2222-4222-8222-222222222222';
const unknownId = '33333333-3333-4333-8333-333333333333';
const body = { donationId: id, amount: '10000', isAnonymous: false };
function setup({ balance = '25000', existing = null, accepting = true, walletFailure = null } = {}) {
  const calls = [], tx = {};
  const donationRepository = {
    lockConfirmation: async () => calls.push('lock'),
    findDonationById: async () => existing,
    findWalletByUserId: async () => ({ balance }),
    insertDonation: async (_donor, input, connection) => { assert.equal(connection, tx); calls.push('insert'); return { ...input, donorId: 'donor', method: 'DEMO_WALLET' }; },
    updateWallet: async (_donor, amount, connection) => { assert.equal(connection, tx); if (walletFailure) throw walletFailure; calls.push(['wallet', amount]); },
  };
  const campaignRepository = {
    findForUpdate: async () => ({ id: campaignId, canReceiveDonation: () => accepting }),
    addDonationAmount: async (_id, amount, connection) => { assert.equal(connection, tx); calls.push(['campaign', amount]); },
  };
  return { calls, service: new DonationService({ donationRepository, campaignRepository,
    sandboxRepository: { findById: async () => null }, transactionManager: { run: async fn => fn(tx) },
  }) };
}
test('wallet donation writes history, debit and campaign amount through one transaction', async () => {
  const { service, calls } = setup();
  assert.equal((await service.makeDonation('donor', campaignId, body)).replayed, false);
  assert.deepEqual(calls, ['lock', 'insert', ['wallet', 15000n], ['campaign', 10000n]]);
});
test('insufficient balance or ineligible campaign causes no writes', async () => {
  for (const [options, code] of [[{ balance: '9999' }, 'INSUFFICIENT_BALANCE'], [{ accepting: false }, 'CAMPAIGN_NOT_ACCEPTING_DONATIONS']]) {
    const { service, calls } = setup(options);
    await assert.rejects(service.makeDonation('donor', campaignId, body), { code });
    assert.deepEqual(calls, ['lock']);
  }
});
test('matching confirmation replays without new writes; changed amount conflicts', async () => {
  const existing = { id, campaignId, amount: '10000', donorId: 'donor', message: null, isAnonymous: false, method: 'DEMO_WALLET' };
  const { service, calls } = setup({ existing, balance: '0', accepting: false });
  assert.equal((await service.makeDonation('donor', campaignId, body)).replayed, true);
  await assert.rejects(service.makeDonation('donor', campaignId, { ...body, amount: '20000' }), { code: 'IDEMPOTENCY_CONFLICT' });
  assert.deepEqual(calls, ['lock', 'lock']);
});
test('a donation equal to the wallet balance succeeds and empties the wallet (TC-F05-04)', async () => {
  const { service, calls } = setup({ balance: '10000' });
  assert.equal((await service.makeDonation('donor', campaignId, body)).replayed, false);
  assert.deepEqual(calls, ['lock', 'insert', ['wallet', 0n], ['campaign', 10000n]]);
});
test('an unexpected failure is reported with the donation message of PA3 Table 6.2.5 (TC-F05-11)', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { service } = setup({ walletFailure: new Error('database is down') });
  await assert.rejects(service.makeDonation('donor', campaignId, body), { status: 500, code: 'DONATION_FAILED',
    message: 'Something went wrong while recording your donation. Nothing was deducted from your demo wallet and no donation was recorded. Please try again.' });
});
test('wallet, own donation, history and donor list return data only to those who may see it', async () => {
  const campaign = { isPublic: () => true }, page = { page: 1, pageSize: 20 }, record = { id, donorId: 'donor' };
  const donationRepository = {
    findWalletByUserId: async (user) => user === 'donor' ? { balance: '10000' } : undefined,
    findDonationById: async (value) => value === id ? record : undefined,
    listByDonor: async (...args) => args,
    listCampaignDonors: async (...args) => args,
  };
  const service = new DonationService({ donationRepository, campaignRepository: {
    findById: async (value) => value === campaignId ? campaign : value === id ? { isPublic: () => false } : null } });
  assert.deepEqual(await service.getWallet('donor'), { balance: '10000', currency: 'VND' });
  await assert.rejects(service.getWallet('nobody'), { status: 404 });
  assert.equal(await service.getDonation('donor', id), record);
  await assert.rejects(service.getDonation('other', id), { status: 404 });
  await assert.rejects(service.getDonation('donor', campaignId), { status: 404 });
  await assert.rejects(service.getDonation('donor', 'not-a-uuid'), { status: 404 });
  assert.deepEqual(await service.listHistory('donor', page), ['donor', page]);
  assert.deepEqual(await service.listDonors(campaignId, page), [campaignId, page]);
  for (const hidden of [id, unknownId, 'not-a-uuid']) await assert.rejects(service.listDonors(hidden, page), { status: 404 });
});
