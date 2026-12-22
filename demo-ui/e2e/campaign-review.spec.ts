import { test, expect, type Page } from '@playwright/test';

// UC-12, UC-13 (TC-F04-01, 02, 04, 07, 08, 09) and UC-04 (TC-F03-31): only the bootstrap response is stubbed.
const id = '11111111-1111-4111-8111-111111111111';
const pending = {
  id, ownerId: 'u2', organizer: 'Minh Anh', category: 'Health', title: 'Pending campaign', summary: 'A short summary', story: 'The story',
  goal: 1000000, raised: 0, donors: 0, days: 10, endDate: '2099-01-09', status: 'Pending', reviewReason: '',
};
const approved = { ...pending, id: '22222222-2222-4222-8222-222222222222', title: 'Approved campaign', status: 'Approved' };

async function stub(page: Page, state: { status: string }) {
  await page.route('**/api/web/bootstrap', route => route.fulfill({ json: {
    account: { id: 'u1', loggedIn: true, name: 'Admin', email: 'u1@impacthub.test', role: 'Admin', roles: ['DONOR', 'ORGANIZER', 'ADMIN'], bio: '' },
    campaigns: [{ ...pending, status: state.status }, approved], posts: [], donations: [], members: [], balance: 0,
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
  await expect(review).toContainText('Pending Approval → Approved');

  const confirm = review.getByRole('button', { name: 'Confirm decision' });
  await review.getByRole('button', { name: 'Reject campaign' }).click();
  await expect(review).toContainText('Pending Approval → Rejected');
  await expect(review).toContainText('Explain what must be corrected before resubmission.');
  await expect(confirm).toBeDisabled();
  await review.getByLabel('Reason for rejection *').fill('   ');
  await expect(confirm).toBeDisabled();
  await review.getByLabel('Reason for rejection *').fill('x');
  await expect(confirm).toBeEnabled();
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
});
