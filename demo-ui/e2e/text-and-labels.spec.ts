import { test, expect, type Page } from '@playwright/test';

// NFR-06 and NFR-07: no broken words, visible field labels and focus after a dialog. Only the bootstrap response is stubbed.
const campaign = {
  id: '22222222-2222-4222-8222-222222222222', ownerId: 'u2', organizer: 'Minh Anh', category: 'Health', title: 'Community kitchen for local workers',
  summary: 'A short summary', story: 'The story', goal: 120000000, raised: 12500000, donors: 1, days: 10, endDate: '2099-01-09', status: 'Pending', reviewReason: '',
};
const decided = { ...campaign, id: '55555555-5555-4555-8555-555555555555', title: 'Warm meals', status: 'Rejected', reviewReason: 'The transparency documents are missing.' };
const open = { ...campaign, id: '66666666-6666-4666-8666-666666666666', title: 'Clean water', status: 'Approved' };
const post = {
  id: '44444444-4444-4444-8444-444444444444', ownerId: 'u2', mine: false, author: 'Community Donor', title: 'Buy now', body: 'Buy now',
  date: '2026-12-01T03:00:00.000Z', reactions: 0, comments: [], hidden: false, reported: false, openReport: true, reportReason: 'Fictional report for the review queue. '.repeat(10) + 'x'.repeat(120), status: 'Approved', image: '',
};
const stub = (page: Page) => page.route('**/api/web/bootstrap', route => route.fulfill({ json: {
  account: { id: 'u1', loggedIn: true, name: 'Admin', email: 'u1@impacthub.test', role: 'Admin', roles: ['DONOR', 'ORGANIZER', 'ADMIN'], bio: '' },
  campaigns: [decided, open, campaign], posts: [post], balance: 2500000,
  donations: [{ id: 'd1', campaign: campaign.id, campaignTitle: campaign.title, amount: 2000000, date: '2026-12-23T12:17:54.077Z', method: 'DEMO_WALLET' }],
  members: [{ id: 'u4', name: 'Long Address', email: 'a.very.long.address.of.a.test.account.12345@impacthub.test', role: 'Donor', roles: ['DONOR'] }, { id: 'u3', name: 'Olivia Bennett', email: 'olivia.bennett@impacthub.test', role: 'Organizer', roles: ['DONOR', 'ORGANIZER', 'VOLUNTEER'] }],
} }));

/** Words that continue on the next line without a hyphen, and tables that scroll sideways. */
const problems = (page: Page) => page.evaluate(() => {
  const found: string[] = [], walker = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT), range = document.createRange();
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) for (const word of node.data.matchAll(/\S+/g)) {
    let top: number | undefined;
    for (let i = 0; i < word[0].length; i++) {
      range.setStart(node, word.index + i); range.setEnd(node, word.index + i + 1);
      const box = range.getClientRects()[0]; if (!box?.width || word[0].length > 40) continue;
      if (top !== undefined && box.top - top > box.height / 2 && !/[-/]/.test(word[0][i - 1])) { found.push(word[0].slice(0, i) + '|' + word[0].slice(i)); break; }
      top = box.top;
    }
  }
  for (const box of document.querySelectorAll('.rb-table-wrap')) if (box.scrollWidth > box.clientWidth + 1) found.push('table scrolls sideways');
  return found;
});

for (const path of ['/admin/reports', '/admin/campaigns?status=All', '/admin/users', '/donations', `/campaigns/${open.id}/progress`])
  test(`${path} breaks no word and needs no sideways scrolling`, async ({ page }) => {
    await stub(page);
    await page.goto(path);
    await expect(page.locator('.rb-table, .rb-stat').last()).toBeVisible();
    for (const width of [1440, 1230, 1100, 1024, 768, 360]) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(() => problems(page), { message: `width ${width}` }).toEqual([]);
    }
  });

test('My donations shows the time of a donation in Vietnam', async ({ page }) => {
  await stub(page);
  await page.goto('/donations');
  await expect(page.getByRole('row').filter({ hasText: campaign.title })).toContainText('23 Dec 2026, 19:17');
});

test('the forum fields have visible labels', async ({ page }) => {
  await stub(page);
  for (const [path, labels] of [
    ['/community/create', ['Post title (optional)', 'Post content (required)']],
    ['/community', ['Search stories', 'Sort by']],
    ['/community/' + post.id, ['Comment as Admin']],
  ] as const) {
    await page.goto(path);
    for (const label of labels) {
      await expect(page.getByText(label, { exact: true })).toBeVisible();
      await expect(page.getByLabel(label, { exact: true })).toBeVisible();
    }
  }
});

test('the focus returns to the button that opened a dialog', async ({ page }) => {
  await stub(page);
  await page.goto('/community/' + post.id);
  for (const name of ['Report', 'Share']) {
    const button = page.locator('article').getByRole('button', { name, exact: true });
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(button).toBeFocused();
  }
});

test('the focus returns to Review after the review of a filtered list is closed', async ({ page }) => {
  await stub(page);
  await page.goto('/admin/campaigns?status=All');
  const button = page.getByRole('row').filter({ hasText: campaign.title }).getByRole('button', { name: 'Review' });
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toContainText('A short summary');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(button).toBeFocused();
});
