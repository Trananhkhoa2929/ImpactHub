import { randomUUID } from 'node:crypto';
import { test, expect, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import { bootstrapAdmin } from './support/accounts';

// PA4 TC-F02-02, TC-F02-04 and TC-F02-18 against the real API. Each test uses its own accounts and texts.
const password = 'BrowserTest2026';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

async function registered(browser: Browser): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  const answer = await page.request.post('/api/auth/register', {
    data: { name: 'Forum Tester', email: `forum-${randomUUID()}@impacthub.test`, password, confirmPassword: password, terms: true },
  });
  expect(answer.status()).toBe(201);
  return page;
}
async function administrator(browser: Browser): Promise<APIRequestContext> {
  const { request } = await browser.newContext();
  expect((await request.post('/api/auth/login', { data: { email: bootstrapAdmin.email, password: bootstrapAdmin.password } })).ok()).toBeTruthy();
  return request;
}
async function publicPost(author: Page, admin: APIRequestContext, body: string): Promise<string> {
  const answer = await author.request.post('/api/web/posts', { data: { title: '', body, image: '' } });
  expect(answer.status()).toBe(201);
  const { id } = await answer.json();
  expect((await admin.post(`/api/web/posts/${id}/review`, { data: { decision: 'Approved', reason: '' } })).ok()).toBeTruthy();
  return id;
}

test('a guest who searches stories is asked to log in and sees no results', async ({ page, browser }) => {
  const word = 'guest' + randomUUID().slice(0, 8);
  await publicPost(await registered(browser), await administrator(browser), `Story ${word}`);
  await page.goto('/community');
  await page.getByLabel('Search stories').fill(word);
  await expect(page.getByRole('link', { name: `Story ${word}` })).toBeVisible();
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await page.goto(`/community/search?q=${word}`);
  await expect(page.getByText('Log in to search stories.')).toBeVisible();
  await expect(page.getByRole('link', { name: `Story ${word}` })).toHaveCount(0);
});

test('a logged-in search shows matching public posts, no results, or asks for a keyword', async ({ browser }) => {
  const word = 'books' + randomUUID().slice(0, 8), author = await registered(browser), admin = await administrator(browser);
  await publicPost(author, admin, `Library ${word}`);
  await publicPost(author, admin, `Other story ${randomUUID()}`);
  const page = await registered(browser), search = page.getByLabel('Search stories').filter({ visible: true }), submit = page.getByRole('button', { name: 'Search', exact: true });
  await page.goto('/community');
  await search.fill(word);
  await submit.click();
  await expect(page).toHaveURL(new RegExp(`/community/search\\?q=${word}$`));
  await expect(page.getByRole('article').filter({ visible: true })).toHaveCount(1);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('link', { name: `Library ${word}` })).toBeVisible();
  await search.fill('nothing' + randomUUID());
  await submit.click();
  await expect(page.getByRole('heading', { name: 'No stories found' })).toBeVisible();
  await page.getByRole('link', { name: 'Clear search' }).click();
  await expect(page).toHaveURL(/\/community$/);
  for (const blank of ['', '   ']) {
    await search.fill(blank);
    await submit.click();
    await expect(page.getByText('Enter a keyword to search.')).toBeVisible();
    await expect(page).toHaveURL(/\/community$/);
  }
});

test('the post form accepts PNG and JPEG and refuses WebP and GIF at once', async ({ browser }) => {
  const page = await registered(browser);
  await page.goto('/community');
  await page.getByRole('button', { name: 'Share a story' }).click();
  await expect(page).toHaveURL(/\/community\/create$/);
  await expect(page.getByRole('heading', { name: 'New post' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const input = page.locator('input[type=file]');
  for (const type of ['webp', 'gif']) {
    await input.setInputFiles({ name: `photo.${type}`, mimeType: `image/${type}`, buffer: Buffer.from('not used') });
    await expect(page.getByText('Choose a PNG or JPEG image.')).toBeVisible();
    await expect(page.getByText('Image attached successfully.')).toHaveCount(0);
    await page.getByRole('button', { name: 'Dismiss message' }).click();
  }
  const refused = await page.request.post('/api/web/posts', { data: { title: '', body: 'GIF', image: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' } });
  expect(refused.status()).toBe(400);
  expect((await refused.json()).message).toBe('Choose a PNG or JPEG image.');
  await input.setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: png });
  await expect(page.getByText('Image attached successfully.')).toBeVisible();
});

test('Edit is offered to the author of a public post but not of a hidden post', async ({ browser }) => {
  const author = await registered(browser), admin = await administrator(browser), reader = await registered(browser);
  const id = await publicPost(author, admin, `Notice ${randomUUID()}`);
  await author.goto(`/community/${id}`);
  await expect(author.getByRole('button', { name: 'Edit story' })).toBeVisible();
  expect((await reader.request.post(`/api/web/posts/${id}/report`, { data: { reason: 'Other', details: '' } })).status()).toBe(201);
  expect((await admin.post(`/api/web/posts/${id}/moderate`, { data: { action: 'hide' } })).ok()).toBeTruthy();
  await author.reload();
  await expect(author.getByText('Hidden', { exact: true })).toBeVisible();
  await expect(author.getByRole('button', { name: 'Edit story' })).toHaveCount(0);
});
