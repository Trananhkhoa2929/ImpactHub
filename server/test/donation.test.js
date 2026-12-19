import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDonation, assertMatchingDonation, parsePage } from '../src/modules/donation/donation.model.js';

const id = '11111111-1111-4111-8111-111111111111';
const campaignId = '22222222-2222-4222-8222-222222222222';
const body = { donationId: id, amount: '10000', message: 'Thank you', isAnonymous: false };

test('BR-12: money is whole VND >= 10000; no coercion, rounding or unsafe numeric inputs', () => {
  for (const amount of [0, 9999, -10000, 10000.5, true, null, {}, '1e4', '10000.0', ' 10000',
    '9223372036854775808', Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => parseDonation({ ...body, amount }, campaignId), { status: 400 });
  }
  assert.equal(parseDonation(body, campaignId).amount, 10000n);
  assert.equal(parseDonation({ ...body, amount: 10000 }, campaignId).amount, 10000n);
  assert.equal(parseDonation({ ...body, amount: '9007199254740993' }, campaignId).amount, 9007199254740993n);
});

test('BR-13: validate UUIDs, boolean anonymity, and <= 200 Unicode characters', () => {
  assert.throws(() => parseDonation({ ...body, donationId: 'bad' }, campaignId), { status: 400 });
  assert.throws(() => parseDonation(body, 'bad'), { status: 400 });
  assert.throws(() => parseDonation(null, campaignId), { status: 400 });
  assert.throws(() => parseDonation({ ...body, isAnonymous: 'false' }, campaignId), { status: 400 });
  assert.throws(() => parseDonation({ ...body, message: 123 }, campaignId), { status: 400 });
  assert.throws(() => parseDonation({ ...body, message: 'x'.repeat(201) }, campaignId), { status: 400 });
  assert.equal(parseDonation({ ...body, message: String.fromCodePoint(0x1f600).repeat(200) }, campaignId).message.length, 400);
});

test('retry matches owner, campaign, amount, message, anonymity and method', () => {
  const input = parseDonation(body, campaignId);
  const existing = { ...input, donorId: 'donor', amount: '10000', method: 'DEMO_WALLET' };
  assertMatchingDonation(existing, 'donor', input);
  for (const changes of [{ donorId: 'other' }, { campaignId: id }, { amount: '20000' },
    { message: 'different' }, { isAnonymous: true }, { method: 'SANDBOX_GATEWAY' }]) {
    assert.throws(() => assertMatchingDonation({ ...existing, ...changes }, 'donor', input), { status: 409 });
  }
});

test('pagination is bounded and rejects fractional/invalid page sizes', () => {
  assert.deepEqual(parsePage({}), { page: 1, pageSize: 12 });
  for (const query of [{ page: '-1' }, { page: '1.2' }, { pageSize: '100' }, { pageSize: '0' }]) {
    assert.throws(() => parsePage(query), { status: 400 });
  }
});
