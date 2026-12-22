import { randomUUID } from 'node:crypto';
import { test, expect, type Browser, type Page } from '@playwright/test';
import { bootstrapAdmin } from './support/accounts';

// PA5 extension of UC-07: a post may link one approved campaign of its author, so that readers can donate.
const password = 'BrowserTest2026';
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

async function registered(browser: Browser): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  const answer = await page.request.post('/api/auth/register', {
    data: { name: 'Link Tester', email: `link-${randomUUID()}@impacthub.test`, password, confirmPassword: password, terms: true },
  });
  expect(answer.status()).toBe(201);
  return page;
}
async function campaign(owner: Page, title: string, status: 'Draft' | 'Pending'): Promise<string> {
  const answer = await owner.request.post('/api/web/campaigns', { data: {
    title, summary: 'Books for a school library', story: 'The library needs new books.', goal: 1000000, endDate: '2099-12-31', category: 'Education', image: png, status,
  } });
  expect(answer.status()).toBe(201);
  return (await answer.json()).id;
}
async function approve(browser: Browser, id: string) {
  const { request } = await browser.newContext();
  expect((await request.post('/api/auth/login', { data: { email: bootstrapAdmin.email, password: bootstrapAdmin.password } })).ok()).toBeTruthy();
  expect((await request.post(`/api/web/campaigns/${id}/review`, { data: { decision: 'Approved', reason: '' } })).ok()).toBeTruthy();
}

test('an author links an approved campaign and a reader opens its donation form from the post', async ({ browser }) => {
  const word = randomUUID().slice(0, 8), title = `Library ${word}`, author = await registered(browser);
  const id = await campaign(author, title, 'Pending');
  await campaign(author, `Draft ${word}`, 'Draft');
  await approve(browser, id);

  await author.goto('/community/create');
  const choice = author.getByLabel('Link a campaign (optional)');
  await expect(choice.getByRole('option')).toHaveText(['No campaign', title]);
  await expect(choice).toHaveValue('');
  await author.getByLabel('Post content (required)').fill(`Please help ${word}`);
  await choice.selectOption({ label: title });
  await author.getByRole('button', { name: 'Publish post' }).click();
  await expect(author.getByText('Story published.')).toBeVisible();
  await expect(author.getByRole('heading', { name: title })).toBeVisible();
  const post = new URL(author.url()).pathname;

  const reader = await registered(browser);
  await reader.goto('/community');
  await expect(reader.getByRole('article').filter({ hasText: `Please help ${word}` }).getByRole('link', { name: title })).toHaveAttribute('href', `/campaigns/${id}`);
  await reader.goto(post);
  await reader.getByRole('button', { name: 'Donate now' }).click();
  await expect(reader).toHaveURL(new RegExp(`/campaigns/${id}/donate$`));
  await expect(reader.getByRole('heading', { name: 'Make a contribution' })).toBeVisible();

  const guest = await (await browser.newContext()).newPage();
  await guest.goto(post);
  await guest.getByRole('button', { name: 'Donate now' }).click();
  await expect(guest.getByRole('dialog').getByRole('heading', { name: 'Welcome back' })).toBeVisible();

  expect((await author.request.post(`/api/web/campaigns/${id}/close`, { data: { expectedStatus: 'ACTIVE' } })).ok()).toBeTruthy();
  await reader.goto(post);
  await expect(reader.getByText('This campaign is closed and no longer accepts donations.')).toBeVisible();
  await expect(reader.getByRole('button', { name: 'Donate now' })).toHaveCount(0);
  await expect(reader.getByRole('link', { name: 'View campaign' })).toBeVisible();
});

test('the link is optional: without an approved campaign the form has no choice and the post is published', async ({ browser }) => {
  const word = randomUUID().slice(0, 8), author = await registered(browser);
  await campaign(author, `Waiting ${word}`, 'Pending');
  await author.goto('/community/create');
  await expect(author.getByText('You can link a campaign here after one of your campaigns is approved.')).toBeVisible();
  await expect(author.getByLabel('Link a campaign (optional)')).toHaveCount(0);
  await author.getByLabel('Post content (required)').fill(`Plain story ${word}`);
  await author.getByRole('button', { name: 'Publish post' }).click();
  await expect(author.getByText('Story published.')).toBeVisible();
  await expect(author.getByText('Linked campaign')).toHaveCount(0);
});
