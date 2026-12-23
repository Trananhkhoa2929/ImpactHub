import { randomUUID } from 'node:crypto';
import { test, expect, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import { bootstrapAdmin } from './support/accounts';

// PA4 TC-F02-02, TC-F02-03, TC-F02-04, TC-F02-09, TC-F02-18, TC-F04-15 and TC-F04-16 against the real API. Each test uses its own accounts and texts.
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
async function publicPost(author: Page, body: string): Promise<string> {
  const answer = await author.request.post('/api/web/posts', { data: { title: '', body, image: '' } });
  expect(answer.status()).toBe(201);
  return (await answer.json()).id;
}

test('a guest who searches stories is asked to log in and sees no results', async ({ page, browser }) => {
  const word = 'guest' + randomUUID().slice(0, 8);
  await publicPost(await registered(browser), `Story ${word}`);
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
  const word = 'books' + randomUUID().slice(0, 8), author = await registered(browser);
  await publicPost(author, `Library ${word}`);
  await publicPost(author, `Other story ${randomUUID()}`);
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

test('a post shows the attached campaign under its photo; the bar opens the campaign and hides with it', async ({ browser }) => {
  const author = await registered(browser), admin = await administrator(browser), guest = await (await browser.newContext()).newPage();
  const name = `Clean water ${randomUUID().slice(0, 8)}`, text = `Water update ${randomUUID().slice(0, 8)}`;
  const data = { title: name, summary: 'Summary', story: 'Story', goal: 1_000_000, endDate: new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10), category: 'Environment', image: `data:image/png;base64,${png.toString('base64')}`, status: 'Pending' };
  const created = await author.request.post('/api/web/campaigns', { data });
  expect(created.status()).toBe(201);
  const { id } = await created.json();
  await author.goto('/community/create');
  await expect(author.getByLabel('Post content (required)')).toBeVisible();
  await expect(author.getByRole('option', { name })).toHaveCount(0);
  expect((await admin.post(`/api/web/campaigns/${id}/review`, { data: { decision: 'Approved' } })).ok()).toBeTruthy();
  const checkout = await author.request.post(`/api/campaigns/${id}/sandbox-payments`, { data: { donationId: randomUUID(), amount: '250000', message: '', isAnonymous: false } });
 expect(checkout.status()).toBe(201);
 const payment = await checkout.json();
 await author.goto(payment.checkoutUrl);
 await author.locator('form:has(input[name="status"][value="00"]) button').click();
 await expect(author.getByRole('status')).toContainText('Thank you for giving!');
  // Only the organizer of the campaign can attach it.
  const other = await registered(browser);
  await other.goto('/community/create');
  await expect(other.getByLabel('Post content (required)')).toBeVisible();
  await expect(other.getByRole('option', { name })).toHaveCount(0);
  expect((await other.request.post('/api/web/posts', { data: { title: '', body: 'Not mine', image: '', campaignId: id } })).status()).toBe(400);
  await author.goto('/community/create');
  await author.getByLabel('Post content (required)').fill(text);
  await author.locator('input[type=file]').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: png });
  await author.getByLabel('Campaign (optional)').selectOption({ label: name });
  await author.getByRole('button', { name: 'Publish post' }).click();
  await expect(author).toHaveURL(/\/community\/[0-9a-f-]{36}$/);
  const post = new URL(author.url()).pathname;
  for (const url of ['/community', post]) {
    await guest.goto(url);
    const card = guest.getByRole('article').filter({ hasText: text }), bar = card.getByRole('link', { name });
    await expect(bar).toContainText('25%');
    await expect(bar.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '25');
    const photo = await card.getByAltText('Photo attached to this story').boundingBox(), place = await bar.boundingBox();
    expect(place!.y).toBeGreaterThanOrEqual(photo!.y + photo!.height);
    await bar.click();
    await expect(guest).toHaveURL(new RegExp(`/campaigns/${id}$`));
  }
  // An edited campaign waits for approval again, so it is no longer public.
  expect((await author.request.patch(`/api/web/campaigns/${id}`, { data: { ...data, story: 'New story', expectedStatus: 'ACTIVE' } })).ok()).toBeTruthy();
  await guest.goto(post);
  await expect(guest.locator('p.rb-story')).toHaveText(text);
  await expect(guest.getByRole('link', { name })).toHaveCount(0);
});

