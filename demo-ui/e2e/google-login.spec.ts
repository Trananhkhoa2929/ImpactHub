import { test, expect } from '@playwright/test';

// api-server.mjs stands in for Google and approves every request.
test('Google login from a protected page returns to that page', async ({ page }) => {
  await page.goto('/profile/edit');
  await page.getByRole('main').getByRole('link', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.getByRole('button', { name: 'Sign in with Google', exact: true }).click();
  await expect(page).toHaveURL(/\/profile\/edit$/);
  await expect(page.getByLabel('Full name', { exact: true })).toHaveValue('E2E Google User');
});

test('Google login works before the status request has answered', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/auth/google/status', async route => {
    await held;
    await route.continue().catch(() => {});
  });
  await page.goto('/login');
  await page.getByRole('button', { name: 'Sign in with Google', exact: true }).click();
  await expect(page).toHaveURL(/\/campaigns$/);
  release();
  expect((await (await page.request.get('/api/auth/me')).json()).account.email).toBe('e2e-google@impacthub.test');
});

test('Google login reports that it is unavailable when the API has disabled it', async ({ page }) => {
  await page.route('**/api/auth/google/status', route => route.fulfill({ json: { enabled: false } }));
  const answered = page.waitForResponse('**/api/auth/google/status');
  await page.goto('/login');
  await answered;
  await page.getByRole('button', { name: 'Sign in with Google', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Google sign-in is temporarily unavailable.');
  await expect(page).toHaveURL(/\/login$/);
});
