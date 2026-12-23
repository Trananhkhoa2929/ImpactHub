import { randomUUID } from 'node:crypto';
import { test, expect, type Page } from '@playwright/test';
import { bootstrapAdmin } from './support/accounts';

// VNPay (F09) is the second way to donate. The demo wallet stays the standard one: donation-insufficient.spec.ts and donation-pa4.spec.ts.
const vnpay = (page: Page) => page.getByRole('button', { name: 'VNPay simulator', exact: true });
const next = (page: Page) => page.getByRole('button', { name: 'Continue', exact: true });
const pay = (page: Page) => page.getByRole('button', { name: 'Pay with VNPay' });

test('a cancelled VNPay donation changes nothing; a paid one is added to the campaign and leaves the wallet unchanged', async ({ page, request }) => {
  test.setTimeout(120_000);
  const suffix = randomUUID(), password = 'BrowserTest2026';
  const person = (role: string) => ({ name: 'E2E ' + role, email: `${role}-${suffix}@impacthub.test`, password, confirmPassword: password, terms: true });
  const donor = person('donor');
  expect((await request.post('/api/auth/register', { data: person('organizer') })).status()).toBe(201);
  const end = new Date();
  end.setUTCDate(end.getUTCDate() + 30);
  const created = await request.post('/api/web/campaigns', { data: {
    title: `VNPay donation ${suffix}`, summary: 'Test campaign', story: 'A campaign for an isolated browser test.',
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
  const state = async () => {
    const data = await (await page.request.get('/api/web/bootstrap')).json();
    return { balance: data.balance, donations: data.donations.length, raised: data.campaigns.find((c: { id: string }) => c.id === campaign.id).raised };
  };
  const before = await state();
  expect(before.balance).toBe(2500000);
  for (const [outcome, title] of [['24', 'Payment cancelled'], ['00', 'Thank you for giving!']]) {
    await page.goto(`/campaigns/${campaign.id}`);
    await page.getByRole('button', { name: 'Donate now', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Demo wallet', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await vnpay(page).click();
    // The payment does not use the wallet, so it may be higher than the balance.
    await page.getByLabel(/^Other amount \(VND\)/).fill('2500001');
    await next(page).click();
    await pay(page).click();
    await expect(page).toHaveURL(/34103\/vnpay\//);
    await page.locator(`form:has(input[name="status"][value="${outcome}"]) button`).click();
    await expect(page.getByRole('status')).toContainText(title);
    expect(await state()).toEqual(outcome === '24' ? before
      : { balance: before.balance, donations: before.donations + 1, raised: before.raised + 2500001 });
  }
});

test('a lost VNPay answer asks the donor to retry with the same donation ID', async ({ page }) => {
  const campaign = {
    id: '11111111-1111-4111-8111-111111111111', ownerId: 'u2', organizer: 'Olivia Bennett', title: 'School books', category: 'Education',
    summary: 'Summary', story: 'Story', goal: 10000000, raised: 2000000, donors: 1, days: 10, endDate: '2099-01-01', status: 'Approved', reviewReason: '',
  };
  await page.route('**/api/web/bootstrap', route => route.fulfill({ json: {
    account: { id: 'u1', loggedIn: true, name: 'Donor One', email: 'u1@impacthub.test', role: 'Donor', roles: ['DONOR'], bio: '' },
    campaigns: [campaign], posts: [], donations: [], members: [], balance: 1000000,
  } }));
  await page.route('**/donors*', route => route.fulfill({ json: { items: [], page: 1, pageSize: 50, total: 0 } }));
  const ids: string[] = [];
  await page.route('**/api/campaigns/*/sandbox-payments', async route => {
    ids.push(route.request().postDataJSON().donationId);
    if (ids.length === 1) return route.abort();
    return route.fulfill({ status: 201, json: { id: ids[0], checkoutUrl: '/donations' } });
  });
  await page.goto('/campaigns/' + campaign.id);
  await page.getByRole('button', { name: 'Donate now' }).click();
  await vnpay(page).click();
  await page.getByLabel(/^Other amount/).fill('100000');
  await next(page).click();
  await pay(page).click();
  await expect(page.getByText('Checkout not confirmed. Retry with the same amount.')).toBeVisible();
  await pay(page).click();
  await expect(page).toHaveURL(/\/donations$/);
  expect(ids).toHaveLength(2);
  expect(ids[0]).toBe(ids[1]);
});
