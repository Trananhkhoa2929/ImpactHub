import { randomUUID } from 'node:crypto';
import { test, expect, type APIRequestContext, type Page } from '@playwright/test';
import { bootstrapAdmin } from './support/accounts';

test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });
test.setTimeout(180_000);

const password = 'WalletTest2026';
const money = (amount: number) => new Intl.NumberFormat('vi-VN').format(amount);
const topUpButton = (page: Page) => page.getByRole('button', { name: 'Top up wallet', exact: true });
const balance = (page: Page) => page.getByText('Available balance:', { exact: false });
const historyRow = (page: Page, status: string) => page.getByRole('row').filter({ has: page.getByRole('cell', { name: status, exact: true }) });

async function createDonor(request: APIRequestContext) {
  const email = 'wallet-' + randomUUID() + '@impacthub.test';
  const response = await request.post('/api/auth/register', {
    data: { name: 'Wallet Tester', email, password, confirmPassword: password, terms: true },
  });
  expect(response.status()).toBe(201);
  expect((await response.json()).account.roles).toContain('DONOR');
  return email;
}

async function login(page: Page, email: string, accountPassword = password) {
  await page.goto('/login');
  await page.getByLabel('Email address', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(accountPassword);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(/\/campaigns$/);
  await expect(page.getByRole('button', { name: 'Account menu', exact: true })).toBeVisible();
}

async function openWallet(page: Page) {
  await page.goto('/profile');
  await page.getByRole('link', { name: 'Top up wallet', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'My donations', exact: true })).toBeVisible();
  await expect(topUpButton(page)).toBeEnabled();
}

