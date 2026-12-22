import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';

// Each scenario creates its own account through the real API and uses fresh cookies.
test.beforeEach(async ({ request }) => {
  const response = await request.get('/api/health');
  expect(response.ok()).toBeTruthy();
});

test('TC-F01-08 login accepts a registered account and establishes a session', async ({ page, request }) => {
  const email = `e2e-${randomUUID()}@impacthub.test`;
  const password = 'BrowserTest2026';
  const response = await request.post('/api/auth/register', {
    data: { name: 'E2E Donor', email, password, confirmPassword: password, terms: true },
  });
  expect(response.status()).toBe(201);
  await page.goto('/login');
  await page.getByLabel('Email address', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(/\/campaigns$/);
  const session = await page.request.get('/api/auth/me');
  expect(session.status()).toBe(200);
  expect((await session.json()).account.email).toBe(email);
  await page.goto('/donations');
  await expect(page.getByRole('heading', { name: 'My donations' })).toBeVisible();
  await page.goto('/profile');
  await page.getByRole('button', { name: 'Log out', exact: true }).click();
  await expect(page).toHaveURL(/\/campaigns$/);
  await expect(page.getByRole('link', { name: 'Log in', exact: true })).toBeVisible();
  const loggedOut = await page.request.get('/api/auth/me');
  expect((await loggedOut.json()).account).toBeNull();
});

test('TC-F01-10 login rejects an incorrect password without creating a session', async ({ page, request }) => {
  const email = `e2e-${randomUUID()}@impacthub.test`;
  const password = 'BrowserTest2026';
  const response = await request.post('/api/auth/register', {
    data: { name: 'E2E Donor', email, password, confirmPassword: password, terms: true },
  });
  expect(response.status()).toBe(201);
  await page.goto('/login');
  await page.getByLabel('Email address', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill('WrongPassword2026');
  const rejected = page.waitForResponse(response => response.url().endsWith('/api/auth/login') && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  expect((await rejected).status()).toBe(401);
  await expect(page.getByRole('status')).toContainText('The email or password is incorrect.');
  await expect(page).toHaveURL(/\/login$/);
  const session = await page.request.get('/api/auth/me');
  expect(session.status()).toBe(200);
  expect((await session.json()).account).toBeNull();
});
