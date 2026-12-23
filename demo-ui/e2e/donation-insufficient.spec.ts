import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';
import { bootstrapAdmin } from './support/accounts';

test('insufficient wallet balance blocks donation and preserves wallet, history and campaign progress', async ({ page, request }) => {
  test.setTimeout(120_000);
  const suffix = randomUUID();
  const password = 'BrowserTest2026';
  const organizer = { name: 'E2E Organizer', email: `organizer-${suffix}@impacthub.test`, password, confirmPassword: password, terms: true };
  const donor = { name: 'E2E Donor', email: `donor-${suffix}@impacthub.test`, password, confirmPassword: password, terms: true };
  expect((await request.post('/api/auth/register', { data: organizer })).status()).toBe(201);
  const end = new Date();
  end.setUTCDate(end.getUTCDate() + 30);
  const created = await request.post('/api/web/campaigns', { data: {
    title: `Insufficient balance ${suffix}`, summary: 'Test campaign', story: 'A campaign for an isolated browser test.',
    goal: 10000000, endDate: end.toISOString().slice(0, 10), category: 'Education', status: 'Pending',
    image: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
  } });
  expect(created.status()).toBe(201);
  const campaign = await created.json();
  expect((await request.post('/api/auth/login', { data: { email: bootstrapAdmin.email, password: bootstrapAdmin.password } })).ok()).toBeTruthy();
  expect((await request.post(`/api/web/campaigns/${campaign.id}/review`, { data: { decision: 'Approved' } })).ok()).toBeTruthy();
  expect((await request.post('/api/auth/register', { data: donor })).status()).toBe(201);
  await page.goto('/login');
  await page.getByLabel('Email address', { exact: true }).fill(donor.email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(/\/campaigns$/);
  const before = await (await page.request.get('/api/web/bootstrap')).json();
  await page.goto(`/campaigns/${campaign.id}`);
  await page.getByRole('button', { name: 'Donate now', exact: true }).click();
  await page.getByRole('button', { name: 'Demo wallet', exact: true }).click();
  await page.getByLabel(/^Other amount \(VND\)/).fill('2500001');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  // PA4 TC-F05-05, step 2.
  await expect(page.getByRole('alert').filter({ hasText: 'demo wallet balance' })).toHaveText('Insufficient demo wallet balance. Your balance (2.500.000 đ) is lower than the donation amount (2.500.001 đ). Go back and enter a smaller amount.');
  await expect(page.getByText('Remaining balance', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Continue', exact: true })).toBeDisabled();
  await page.goto('/donations');
  await page.reload();
  await expect(page.getByText('Available balance:', { exact: false })).toContainText('2.500.000');
  await expect(page.getByRole('row').filter({ hasText: campaign.title })).toHaveCount(0);
  const after = await (await page.request.get('/api/web/bootstrap')).json();
  expect(after.balance).toBe(before.balance);
  expect(after.donations).toEqual(before.donations);
  expect(after.campaigns.find((c: { id: string }) => c.id === campaign.id).raised)
    .toBe(before.campaigns.find((c: { id: string }) => c.id === campaign.id).raised);
});