test('stories are sorted by reactions or comments, also in the search results', async ({ browser }) => {
  const word = 'sort' + randomUUID().slice(0, 8), author = await registered(browser), reader = await registered(browser);
  const commented = await publicPost(author, `Commented ${word}`), liked = await publicPost(author, `Liked ${word}`);
  await publicPost(author, `Newest ${word}`);
  expect((await reader.request.put(`/api/web/posts/${liked}/reaction`, { data: { type: 'LOVE' } })).ok()).toBeTruthy();
  expect((await reader.request.post(`/api/web/posts/${commented}/comments`, { data: { body: 'Nice' } })).status()).toBe(201);
  const first = reader.getByRole('article').filter({ hasText: word }).first(), sort = reader.getByLabel('Sort by');
  await reader.goto('/community');
  await expect(sort).toHaveValue('Latest');
  await expect(first).toContainText('Newest');
  await sort.selectOption('Most reactions');
  await expect(first).toContainText('Liked');
  await sort.selectOption('Most comments');
  await expect(first).toContainText('Commented');
  await reader.getByLabel('Search stories').fill(word);
  await reader.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(reader).toHaveURL(/\/community\/search\?q=.*sort=Most/);
  await expect(reader.getByRole('article')).toHaveCount(3);
  await expect(first).toContainText('Commented');
});

test('posts with different counts are listed in the full order of reactions and of comments', async ({ browser }) => {
  const word = 'order' + randomUUID().slice(0, 8), author = await registered(browser), readers = [await registered(browser), await registered(browser)];
  const first = await publicPost(author, `First ${word}`), second = await publicPost(author, `Second ${word}`), third = await publicPost(author, `Third ${word}`);
  // Reactions: Second 2, First 1, Third 0. Comments: Third 2, First 1, Second 0.
  for (const [reader, id] of [[readers[0], second], [readers[1], second], [readers[0], first]] as const)
    expect((await reader.request.put(`/api/web/posts/${id}/reaction`, { data: { type: 'LIKE' } })).ok()).toBeTruthy();
  for (const [reader, id] of [[readers[0], third], [readers[1], third], [readers[0], first]] as const)
    expect((await reader.request.post(`/api/web/posts/${id}/comments`, { data: { body: 'Nice' } })).status()).toBe(201);
  const page = readers[0], posts = page.getByRole('article').filter({ hasText: word }), sort = page.getByLabel('Sort by');
  await page.goto('/community');
  await expect(posts).toContainText(['Third', 'Second', 'First']);
  await sort.selectOption('Most reactions');
  await expect(posts).toContainText(['Second', 'First', 'Third']);
  await sort.selectOption('Most comments');
  await expect(posts).toContainText(['Third', 'First', 'Second']);
});

test('Share in the forum list copies the link of that post', async ({ browser }) => {
  const text = `Shared from the list ${randomUUID()}`, reader = await registered(browser), id = await publicPost(await registered(browser), text);
  await reader.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await reader.goto('/community');
  await reader.getByRole('article').filter({ hasText: text }).getByRole('button', { name: 'Share' }).click();
  await reader.getByRole('button', { name: 'Copy link' }).click();
  await expect(reader.getByText('Link copied.')).toBeVisible();
  expect(await reader.evaluate(() => navigator.clipboard.readText())).toMatch(new RegExp(`/community/${id}$`));
});

// NFR-07 (TC-NFR-07): a keyboard user must see which field is active.
test('the fields of the post form show the keyboard focus', async ({ browser }) => {
  const page = await registered(browser), title = page.getByLabel('Post title (optional)'), content = page.getByLabel('Post content (required)');
  await page.goto('/community/create');
  await title.focus();
  await page.keyboard.press('Tab');
  await expect(content).toBeFocused();
  await expect(content).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Shift+Tab');
  await expect(title).toBeFocused();
  await expect(title).toHaveCSS('outline-style', 'solid');
});

