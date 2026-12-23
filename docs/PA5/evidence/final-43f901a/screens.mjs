// Actions and readings on the ImpactHub screens, shared by the cases.
import { day, file, sleep } from './harness.mjs';

export const ORG = 'organizer@impacthub.test', ADMIN = 'admin@impacthub.test', DONOR = 'donor@impacthub.test';
export const SEND = 'Send for review', SAVE = 'Save draft';
// Messages of PA3 Table 6.2.3 (screen Create Campaign).
export const MSG = {
  title: 'Enter a title of up to 150 characters.',
  summary: 'Write a summary of up to 200 characters.',
  story: 'Tell donors what the campaign is for.',
  cover: 'Choose a PNG or JPG cover image.',
  goal: 'Enter a goal greater than 0 VND.',
  end: 'Choose an end date after today.',
};
const FIELDS = { title: ['Campaign title *', 1], summary: ['Short summary *', 1], story: ['Your story *', 2], cover: ['Cover image *', 2], goal: ['Fundraising goal (VND) *', 3], end: ['End date *', 3] };

export const button = (page, name) => page.getByRole('button', { name, exact: true });
// Not exact: the text of a filled textarea is part of its label.
export const field = (page, key) => page.getByLabel(FIELDS[key][0]);
export const valid = (changes = {}) => ({
  title: 'Clean water for Lao Cai schools', summary: 'Water filters for three primary schools in Lao Cai.',
  story: 'Three schools have no safe drinking water. The funds buy filters and one year of maintenance.',
  cover: file('B.jpg'), goal: '50000000', end: day(30), ...changes,
});

/** Text of the screen; a review page is a dialog above the queue. */
export const text = async (page) => (await page.getByRole('dialog').count()) ? page.getByRole('dialog').first().innerText() : page.locator('main.rb-main').innerText();
export async function settle(page) {
  await page.waitForFunction(() => { const main = document.querySelector('main.rb-main'); return main && !/^\s*Loading/.test(main.innerText) && main.innerText.trim().length > 5; });
  await sleep(250);
}
export async function open(page, url) { await page.goto(url); await settle(page); }

/** Does `action` and returns the message shown after it (the toast, or the heading of the submission screen). */
export async function act(page, action) {
  const toast = page.locator('.rb-toast');
  if (await toast.count()) await toast.getByRole('button').click().catch(() => {});
  await sleep(60);
  await action();
  const message = toast.or(page.getByRole('heading', { name: SUBMITTED })).first();
  try { await message.waitFor({ timeout: 30000 }); return (await message.innerText()).trim(); } catch { return ''; }
}
export const SUBMITTED = 'Campaign submitted for approval';
/** True if the submission screen (SCR-02_UC-10_Submit_Campaign_for_Approval) is shown. */
export const submissionScreen = async (page) => await page.getByRole('heading', { name: SUBMITTED }).count() > 0;

/** My campaigns: title, status, text and how each action is offered. */
export async function own(page) {
  await open(page, '/my-campaigns');
  return page.locator('article.rb-own-item').evaluateAll((items) => items.map((item) => {
    const state = (name) => { const b = [...item.querySelectorAll('button')].find((x) => x.textContent === name); return !b ? 'not offered' : b.disabled ? 'shown but disabled' : 'offered'; };
    return { title: item.querySelector('.rb-card-title').textContent, status: (item.innerText.match(/^(Draft|Pending|Approved|Rejected|Closed)$/m) || [])[1], text: item.innerText.replace(/\s+/g, ' '), Edit: state('Edit'), Close: state('Close') };
  }));
}
export const mine = async (page, title) => (await own(page)).find((item) => item.title === title);
export const item = (page, title) => page.locator('article.rb-own-item').filter({ hasText: title });
export async function publicTitles(page) {
  await open(page, '/campaigns');
  const more = button(page, 'Load more campaigns');
  if (await more.count()) { await more.click(); await sleep(300); }
  return page.locator('.rb-grid .rb-card-title, .rb-grid h3').allInnerTexts();
}