async function startTopUp(page: Page, amount: number) {
  await page.getByRole('spinbutton', { name: /^Top-up amount \(VND\)/ }).fill(String(amount));
  await topUpButton(page).click();
  await expect(page).toHaveURL(/127\.0\.0\.1:34103\/vnpay\//);
  return new URL(page.url()).searchParams.get('vnp_TxnRef');
}

async function finishPayment(page: Page, outcome: '00' | '24') {
  // Click the actual simulator's form; no mocked response or manual IPN request.
  await page.locator('form').filter({
    has: page.locator('input[name="status"][value="' + outcome + '"]'),
  }).getByRole('button').click();
  await expect(page).toHaveURL(/\/payments\/vnpay\/return/);
  await expect(page.getByRole('status')).toContainText(outcome === '00' ? 'Top-up successful' : 'Payment cancelled');
}

async function returnToWallet(page: Page) {
  await page.getByRole('link', { name: 'Back to demo wallet', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Top-up history', exact: true })).toBeVisible();
}

// API calls prepare ordinary fixture accounts and verify rejected access.
// Funding, simulator outcomes, history and sign-in/sign-out use the browser.
test('successful top-up persists after refresh and a new login without double credit', async ({ page, request }) => {
  const email = await createDonor(request);
  await test.step('Sign in and reject invalid top-up amounts', async () => {
    await login(page, email);
    await openWallet(page);
    await expect(balance(page)).toContainText(money(2500000));
    for (const invalid of ['', '9999', '-10000', '10000.5', '10000000000']) {
      await page.getByRole('spinbutton', { name: /^Top-up amount \(VND\)/ }).fill(invalid);
      await expect(topUpButton(page)).toBeDisabled();
    }
    await expect(page.getByText('No top-ups on this page.', { exact: true })).toBeVisible();
  });
  await test.step('Pay 100,000 VND on the real simulator checkout', async () => {
    await startTopUp(page, 100000);
    await finishPayment(page, '00');
  });
  await test.step('Reload the result and verify exactly one credit, with no donation', async () => {
    await page.reload();
    await expect(page.getByRole('status')).toContainText('Top-up successful');
    await returnToWallet(page);
    await expect(balance(page)).toContainText(money(2600000));
    await expect(historyRow(page, 'Credited')).toHaveCount(1);
    await expect(page.getByText('Your impact starts here', { exact: true })).toBeVisible();
    await page.reload();
    await expect(balance(page)).toContainText(money(2600000));
    await expect(historyRow(page, 'Credited')).toHaveCount(1);
  });
  await test.step('Sign out and sign in again to verify persisted wallet data', async () => {
    await page.goto('/campaigns');
    await page.getByRole('button', { name: 'Account menu', exact: true }).click();
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await expect(page.getByRole('link', { name: 'Log in', exact: true })).toBeVisible();
    await login(page, email);
    await openWallet(page);
    await expect(balance(page)).toContainText(money(2600000));
    await expect(historyRow(page, 'Credited')).toHaveCount(1);
  });
});

test('cancelled top-up records a failure and preserves the original balance', async ({ page, request }) => {
  await login(page, await createDonor(request));
  await openWallet(page);
  await startTopUp(page, 500000);
  await finishPayment(page, '24');
  await returnToWallet(page);
  await expect(balance(page)).toContainText(money(2500000));
  await expect(historyRow(page, 'Failed')).toHaveCount(1);
  await expect(historyRow(page, 'Credited')).toHaveCount(0);
  await page.reload();
  await expect(balance(page)).toContainText(money(2500000));
  await expect(historyRow(page, 'Failed')).toHaveCount(1);
});

test('abandoned checkout can be resumed from history and credited once', async ({ page, request }) => {
  await login(page, await createDonor(request));
  await openWallet(page);
  const reference = await startTopUp(page, 100000);
  expect(reference).toBeTruthy();
  await page.goto('/donations');
  await expect(balance(page)).toContainText(money(2500000));
  await expect(historyRow(page, 'Pending')).toHaveCount(1);
  await page.getByRole('link', { name: 'Continue payment', exact: true }).click();
  await expect(page).toHaveURL(/127\.0\.0\.1:34103\/vnpay\//);
  expect(new URL(page.url()).searchParams.get('vnp_TxnRef')).toBe(reference);
  await finishPayment(page, '00');
  await returnToWallet(page);
  await expect(balance(page)).toContainText(money(2600000));
  await expect(historyRow(page, 'Credited')).toHaveCount(1);
  await expect(historyRow(page, 'Pending')).toHaveCount(0);
});

test('an admin-only account cannot open or fund a demo wallet', async ({ page }) => {
  await login(page, bootstrapAdmin.email, bootstrapAdmin.password);
  await page.goto('/profile');
  await expect(page.getByRole('heading', { name: 'Hi, ' + bootstrapAdmin.name + '.', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Top up wallet', exact: true })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'My donations', exact: true })).toHaveCount(0);
  await page.goto('/donations');
  await expect(page.getByRole('heading', { name: 'A donor role is required.', exact: true })).toBeVisible();
  await expect(topUpButton(page)).toHaveCount(0);
  const response = await page.request.post('/api/donations/wallet/top-ups', {
    data: { donationId: randomUUID(), amount: '100000' },
  });
  expect(response.status()).toBe(403);
});

test('a guest must sign in before opening or funding a demo wallet', async ({ page }) => {
  await page.goto('/donations');
  await expect(page.getByRole('heading', { name: 'Sign in to continue.', exact: true })).toBeVisible();
  await expect(topUpButton(page)).toHaveCount(0);
  const response = await page.request.post('/api/donations/wallet/top-ups', {
    data: { donationId: randomUUID(), amount: '100000' },
  });
  expect(response.status()).toBe(401);
});

for (const [code, title] of [['51', 'Insufficient funds'], ['11', 'Payment expired']]) {
  test(title + ' leaves the wallet unchanged', async ({ page, request }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await login(page, await createDonor(request));
    await openWallet(page);
    await startTopUp(page, 100000);
    await page.locator('form:has(input[name="status"][value="' + code + '"]) button').click();
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await expect(page.locator('dl')).toContainText(money(100000));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    await returnToWallet(page);
    await expect(balance(page)).toContainText(money(2500000));
  });
}
