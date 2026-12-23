import { test, expect, type Page } from '@playwright/test';

// PA4 F05 cases about messages and displayed information. Only the API answers are stubbed; the pages are the real ones.
const campaign = {
  id: '11111111-1111-4111-8111-111111111111', ownerId: 'u2', organizer: 'Olivia Bennett', title: 'School books', category: 'Education',
  summary: 'Summary', story: 'Story', goal: 10000000, raised: 2000000, donors: 1, days: 10, endDate: '2099-01-01', status: 'Approved', reviewReason: '',
};
const donation = { id: 'd1', campaign: campaign.id, campaignTitle: campaign.title, amount: 100000, date: '2026-12-20T03:04:00.000Z', message: '', anonymous: false, method: 'SANDBOX_GATEWAY' };
const detail = '/campaigns/' + campaign.id;

async function setup(page: Page, { goal = campaign.goal, donations = [donation] } = {}) {
  await page.route('**/api/web/bootstrap', route => route.fulfill({ json: {
    account: { id: 'u1', loggedIn: true, name: 'Donor One', email: 'u1@impacthub.test', role: 'Donor', roles: ['DONOR'], bio: '' },
    campaigns: [{ ...campaign, goal }], posts: [], donations, members: [],
  } }));
  await page.route('**/api/donations/sandbox/settings', route => route.fulfill({ json: { available: true } }));
  await page.route('**/donors*', route => route.fulfill({ json: { items: [], page: 1, pageSize: 50, total: 0 } }));
}
async function openForm(page: Page) {
  await page.goto(detail);
  await page.getByRole('button', { name: 'Donate now' }).click();
  return page.getByLabel(/^Other amount/);
}
const next = (page: Page) => page.getByRole('button', { name: 'Continue', exact: true });

test('an amount below 10,000 or an invalid amount shows an error (TC-F05-02, TC-F05-06)', async ({ page }) => {
  await setup(page);
  const amount = await openForm(page), error = page.getByText('Enter at least 10.000 đ.');
  for (const value of ['9999', '10000.5', '', '-10000']) {
    await amount.fill(value);
    await expect(error).toBeVisible();
    await expect(amount).toHaveAttribute('aria-invalid', 'true');
    await expect(next(page)).toBeDisabled();
  }
  await amount.fill('10000');
  await expect(error).toHaveCount(0);
  await expect(next(page)).toBeEnabled();
});

test('scrolling over the amount does not change it (F05-UI-02)', async ({ page }) => {
  await setup(page);
  const amount = await openForm(page);
  await amount.fill('50000');
  await amount.hover();
  for (let i = 0; i < 5; i++) await page.mouse.wheel(0, 100);
  await expect(amount).toHaveValue('50000');
});

test('the message is limited to 200 characters while typing (TC-F05-13, TC-F05-14)', async ({ page }) => {
  await setup(page);
  await openForm(page);
  await page.getByText('Add a message (optional)').click();
  const message = page.getByLabel('Message of encouragement'), error = page.getByText('Shorten the message to 200 characters.');
  await message.fill('x'.repeat(201));
  await expect(error).toBeVisible();
  await expect(next(page)).toBeDisabled();
  await message.fill('x'.repeat(200));
  await expect(error).toHaveCount(0);
  await expect(page.getByText('0 characters left.')).toBeVisible();
  await expect(next(page)).toBeEnabled();
});

test('a lost answer asks the donor to retry with the same donation ID (TC-F05-20)', async ({ page }) => {
  await setup(page);
  const ids: string[] = [];
  await page.route('**/api/campaigns/*/sandbox-payments', async route => {
    ids.push(route.request().postDataJSON().donationId);
    if (ids.length === 1) return route.abort();
    return route.fulfill({ status: 201, json: { id: ids[0], checkoutUrl: "/donations" } });
  });
  await (await openForm(page)).fill('100000');
  await next(page).click();
  const confirm = page.getByRole('button', { name: 'Pay with VNPay' });
  await confirm.click();
  await expect(page.getByText('Checkout not confirmed. Retry with the same amount.')).toBeVisible();
  await confirm.click();
  await expect(page).toHaveURL(/\/donations$/);
  expect(ids).toHaveLength(2);
  expect(ids[0]).toBe(ids[1]);
});

test('My donations shows the totals, the method and Explore campaigns (TC-F05-17, TC-F05-31)', async ({ page }) => {
  await setup(page, { donations: [donation, { ...donation, id: 'd2', amount: 200000 }] });
  await page.goto('/donations');
  await expect(page.locator('.rb-stat').filter({ hasText: 'Campaigns supported' })).toContainText('1');
  await expect(page.locator('.rb-stat').filter({ hasText: 'Contributions' })).toContainText('2');
  await expect(page.getByRole('columnheader', { name: 'Method' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'VNPay sandbox' })).toHaveCount(2);
  await page.getByRole('main').getByRole('link', { name: 'Explore campaigns' }).click();
  await expect(page).toHaveURL(/\/campaigns$/);
});

test('a donor list that fails to load shows an error, not an empty list (TC-F05-29)', async ({ page }) => {
  await setup(page);
  await page.unroute('**/donors*');
  await page.route('**/donors*', route => route.abort());
  await page.goto(detail + '?tab=Donors');
  await expect(page.getByRole('alert').filter({ hasText: 'The donor list could not be loaded.' })).toBeVisible();
  await expect(page.getByText('No contributions yet')).toHaveCount(0);
});

test('a campaign without a valid goal says that progress cannot be calculated (TC-F05-30)', async ({ page }) => {
  await setup(page, { goal: 0 });
  await page.goto(detail);
  await expect(page.getByRole('heading', { name: campaign.title })).toBeVisible();
  await expect(page.getByText('Funding progress cannot be calculated right now.').first()).toBeVisible();
  await expect(page.getByText(/% funded/)).toHaveCount(0);
});
