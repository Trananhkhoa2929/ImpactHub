import { test, expect, type Page } from '@playwright/test';

// UC-10, UC-11 (TC-F03-01, 03, 07, 14, 17, 19, 21): the bootstrap response and the save request are stubbed.
const campaign = {
  ownerId: 'u1', organizer: 'Olivia Bennett', category: 'Health', title: 'Clean water', summary: 'Water filters', story: 'Three schools have no safe water.',
  goal: 60000000, raised: 500000, donors: 1, days: 10, endDate: '2099-01-09', reviewReason: '',
};
const statuses = ['Draft', 'Pending', 'Approved', 'Rejected', 'Closed'];
const messages = {
  title: 'Enter a title of up to 150 characters.', summary: 'Write a summary of up to 200 characters.', story: 'Tell donors what the campaign is for.',
  cover: 'Choose a PNG or JPG cover image.', goalAmount: 'Enter a goal greater than 0 VND.', deadline: 'Choose an end date after today.',
};
const general = 'Some campaign information is missing or invalid. Correct the fields below.';

async function stub(page: Page, campaigns: object[]) {
  await page.route('**/api/web/bootstrap', route => route.fulfill({ json: {
    account: { id: 'u1', loggedIn: true, name: 'Olivia Bennett', email: 'u1@impacthub.test', role: 'Organizer', roles: ['DONOR', 'ORGANIZER'], bio: '' },
    campaigns, posts: [], donations: [], members: [], balance: 0,
  } }));
}

test('My campaigns offers only the actions of the status and shows the goal and the end date', async ({ page }) => {
  await stub(page, statuses.map((status, i) => ({ ...campaign, id: 'c' + i, title: status + ' campaign', status })));
  await page.goto('/my-campaigns');
  const offered: Record<string, string[]> = { Draft: ['Edit'], Pending: [], Approved: ['Edit', 'Close'], Rejected: ['Edit'], Closed: [] };
  for (const status of statuses) {
    const item = page.getByRole('article').filter({ hasText: status + ' campaign' });
    await expect(item).toContainText(/500\.000\s₫ raised of 60\.000\.000\s₫/);
    await expect(item).toContainText('End date: 9 Jan 2099');
    expect(await item.getByRole('button').allInnerTexts()).toEqual(offered[status]);
  }
});

test('a refused form shows every error at its field and keeps the values', async ({ page }) => {
  await stub(page, []);
  await page.route('**/api/web/campaigns', route => route.fulfill({ status: 400, json: { message: general, code: 'VALIDATION', fields: messages } }));
  await page.goto('/campaigns/create');
  await page.getByLabel('Short summary *').fill('Kept summary');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Send for review' }).click();

  // The form opens the first step that has an error.
  await expect(page.getByText('Step 1 of 3')).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: general })).toBeVisible();
  const title = page.getByLabel('Campaign title *');
  await expect(title).toHaveAccessibleDescription(messages.title);
  await expect(title).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel('Short summary *')).toHaveValue('Kept summary');
  await title.pressSequentially('New');
  await expect(title).toBeFocused();
  await expect(title).toHaveValue('New');
  await expect(page.getByText(messages.title)).toHaveCount(0);
  await expect(page.getByLabel('Short summary *')).toHaveAccessibleDescription(messages.summary);

  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByLabel('Your story *')).toHaveAccessibleDescription(messages.story);
  await expect(page.getByText(messages.cover)).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByLabel('Fundraising goal (VND) *')).toHaveAccessibleDescription(messages.goalAmount);
  await expect(page.getByLabel('End date *')).toHaveAccessibleDescription(messages.deadline);
});

test('a cover of another type is refused at the field', async ({ page }) => {
  await stub(page, []);
  await page.goto('/campaigns/create');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Cover image *').setInputFiles({ name: 'cover.gif', mimeType: 'image/gif', buffer: Buffer.from('GIF89a') });
  await expect(page.getByText(messages.cover)).toBeVisible();
  await expect(page.getByText('No image selected')).toBeVisible();
});

test('the submission screen shows the submitted campaign', async ({ page }) => {
  const campaigns: object[] = [];
  await stub(page, campaigns);
  await page.route('**/api/web/campaigns', route => {
    campaigns.push({ ...campaign, id: 'new', raised: 0, status: 'Pending' });
    return route.fulfill({ status: 201, json: { id: 'new', status: 'PENDING_APPROVAL' } });
  });
  await page.goto('/campaigns/create');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Send for review' }).click();
  await expect(page.getByRole('heading', { name: 'Campaign submitted for approval' })).toBeVisible();
  const main = page.getByRole('main');
  for (const text of ['Clean water', 'Water filters', 'Three schools have no safe water.', '9 Jan 2099', 'Pending Approval']) await expect(main).toContainText(text);
  await page.getByRole('link', { name: 'Go to My campaigns' }).click();
  await expect(page).toHaveURL(/\/my-campaigns$/);

  // Next.js keeps the page that was left; the form must be empty and open at step 1.
  await page.getByRole('button', { name: 'Start a campaign' }).click();
  await expect(page.getByText('Step 1 of 3')).toBeVisible();
  await expect(page.getByLabel('Campaign title *')).toHaveValue('');
});

test('leaving an edit without saving does not turn the next new campaign into that edit', async ({ page }) => {
  await stub(page, [{ ...campaign, id: 'c1', status: 'Draft' }]);
  await page.goto('/my-campaigns');
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Edit your fundraiser' })).toBeVisible();
  await expect(page.getByLabel('Campaign title *')).toHaveValue('Clean water');
  await page.getByRole('main').getByRole('link', { name: 'My campaigns' }).click();
  await page.getByRole('button', { name: 'Start a campaign' }).click();
  await expect(page.getByRole('heading', { name: 'Bring your cause to life.' })).toBeVisible();
  await expect(page.getByLabel('Campaign title *')).toHaveValue('');
});