test('Edit is offered to the author of a public post but not of a hidden post', async ({ browser }) => {
  const author = await registered(browser), admin = await administrator(browser), reader = await registered(browser);
  const id = await publicPost(author, `Notice ${randomUUID()}`);
  await author.goto(`/community/${id}`);
  await expect(author.getByRole('button', { name: 'Edit story' })).toBeVisible();
  expect((await reader.request.post(`/api/web/posts/${id}/report`, { data: { reason: 'Other', details: '' } })).status()).toBe(201);
  expect((await admin.post(`/api/web/posts/${id}/moderate`, { data: { action: 'hide' } })).ok()).toBeTruthy();
  await author.reload();
  await expect(author.getByText('Hidden', { exact: true })).toBeVisible();
  await expect(author.getByRole('button', { name: 'Edit story' })).toHaveCount(0);
});

test('TC-F02-03: a text-only post is public at once, only within 1 to 5,000 characters', async ({ browser }) => {
  test.setTimeout(90_000);
  const author = await registered(browser), guest = await (await browser.newContext()).newPage();
  const mine = async () => (await (await author.request.get('/api/web/bootstrap')).json()).posts.filter((post: { mine: boolean }) => post.mine);
  const content = author.getByLabel('Post content (required)').filter({ visible: true }), publish = author.getByRole('button', { name: 'Publish post' });
  const open = async () => { await author.goto('/community/create'); await expect(content).toHaveValue(''); };
  const unique = randomUUID().slice(0, 8);
  const long = (length: number) => (`${length} ${unique} ` + 'a'.repeat(length)).slice(0, length);
  let published = 0;
  for (const text of ['', '   ', long(5001)]) {
    await open();
    await content.fill(text);
    await publish.click();
    await expect(author.getByText('Write between 1 and 5,000 characters.')).toBeVisible();
    await expect(author).toHaveURL(/\/community\/create$/);
    await expect(content).toHaveValue(text);
    expect(await mine()).toHaveLength(0);
  }
  for (const text of ['x', '  xy  ', long(4999), long(5000)]) {
    await open();
    await content.fill(text);
    await publish.click();
    await expect(author.getByText('Story published.')).toBeVisible();
    published += 1;
    const [post] = await mine();
    expect(post).toMatchObject({ body: text.trim(), status: 'Approved' });
    expect(await mine()).toHaveLength(published);
    await expect(author).toHaveURL(new RegExp(`/community/${post.id}$`));
    await guest.goto('/community');
    const card = guest.getByRole('article').filter({ has: guest.locator(`a.rb-card-title[href="/community/${post.id}"]`) });
    if (text.length > 220) await card.getByText('Continue reading').click();
    await expect(card.getByText(text.trim(), { exact: true }).last()).toBeVisible();
    await card.locator('a.rb-card-title').click();
    await expect(guest).toHaveURL(new RegExp(`/community/${post.id}$`));
    await expect(guest.locator('p.rb-story').filter({ visible: true }).last()).toHaveText(text.trim());
  }
});

