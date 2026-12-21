import { randomUUID } from 'node:crypto';
import { test, expect, type Page } from '@playwright/test';
import { bootstrapAdmin } from './support/accounts';

test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });

const password = 'BrowserTest2026';
const money = (amount: number) => new Intl.NumberFormat('vi-VN').format(amount) + ' ₫';

async function login(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Email address', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(/\/campaigns$/);
  await expect(page.getByRole('button', { name: 'Account menu' })).toBeVisible();
}

async function logout(page: Page) {
  // The admin workspace has its own sidebar; the public header owns Sign out.
  await page.goto('/campaigns');
  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Log in', exact: true })).toBeVisible();
}

// No mocked API responses. API calls only create ordinary fixture accounts;
// role assignment, campaign submission, approval and donation use browser clicks.
test('grant admin, publish an organizer campaign, and donate through the UI', async ({ page, request }) => {
  test.setTimeout(180_000);
  const suffix = randomUUID();
  const reviewer = { name: 'E2E Reviewer', email: `reviewer-${suffix}@impacthub.test` };
  const organizer = { name: 'E2E Organizer', email: `organizer-${suffix}@impacthub.test` };
  const donor = { name: 'E2E Donor', email: `donor-${suffix}@impacthub.test` };
  const title = `UI donation ${suffix}`;
  const message = 'Supporting this campaign through the browser.';
  let campaignPath = '';

  await test.step('Prepare three independent accounts in the disposable database', async () => {
    for (const account of [reviewer, organizer, donor]) {
      const response = await request.post('/api/auth/register', {
        data: { ...account, password, confirmPassword: password, terms: true },
      });
      expect(response.status()).toBe(201);
      expect((await response.json()).account.roles).not.toContain('ADMIN');
    }
  });

  await test.step('Existing admin grants Admin to the reviewer using Manage users', async () => {
    await login(page, bootstrapAdmin.email);
    await page.goto('/admin/users');
    await page.getByLabel('Search by name or email').fill(reviewer.email);
    const row = page.getByRole('row').filter({ hasText: reviewer.email });
    await row.getByRole('link', { name: 'Manage', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Assign roles', exact: true })).toBeVisible();
    const adminRole = page.getByRole('button', { name: 'Admin', exact: true });
    await expect(adminRole).toHaveAttribute('aria-pressed', 'false');
    await adminRole.click();
    await page.getByRole('button', { name: 'Save changes', exact: true }).click();
    const confirmation = page.getByRole('dialog', { name: 'Confirm role change' });
    await expect(confirmation).toContainText('ADMIN');
    await confirmation.getByRole('button', { name: 'Confirm', exact: true }).click();
    await expect(confirmation).not.toBeVisible();
    await page.reload();
    await expect(page.getByRole('button', { name: 'Admin', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await logout(page);
  });

  await test.step('Organizer submits a campaign through the three-step form', async () => {
    await login(page, organizer.email);
    await page.goto('/my-campaigns');
    await page.getByRole('button', { name: 'Start a campaign', exact: true }).click();
    await page.getByLabel('Campaign title *', { exact: true }).fill(title);
    await page.getByLabel('Short summary *', { exact: true }).fill('A real browser test for campaign funding.');
    await page.getByRole('combobox', { name: 'Category *', exact: true }).selectOption('Education');
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await page.getByLabel('Your story *', { exact: true }).fill('We are raising funds for school supplies. This campaign verifies the complete approval and donation workflow.');
    await page.getByLabel(/^Cover image/).setInputFiles({
      name: 'cover.png', mimeType: 'image/png',
      buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64'),
    });
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await page.getByLabel('Fundraising goal (VND) *', { exact: true }).fill('1000000');
    const end = new Date();
    end.setUTCDate(end.getUTCDate() + 30);
    await page.getByLabel('End date *', { exact: true }).fill(end.toISOString().slice(0, 10));
    await page.getByRole('button', { name: 'Send for review', exact: true }).click();
    // UC-10 step 10 (TC-F03-01): the submission screen is shown before My campaigns.
    await expect(page.getByRole('heading', { name: 'Campaign submitted for approval', exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Go to My campaigns', exact: true }).click();
    await expect(page).toHaveURL(/\/my-campaigns$/);
    const campaign = page.getByRole('article').filter({ hasText: title });
    await expect(campaign).toContainText('Pending');
    campaignPath = (await campaign.getByRole('link', { name: title, exact: true }).getAttribute('href'))!;
    expect(campaignPath).toMatch(/^\/campaigns\/[0-9a-f-]{36}$/);
    await logout(page);
  });

  await test.step('Newly granted admin reviews and publishes the organizer campaign', async () => {
    await login(page, reviewer.email);
    // It must not be publicly discoverable while still pending.
    await page.getByLabel('Search', { exact: true }).fill(title);
    await expect(page.getByRole('link', { name: title, exact: true })).toHaveCount(0);
    await page.goto('/admin/campaigns');
    await page.getByLabel('Search campaign or organizer').fill(title);
    const row = page.getByRole('row').filter({ hasText: title });
    await expect(row).toContainText('Pending');
    await row.getByRole('button', { name: 'Review', exact: true }).click();
    await page.getByRole('button', { name: 'Approve campaign', exact: true }).click();
    await page.getByRole('button', { name: 'Confirm decision', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/campaigns$/);
    // TC-F04-01: a decided campaign leaves the pending queue and stays available through the Status filter.
    await expect(page.getByRole('row').filter({ hasText: title })).toHaveCount(0);
    await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('All');
    await expect(page.getByRole('row').filter({ hasText: title })).toContainText('Approved');
    await page.reload();
    await expect(page.getByRole('row').filter({ hasText: title })).toContainText('Approved');
    await logout(page);
  });

  await test.step('Donor finds the published campaign and confirms a wallet donation', async () => {
    await login(page, donor.email);
    await page.getByLabel('Search', { exact: true }).fill(title);
    await page.getByRole('link', { name: title, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(campaignPath + '$'));
    await page.getByRole('button', { name: 'Donate now', exact: true }).click();
    await page.getByRole('button', { name: 'Demo wallet', exact: true }).click();
    // Reject an amount below the minimum before completing the valid donation.
    await page.getByLabel(/^Other amount \(VND\)/).fill('9999');
    await expect(page.getByRole('button', { name: 'Continue', exact: true })).toBeDisabled();
    await page.getByLabel(/^Other amount \(VND\)/).fill('100000');
    await page.getByText('Add a message (optional)', { exact: true }).click();
    await page.getByLabel('Message of encouragement', { exact: true }).fill(message);
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await expect(page.getByText(money(2500000), { exact: true })).toBeVisible();
    await expect(page.getByText(money(2400000), { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await page.getByRole('button', { name: 'Confirm donation', exact: true }).click();
    await expect(page.getByRole('heading', { name: "You've made a difference.", exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'View donation history', exact: true }).click();
    await expect(page).toHaveURL(/\/donations$/);
    await expect(page.getByRole('heading', { name: 'My donations', exact: true })).toBeVisible();
    await page.reload();
    const donation = page.getByRole('row').filter({ hasText: title });
    await expect(donation).toHaveCount(1);
    await expect(donation).toContainText(money(100000));
    await expect(donation).toContainText('Successful');
    await expect(page.getByText('Available balance:', { exact: false })).toContainText(money(2400000));
    await logout(page);
  });

  await test.step('Organizer sees persisted funds, supporter and message', async () => {
    await login(page, organizer.email);
    await page.goto('/my-campaigns');
    const campaign = page.getByRole('article').filter({ hasText: title });
    await expect(campaign).toContainText(money(100000));
    await expect(campaign).toContainText('10%');
    await campaign.getByRole('link', { name: title, exact: true }).click();
    await page.getByRole('link', { name: /View full progress/ }).click();
    await page.getByText('Contribution history', { exact: true }).click();
    const contribution = page.getByRole('row').filter({ hasText: donor.name });
    await expect(contribution).toHaveCount(1);
    await expect(contribution).toContainText(money(100000));
    await expect(contribution).toContainText(message);
    // A donation funds the campaign, rather than crediting the organizer wallet.
    await page.goto('/profile');
    await expect(page.getByText(money(2500000), { exact: true })).toBeVisible();
  });
});