/** Data the API returns to this user. */
export const boot = async (page) => (await page.request.get('/api/web/bootstrap')).json();
export const stored = async (page, title) => (await boot(page)).campaigns.find((item) => item.title === title);
export async function api(page, method, url, data) {
  const answer = await page.request.fetch('/api' + url, { method, data });
  let body = {};
  try { body = await answer.json(); } catch { /* no JSON body */ }
  return { status: answer.status(), message: body.message || '', body };
}
/** Decisions recorded for a campaign; `admin` must be logged in as an administrator. */
export const reviews = async (admin, id) => (await api(admin, 'GET', '/admin/campaigns/' + id)).body.reviews;

const onStep = (page, step) => page.getByText(`Step ${step} of 3`).waitFor({ timeout: 5000 }).then(() => true, () => false);
const toastText = async (page) => (await page.locator('.rb-toast').innerText().catch(() => '')).trim();
async function next(page, step) {
  await button(page, 'Continue').click();
  return await onStep(page, step) ? null : (await toastText(page)) || '(the form stays on step ' + (step - 1) + ' without a message)';
}
/** Fills the campaign form from step 1; keys that are absent are left unchanged. Returns the message after `final`, or the one that stops the form earlier. */
export async function fill(page, values, final) {
  await field(page, 'title').waitFor();
  if (values.title !== undefined) await field(page, 'title').fill(values.title);
  if (values.summary !== undefined) await field(page, 'summary').fill(values.summary);
  if (values.firstStepOnly) return act(page, () => button(page, final).click());
  let stopped = await next(page, 2);
  if (stopped) return stopped;
  if (values.story !== undefined) await field(page, 'story').fill(values.story);
  if (values.cover) {
    await page.locator('input[type=file]').setInputFiles(values.cover);
    const refused = await coverError(page);
    if (refused) return refused;
  }
  stopped = await next(page, 3);
  if (stopped) return stopped;
  if (values.goal !== undefined) { await field(page, 'goal').fill(''); await field(page, 'goal').pressSequentially(values.goal); }
  if (values.end !== undefined) await field(page, 'end').fill(values.end);
  return final ? act(page, () => button(page, final).click()) : '';
}
async function coverError(page) {
  for (let i = 0; i < 30; i++) {
    const error = await fieldError(page, 'cover') || await toastText(page);
    if (/attached/.test(error)) return '';
    if (error) return error;
    await sleep(100);
  }
  return '';
}
export async function create(page, values, final) { await open(page, '/campaigns/create'); return fill(page, values, final); }
export async function edit(page, title) {
  await open(page, '/my-campaigns');
  await item(page, title).getByRole('button', { name: 'Edit', exact: true }).click();
  await page.waitForURL(/campaigns\/create/);
  await field(page, 'title').waitFor();
}
/** True while the campaign form is open; the submission screen has the same address. */
export const formOpen = async (page) => /campaigns\/create/.test(page.url()) && !await submissionScreen(page);

/** The error shown at a field of the visible step: the element that describes the control. */
async function fieldError(page, key) {
  return field(page, key).evaluate((control) => (control.getAttribute('aria-describedby') || '').split(' ').map((id) => document.getElementById(id)).filter((x) => x?.matches('.rb-field-error')).map((x) => x.innerText.trim()).join(' '));
}
/** Reads the three steps of a refused form: the errors at the fields and the values that were kept. */
export async function read(page) {
  const errors = {}, values = {};
  while (await button(page, 'Back').count()) { await button(page, 'Back').click(); await sleep(80); }
  for (let step = 1; step <= 3; step++) {
    if (step > 1 && await next(page, step)) break;
    for (const key in FIELDS) {
      if (FIELDS[key][1] !== step) continue;
      const error = await fieldError(page, key);
      if (error) errors[key] = error;
      values[key] = key === 'cover' ? await page.getByText('Image selected', { exact: true }).count() > 0 : await field(page, key).inputValue();
    }
  }
  return { errors, values };
}

export async function review(page, title) {
  await open(page, '/admin/campaigns');
  await page.getByRole('row').filter({ hasText: title }).getByRole('button', { name: 'Review' }).click();
  await button(page, 'Confirm decision').waitFor();
}
/** Chooses an outcome and confirms it. Returns the message, or '' if Confirm decision is disabled. */
export async function decide(page, outcome, reason) {
  await button(page, outcome + ' campaign').click();
  if (reason !== undefined) await page.getByLabel('Reason for rejection *').fill(reason);
  if (await button(page, 'Confirm decision').isDisabled()) return '';
  return act(page, () => button(page, 'Confirm decision').click());
}