test('TC-F02-09: the author edits, cancels and deletes a post; the edited post stays public', async ({ browser }) => {
  const before = `School supplies ${randomUUID().slice(0, 8)}`, after = `Updated supplies ${randomUUID().slice(0, 8)}`;
  const author = await registered(browser), guest = await (await browser.newContext()).newPage();
  const id = await publicPost(author, before);
  const dialog = author.getByRole('dialog');
  const guestSees = async (text: string) => { await guest.goto(`/community/${id}`); await expect(guest.locator('p.rb-story')).toHaveText(text); };
  await author.goto(`/community/${id}`);
  await author.getByRole('button', { name: 'Edit story' }).click();
  await author.getByLabel('Post text').fill('Not saved');
  await dialog.getByRole('button', { name: /^Close/ }).click();
  await expect(dialog).toHaveCount(0);
  await guestSees(before);
  await author.getByRole('button', { name: 'Edit story' }).click();
  await expect(author.getByLabel('Post text')).toHaveValue(before);
  await author.getByLabel('Post text').fill(after);
  await author.getByRole('button', { name: 'Save changes' }).click();
  await expect(author.getByText('Story updated.')).toBeVisible();
  await expect(author.locator('p.rb-story')).toHaveText(after);
  await guestSees(after);
  await expect(guest.getByRole('heading', { name: after, level: 1 })).toBeVisible();
  await guest.goto('/community');
  await expect(guest.locator(`a.rb-card-title[href="/community/${id}"]`)).toHaveText(after);
  const mine = (await (await author.request.get('/api/web/bootstrap')).json()).posts.filter((post: { mine: boolean }) => post.mine);
  expect(mine).toHaveLength(1);
  await author.getByRole('button', { name: 'Delete story' }).click();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await guestSees(after);
  await author.getByRole('button', { name: 'Delete story' }).click();
  await dialog.getByRole('button', { name: 'Confirm' }).click();
  await expect(dialog).toHaveCount(0);
  await guest.goto('/community');
  await expect(guest.getByRole('heading', { name: 'Latest stories' })).toBeVisible();
  await expect(guest.locator(`a.rb-card-title[href="/community/${id}"]`)).toHaveCount(0);
  await author.goto(`/community/search?q=${encodeURIComponent(after)}`);
  await expect(author.getByRole('heading', { name: 'No stories found' })).toBeVisible();
  await guest.goto(`/community/${id}`);
  await expect(guest.getByRole('heading', { name: 'This item is unavailable' })).toBeVisible();
});

test('TC-F04-15: a report needs a reason of 1 to 500 characters and reaches the administrator', async ({ browser }) => {
  const author = await registered(browser), reader = await registered(browser), admin = await administrator(browser);
  const reports = async (id: string) => {
    const answer = await admin.get(`/api/admin/reports/${id}`);
    return answer.ok() ? (await answer.json()).reports : [];
  };
  const dialog = reader.getByRole('dialog'), reason = dialog.getByLabel('Reason'), send = dialog.getByRole('button', { name: 'Send report' });
  const open = async (id: string) => { await reader.goto(`/community/${id}`); await reader.getByRole('button', { name: 'Report', exact: true }).click(); };
  const refused = await publicPost(author, `Post 7 ${randomUUID()}`);
  await open(refused);
  await expect(send).toBeDisabled();
  for (const text of ['', '   ', 'x'.repeat(501)]) {
    await reason.fill('valid');
    await expect(send).toBeEnabled();
    await reason.fill(text);
    await expect(dialog.getByText('Write a reason of up to 500 characters.')).toBeVisible();
    await expect(send).toBeDisabled();
  }
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toHaveCount(0);
  expect(await reports(refused)).toHaveLength(0);
  for (const length of [1, 499, 500]) {
    const id = await publicPost(author, `Post ${length} ${randomUUID()}`);
    await open(id);
    await expect(reason).toHaveValue('');
    await reason.fill('r'.repeat(length));
    await send.click();
    await expect(reader.getByText('Report sent. The administrators will review this post.')).toBeVisible();
    expect(await reports(id)).toMatchObject([{ reason: 'r'.repeat(length) }]);
  }
});

