import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DonationService } from '../src/modules/donation/donation.service.js';

const id = '11111111-1111-4111-8111-111111111111';
const campaignId = '22222222-2222-4222-8222-222222222222';
const unknownId = '33333333-3333-4333-8333-333333333333';
test('own donation, history and donor list return data only to those who may see it', async () => {
  const campaign = { isPublic: () => true }, page = { page: 1, pageSize: 20 }, record = { id, donorId: 'donor' };
  const donationRepository = {
    findDonationById: async (value) => value === id ? record : undefined,
    listByDonor: async (...args) => args,
    listCampaignDonors: async (...args) => args,
  };
  const service = new DonationService({ donationRepository, campaignRepository: {
    findById: async (value) => value === campaignId ? campaign : value === id ? { isPublic: () => false } : null } });
  assert.equal(await service.getDonation('donor', id), record);
  await assert.rejects(service.getDonation('other', id), { status: 404 });
  await assert.rejects(service.getDonation('donor', campaignId), { status: 404 });
  await assert.rejects(service.getDonation('donor', 'not-a-uuid'), { status: 404 });
  assert.deepEqual(await service.listHistory('donor', page), ['donor', page]);
  assert.deepEqual(await service.listDonors(campaignId, page), [campaignId, page]);
  for (const hidden of [id, unknownId, 'not-a-uuid']) await assert.rejects(service.listDonors(hidden, page), { status: 404 });
});
