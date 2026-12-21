import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DonationService } from '../src/modules/donation/donation.service.js';

const id = '11111111-1111-4111-8111-111111111111';
const campaignId = '22222222-2222-4222-8222-222222222222';
const body = { donationId: id, amount: '10000', isAnonymous: false };
function setup({ balance = '25000', existing = null, accepting = true } = {}) {
  const calls = [], tx = {};
  const donationRepository = {
    lockConfirmation: async () => calls.push('lock'),
    findDonationById: async () => existing,
    findWalletByUserId: async () => ({ balance }),
    insertDonation: async (_donor, input, connection) => { assert.equal(connection, tx); calls.push('insert'); return { ...input, donorId: 'donor', method: 'DEMO_WALLET' }; },
    updateWallet: async (_donor, amount, connection) => { assert.equal(connection, tx); calls.push(['wallet', amount]); },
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
