import { test, expect } from '@playwright/test';

// FR-04.2, BR-15 (TC-F04-08): only the bootstrap response is stubbed; the pages are the real ones.
const reason = 'Explain where the meals will be served.';
const campaign = {
  ownerId: 'u1', organizer: 'Olivia Bennett', category: 'Health', summary: 'Summary', story: 'Story',
  goal: 1000000, raised: 0, donors: 0, days: 10, endDate: '2099-01-01',
};
const bootstrap = (role: string, roles: string[]) => ({
  account: { id: 'u1', loggedIn: true, name: 'Olivia Bennett', email: 'u1@impacthub.test', role, roles, bio: '' },
  campaigns: [
    { ...campaign, id: 'c1', title: 'Rejected campaign', status: 'Rejected', reviewReason: reason },
    { ...campaign, id: 'c2', title: 'Draft campaign', status: 'Draft', reviewReason: '' },
  ],
  posts: [], donations: [], members: [], balance: 0,
});

test('My campaigns shows the rejection reason only on the rejected campaign', async ({ page }) => {
  await page.route('**/api/web/bootstrap', route => route.fulfill({ json: bootstrap('Organizer', ['DONOR', 'ORGANIZER']) }));
  await page.goto('/my-campaigns');
  await expect(page.getByRole('article').filter({ hasText: 'Rejected campaign' })).toContainText(`Reason for rejection: ${reason}`);
  await expect(page.getByRole('article').filter({ hasText: 'Draft campaign' })).not.toContainText('Reason for rejection');
});

// NFR-07 (TC-NFR-07): a screen reader must not meet a link without a name.
test('every campaign link on My campaigns has a name', async ({ page }) => {
  await page.route('**/api/web/bootstrap', route => route.fulfill({ json: bootstrap('Organizer', ['DONOR', 'ORGANIZER']) }));
  await page.goto('/my-campaigns');
  await expect(page.getByRole('article').getByRole('link')).toHaveText(['Rejected campaign', 'Draft campaign']);
});

test('Campaign approval shows the recorded reason to an administrator', async ({ page }) => {
  await page.route('**/api/web/bootstrap', route => route.fulfill({ json: bootstrap('Admin', ['DONOR', 'ORGANIZER', 'ADMIN']) }));
  await page.goto('/admin/campaigns?status=All');
  await expect(page.getByRole('row').filter({ hasText: 'Rejected campaign' })).toContainText(`Reason for rejection: ${reason}`);
  await expect(page.getByRole('row').filter({ hasText: 'Draft campaign' })).not.toContainText('Reason for rejection');
});
