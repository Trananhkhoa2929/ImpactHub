import { test, expect, type Page } from '@playwright/test';

// UC-12, UC-13 (TC-F04-01, 02, 04, 07, 08, 09, 13) and UC-04 (TC-F03-31, 32): only the bootstrap response is stubbed.
const id = '11111111-1111-4111-8111-111111111111';
const pending = {
  id, ownerId: 'u2', organizer: 'Minh Anh', category: 'Health', title: 'Pending campaign', summary: 'A short summary', story: 'The story',
  goal: 1000000, raised: 0, donors: 0, days: 10, endDate: '2099-01-09', status: 'Pending', reviewReason: '',
};
const approved = { ...pending, id: '22222222-2222-4222-8222-222222222222', title: 'Approved campaign', status: 'Approved' };
const closed = { ...approved, id: '33333333-3333-4333-8333-333333333333', title: 'Closed campaign', status: 'Closed' };

async function stub(page: Page, state: { status: string }) {
  await page.route('**/api/web/bootstrap', route => route.fulfill({ json: {
    account: { id: 'u1', loggedIn: true, name: 'Admin', email: 'u1@impacthub.test', role: 'Admin', roles: ['DONOR', 'ORGANIZER', 'ADMIN'], bio: '' },
    campaigns: [{ ...pending, status: state.status }, approved, closed], posts: [], donations: [], members: [], balance: 0,
  } }));
}

test('the queue opens on pending campaigns and the review page confirms the status change', async ({ page }) => {
  await stub(page, { status: 'Pending' });
  await page.goto('/admin/campaigns');
  await expect(page.getByRole('row').filter({ hasText: 'Pending campaign' })).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: 'Approved campaign' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Review' }).click();
  const review = page.getByRole('dialog');
  await expect(review).toContainText('A short summary');
  await expect(review).toContainText('End date: 9 Jan 2099');
  // PA3 Table 6.2.4 #1: the administrator chooses the outcome.
  const confirm = review.getByRole('button', { name: 'Confirm decision' });
  await expect(confirm).toBeDisabled();
  await review.getByRole('button', { name: 'Approve campaign' }).click();
  await expect(review).toContainText('Pending Approval → Approved');
  await expect(review.getByRole('button', { name: 'Approve campaign' })).toContainText('Selected');
  await expect(confirm).toBeEnabled();
  await review.getByRole('button', { name: 'Reject campaign' }).click();
  await expect(review).toContainText('Pending Approval → Rejected');
  await expect(review).toContainText('Explain what must be corrected before resubmission.');
  await expect(confirm).toBeDisabled();
  await review.getByLabel('Reason for rejection *').fill('   ');
  await expect(confirm).toBeDisabled();
  await review.getByLabel('Reason for rejection *').fill('x');
  await expect(confirm).toBeEnabled();
});

test('Cancel drops the choice and stays on the review detail', async ({ page }) => {
  await stub(page, { status: 'Pending' });
  await page.goto('/admin/campaigns');
  await page.getByRole('button', { name: 'Review' }).click();
  const review = page.getByRole('dialog');
  await review.getByRole('button', { name: 'Reject campaign' }).click();
  await review.getByLabel('Reason for rejection *').fill('Not needed');
  await review.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page).toHaveURL(new RegExp('/admin/campaigns/' + id + '$'));
  await expect(review).toContainText('A short summary');
  await expect(review).not.toContainText('Pending Approval →');
  await expect(review.getByRole('button', { name: 'Confirm decision' })).toBeDisabled();
  await review.getByRole('button', { name: 'Reject campaign' }).click();
  await expect(review.getByLabel('Reason for rejection *')).toHaveValue('');

  // The choice is also dropped when the review page is left and opened again.
  await review.getByRole('link', { name: 'Back to review queue' }).click();
  await expect(review).toHaveCount(0);
  await page.getByRole('button', { name: 'Review' }).click();
  await expect(review.getByRole('button', { name: 'Confirm decision' })).toBeDisabled();
  await expect(review.getByLabel('Reason for rejection *')).toHaveCount(0);
});

test('a campaign decided elsewhere is not opened from an outdated queue', async ({ page }) => {
  const state = { status: 'Pending' };
  await stub(page, state);
  await page.goto('/admin/campaigns');
  await expect(page.getByRole('row').filter({ hasText: 'Pending campaign' })).toBeVisible();
  state.status = 'Rejected';
  await page.getByRole('button', { name: 'Review' }).click();
  await expect(page.getByText('This campaign is no longer pending.')).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/campaigns$/);
  await expect(page.getByText('No campaigns match')).toBeVisible();
});

test('the public campaign page shows the end date', async ({ page }) => {
  await stub(page, { status: 'Pending' });
  await page.goto('/campaigns/' + approved.id);
  await expect(page.getByText('End date: 9 Jan 2099')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Donate now' })).toBeVisible();
});

test('a Closed campaign is shown without Donate now', async ({ page }) => {
  await stub(page, { status: 'Pending' });
  await page.goto('/campaigns/' + closed.id);
  await expect(page.getByRole('heading', { name: 'Closed campaign' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Donate now' })).toHaveCount(0);
  await page.goto('/campaigns/' + closed.id + '/progress');
  await expect(page.getByRole('link', { name: 'Back to campaign' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Donate now' })).toHaveCount(0);
});

test('the Donors tab shows the name, amount and message of each donation', async ({ page }) => {
  await stub(page, { status: 'Pending' });
  await page.route('**/api/campaigns/*/donors*', route => route.fulfill({ json: { items: [
    { id: 'd1', amount: '50000', createdAt: '2026-12-01T03:00:00.000Z', message: 'Good luck', donorName: 'Donor One' },
    { id: 'd2', amount: '20000', createdAt: '2026-12-01T02:00:00.000Z', message: null, donorName: 'Anonymous' },
  ] } }));
  await page.goto('/campaigns/' + approved.id);
  await page.getByRole('button', { name: 'Donors', exact: true }).click();
  await expect(page.getByRole('row', { name: /Donor One.*Good luck/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /Anonymous.*—/ })).toBeVisible();
});