test('TC-F04-16: a guest and the author see no Report button; a second report is refused', async ({ browser }) => {
  const author = await registered(browser), reader = await registered(browser), guest = await (await browser.newContext()).newPage();
  const id = await publicPost(author, `Reported once ${randomUUID()}`);
  for (const page of [guest, author]) {
    await page.goto(`/community/${id}`);
    await expect(page.getByRole('button', { name: 'Share' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Report', exact: true })).toHaveCount(0);
  }
  expect((await guest.request.post(`/api/web/posts/${id}/report`, { data: { reason: 'Guest' } })).status()).toBe(401);
  expect((await author.request.post(`/api/web/posts/${id}/report`, { data: { reason: 'Own' } })).status()).toBe(403);
  expect((await reader.request.post(`/api/web/posts/${id}/report`, { data: { reason: 'First' } })).status()).toBe(201);
  expect((await reader.request.post(`/api/web/posts/${id}/report`, { data: { reason: 'Second' } })).status()).toBe(409);
  await reader.goto(`/community/${id}`);
  await reader.getByRole('button', { name: 'Report', exact: true }).click();
  await expect(reader.getByText('You have already reported this post.')).toBeVisible();
});

test('TC-F02-08: a guest who selects Share is asked to log in', async ({ browser }) => {
  const id = await publicPost(await registered(browser), `Shared ${randomUUID()}`), guest = await (await browser.newContext()).newPage();
  await guest.goto(`/community/${id}`);
  await guest.getByRole('button', { name: 'Share' }).click();
  await expect(guest.getByRole('dialog').getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect(guest.getByRole('button', { name: 'Copy link' })).toHaveCount(0);
});

test('TC-F02-06: an empty comment shows the validation error and stores nothing', async ({ browser }) => {
  const id = await publicPost(await registered(browser), `Comments ${randomUUID()}`), reader = await registered(browser);
  await reader.goto(`/community/${id}`);
  for (const text of ['', '   ']) {
    await reader.getByLabel(/^Comment as/).fill(text);
    await reader.getByRole('button', { name: 'Post comment' }).click();
    await expect(reader.getByText('Enter between 1 and 1,000 characters.')).toBeVisible();
    await reader.getByRole('button', { name: 'Dismiss message' }).click();
  }
  await expect(reader.getByText('Join the conversation (0)')).toBeVisible();
});

test('TC-F02-14: a failed search shows an error and no old results', async ({ browser }) => {
  await publicPost(await registered(browser), `Failing search ${randomUUID()}`);
  const page = await registered(browser);
  await page.goto('/community');
  await page.getByLabel('Search stories').fill('Failing');
  await page.route('**/api/web/bootstrap', (route) => route.fulfill({ status: 500, json: { message: 'Something went wrong.' } }));
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.getByText('The search could not be completed. Please try again.')).toBeVisible();
  await expect(page).toHaveURL(/\/community$/);
  await page.unroute('**/api/web/bootstrap');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page).toHaveURL(/\/community\/search\?q=Failing$/);
});

test('TC-F04-18: opening the report of a deleted post tells the administrator and dismisses the report', async ({ browser }) => {
  const author = await registered(browser), reader = await registered(browser), text = `Deleted later ${randomUUID()}`, id = await publicPost(author, text);
  expect((await reader.request.post(`/api/web/posts/${id}/report`, { data: { reason: 'Check this' } })).status()).toBe(201);
  expect((await author.request.delete(`/api/web/posts/${id}`)).ok()).toBeTruthy();
  const admin = await (await browser.newContext()).newPage();
  expect((await admin.request.post('/api/auth/login', { data: { email: bootstrapAdmin.email, password: bootstrapAdmin.password } })).ok()).toBeTruthy();
  await admin.goto(`/community/${id}`);
  await expect(admin.getByText('This item is unavailable')).toBeVisible();
  await admin.goto('/admin/reports');
  await admin.getByRole('row').filter({ hasText: text }).getByRole('link', { name: 'Review' }).click();
  await expect(admin.getByText('This reported post is unavailable or has already been reviewed.')).toBeVisible();
  await expect(admin).toHaveURL(/\/admin\/reports$/);
  await expect(admin.getByText(text)).toHaveCount(0);
});

test('comment replies persist, collapse, and keep one reaction per reader', async ({ browser }) => {
  const author = await registered(browser), reader = await registered(browser);
  const post = await publicPost(author, 'Thread test'), other = await publicPost(author, 'Other post');
  const endpoint = '/api/web/posts/' + post + '/comments';
  const created = await author.request.post(endpoint, { data: { body: 'Original comment' } });
  expect(created.status()).toBe(201);
  const parentId = (await created.json()).comments[0].id;
  const wrong = '/api/web/posts/' + other + '/comments';
  expect((await reader.request.post(wrong, { data: { body: 'Wrong thread', parentId } })).status()).toBe(404);
  expect((await reader.request.put(wrong + '/' + parentId + '/reaction', { data: { type: 'LIKE' } })).status()).toBe(404);
  for (const body of ['First reply', 'Second reply']) {
    expect((await reader.request.post(endpoint, { data: { body, parentId } })).status()).toBe(201);
  }
  await reader.goto('/community/' + post);
  const root = reader.locator('.fm-comments > .fm-thread > .fm-comment-row');
  const composer = reader.locator('.fm-comments textarea');
  await composer.fill('Unsent comment');
  await root.getByRole('button', { name: 'Reply', exact: true }).click();
  await expect(composer).toHaveCount(1);
  await expect(composer).toHaveValue('');
  await composer.fill('Third reply');
  await reader.getByText('Post reply').click();
  await expect(composer).toHaveValue('Unsent comment');
  await expect(reader.getByText('Third reply')).toBeVisible();
  await expect(reader.getByText('First reply')).toHaveCount(0);
  await reader.getByText('View 1 earlier reply').click();
  await expect(reader.getByText('First reply')).toBeVisible();
  await reader.getByText('Collapse replies').click();
  const second = reader.locator('.fm-comment-row').filter({ hasText: 'Second reply' });
  await second.getByRole('button', { name: 'Reply', exact: true }).click();
  await composer.fill('Nested response');
  await reader.getByText('Post reply').click();
  const nested = reader.locator('.fm-responses .fm-responses .fm-comment-row').filter({ hasText: 'Nested response' });
  await expect(nested).toBeVisible();
  for (const width of [1280, 390]) {
    await reader.setViewportSize({ width, height: 850 });
    const x = await Promise.all([root, second, nested].map(row => row.evaluate(el => el.getBoundingClientRect().left)));
    expect(x[1]).toBeGreaterThan(x[0]);
    expect(x[2]).toBeGreaterThan(x[1]);
    expect(await reader.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  const love = root.getByRole('button', { name: 'Love' });
  await love.click();
  await expect(love).toHaveAttribute('aria-pressed','true');
  await reader.reload();
  await expect(love).toHaveAttribute('aria-pressed','true');
  const like = root.getByRole('button', { name: 'Like' });
  await like.click();
  await expect(like).toHaveAttribute('aria-pressed','true');
  await expect(root.getByText('1 reaction')).toBeVisible();
  await like.click();
  await expect(root.getByText('1 reaction')).toHaveCount(0);
});

test('My posts shows only the signed-in author and the current moderation status', async ({ browser, page }) => {
  expect((await page.request.get('/api/web/posts/mine')).status()).toBe(401);
  await page.goto('/my-posts');
  await expect(page.getByRole('heading', { name: 'Sign in to continue.' })).toBeVisible();
  const author = await registered(browser), reader = await registered(browser), admin = await administrator(browser);
  const title = 'Published ' + randomUUID();
  const id = await publicPost(author, title);
  const other = 'Other ' + randomUUID();
  await publicPost(reader, other);
  for (const action of ['hide', 'remove']) {
    const target = await publicPost(author, 'Moderated ' + action);
    expect((await reader.request.post('/api/web/posts/' + target + '/report', { data: { reason: 'Other' } })).ok()).toBeTruthy();
    expect((await admin.post('/api/web/posts/' + target + '/moderate', { data: { action } })).ok()).toBeTruthy();
  }
  const deleted = await publicPost(author, 'Deleted story');
  expect((await author.request.delete('/api/web/posts/' + deleted)).ok()).toBeTruthy();
  await author.goto('/community');
  await author.getByRole('button', { name: 'Forum', exact: true }).click();
  await author.getByRole('link', { name: /^My posts/ }).click();
  await expect(author).toHaveURL(/\/my-posts$/);
  const mine = await (await author.request.get('/api/web/posts/mine')).json();
  expect(mine).toHaveLength(3);
  expect(mine.map((post: { title: string }) => post.title)).not.toContain(other);
  const rows = author.getByRole('article');
  await expect(rows).toHaveCount(3);
  await expect(rows.filter({ hasText: other })).toHaveCount(0);
  await expect(rows.filter({ hasText: 'Moderated hide' })).toContainText('Hidden');
  await expect(rows.filter({ hasText: 'Moderated remove' })).toContainText('Removed');
  await author.getByRole('combobox', { name: 'Status' }).selectOption('Published');
  await expect(rows).toHaveCount(1);
  await author.getByRole('link', { name: title }).click();
  await expect(author).toHaveURL(new RegExp('/community/' + id + '$'));
});
