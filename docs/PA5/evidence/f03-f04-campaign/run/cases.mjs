// The 49 campaign cases of PA4 (TC-F03-01 to 35, TC-F04-01 to 14). `source` names the part of PA4 (and the PA3 table it
// refers to) that gives the expected result. The app shows the PA4 statuses Pending Approval and Approved/Active as
// "Pending" and "Approved", as the Figma badges do.
import fs from 'node:fs';
import { day, file, sleep } from './harness.mjs';
import { ADMIN, DONOR, MSG, ORG, SAVE, SEND, act, api, boot, button, create, decide, edit, field, fill, formOpen, item, mine, open, own, publicTitles, read, review, reviews, settle, stored, submissionScreen, text, valid } from './screens.mjs';

const SCHOOL = 'School supplies for rural students', FLOOD = 'Emergency relief for flood victims', WINTER = 'Warm winter for highland children';
const MEALS = 'Warm meals for children', HA_GIANG = 'Clean water for Ha Giang schools', NEW = valid().title;
const READY = 'Fixture ready draft', CLOSED = 'Fixture closed campaign', SECOND = 'Fixture second active';
const CHANGED = 'This campaign has changed. Refresh the page to see its current status.';
const REASON_HINT = 'Explain what must be corrected before resubmission.';
const NAMES = { title: 'title', summary: 'short summary', story: 'story', cover: 'cover', goal: 'goal', end: 'end date' };
const shown = (date) => new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'));
const list = (keys) => keys.map((key) => NAMES[key]).join(', ');

/** The form is refused: the PA3 error is at every field of `keys` and at no other field, and `values` are kept. */
async function refusedAtFields(e, page, name, keys, message, values) {
  const stayed = await formOpen(page);
  await e.shot(page);
  const { errors, values: kept } = stayed ? await read(page) : { errors: {}, values: {} };
  const right = keys.every((key) => errors[key] === MSG[key]) && Object.keys(errors).length === keys.length;
  e.check(stayed && right, `${name}: refused; the ${list(keys)} ${keys.length > 1 ? 'fields show' : 'field shows'} ${keys.map((key) => `“${MSG[key]}”`).join(' ')}`,
    stayed && right ? undefined : !stayed ? `${name}: NOT refused: “${message}”` : `${name}: refused, but ${Object.keys(errors).length ? 'the errors at the fields are ' + JSON.stringify(errors) : 'no field shows an error'}; only the message “${message}” appears.`);
  if (values && right) {
    const lost = Object.keys(values).filter((key) => key === 'cover' ? Boolean(values.cover) !== kept.cover : values[key] !== undefined && kept[key] !== values[key]);
    e.check(!lost.length, `${name}: the entered values are kept.`, lost.length ? `${name}: lost ${list(lost)}.` : undefined);
  }
}
async function noReview(e, admin, title, step) {
  const n = (await reviews(admin, (await stored(admin, title)).id)).length;
  e.check(n === 0, `${step}: no review is recorded.`, n ? `${step}: ${n} review(s) recorded.` : undefined);
}
const body = (c, changes = {}) => ({ title: c.title, summary: c.summary, story: c.story, goal: c.goal, endDate: c.endDate, category: c.category, image: c.image, status: 'Pending', ...changes });
const offered = (c) => `Edit ${c.Edit}, Close ${c.Close}`;

export const cases = {
  'TC-F03-30': { source: 'PA4 Table 3.1.3 (campaign status); FR-04.3', run: async (e) => {
    const admin = await e.user(ADMIN), guest = await e.user();
    const all = (await boot(admin)).campaigns, titles = await publicTitles(guest);
    await e.shot(guest, true);
    const isPublic = (c) => ['Approved', 'Closed'].includes(c.status), yes = all.filter(isPublic), no = all.filter((c) => !isPublic(c));
    const missing = yes.filter((c) => !titles.includes(c.title)), leaked = no.filter((c) => titles.includes(c.title));
    e.check(!missing.length, `All ${yes.length} Approved and Closed campaigns are listed.`, missing.length ? 'Missing: ' + missing.map((c) => c.title) : undefined);
    e.check(!leaked.length, `None of the ${no.length} Draft, Pending and Rejected campaigns is listed.`, leaked.length ? 'Listed: ' + leaked.map((c) => c.title) : undefined);
  } },
  'TC-F03-31': { source: 'PA4 title; UC-04; PA3 Table 6.2.6', run: async (e) => {
    const guest = await e.user();
    await publicTitles(guest); // opens the list and loads every campaign
    await guest.getByRole('link', { name: HA_GIANG, exact: true }).first().click();
    await guest.waitForURL(/campaigns\/[0-9a-f-]{36}/); await settle(guest);
    for (const more of await guest.locator('main.rb-main details:not([open]) > summary').all()) await more.click();
    await sleep(300);
    const page = await text(guest), c = await stored(guest, HA_GIANG);
    await e.shot(guest, true);
    for (const [name, ok] of [['title', page.includes(HA_GIANG)], ['story', /1,200 students/.test(page)], ['goal', /100[.,]000[.,]000/.test(page)], ['amount raised', /100[.,]000 ?₫/.test(page)], ['progress', /% funded/.test(page)], ['deadline', page.includes(shown(c.endDate))]])
      e.check(ok, `The ${name} is shown.`, ok ? undefined : `The ${name} is not shown.`);
  } },
  'TC-F03-32': { source: 'PA4 title; PA4 Table 4.2.11 step 4; PA3 Table 6.2.6 #3; BR-09, BR-10', run: async (e) => {
    const guest = await e.user(), { id } = await stored(guest, CLOSED);
    await open(guest, '/campaigns/' + id);
    const page = await text(guest);
    await e.shot(guest);
    e.check(/Closed/.test(page) && page.includes(CLOSED) && /raised of/.test(page), 'The campaign is shown with the status Closed and its amount raised.');
    const donate = button(guest, 'Donate now'), count = await donate.count();
    e.check(!count, 'Donate now is not shown.', count ? `Donate now is shown${await donate.isDisabled() ? ' as a disabled button' : ''}.` : undefined);
    const donor = await e.user(DONOR);
    const answer = await api(donor, 'POST', `/campaigns/${id}/donations`, { donationId: crypto.randomUUID(), amount: '10000' });
    e.check(answer.status === 409, 'A direct donation request is refused with HTTP 409.', 'A direct donation request returned HTTP ' + answer.status + '.');
  } },
  'TC-F03-33': { source: 'PA4 title; UC-04', sql: ["update campaign set status='DRAFT',closed_at=null where status in ('ACTIVE','CLOSED')"], run: async (e) => {
    const guest = await e.user();
    await open(guest, '/campaigns');
    const page = await text(guest);
    await e.shot(guest);
    e.check(/No campaigns match your search/.test(page), 'The message “No campaigns match your search” is shown.', 'Shown: ' + page.slice(0, 120));
    e.check(!/Cannot connect/.test(page), 'No error is shown.');
  } },
  'TC-F03-34': { source: 'PA4 title; UC-04 exception flow', run: async (e) => {
    const guest = await e.user();
    await e.stopApi();
    await open(guest, '/campaigns');
    const page = await text(guest);
    await e.shot(guest);
    e.check(/Cannot connect to ImpactHub/.test(page) && await button(guest, 'Retry').count(), 'Step 1: “Cannot connect to ImpactHub” with Retry is shown.', 'Step 1: ' + page.slice(0, 120));
    await e.startApi();
    await button(guest, 'Retry').click();
    await guest.locator('.rb-grid .rb-card-title').first().waitFor();
    await e.shot(guest);
    e.check((await publicTitles(guest)).includes(HA_GIANG), 'Step 3: the campaign list is shown.');
  } },
  'TC-F03-35': { source: 'PA4 Table 3.1.3 (campaign status); BR-03', run: async (e) => {
    const org = await e.user(ORG), guest = await e.user();
    for (const [title, status] of [[READY, 'Draft'], [FLOOD, 'Pending'], [MEALS, 'Rejected']]) {
      const { id } = await stored(org, title);
      await open(guest, '/campaigns/' + id);
      const page = await text(guest), answer = await api(guest, 'GET', '/campaigns/' + id);
      await e.shot(guest);
      e.check(/This item is unavailable/.test(page) && !page.includes(title) && answer.status === 404, `${status}: “This item is unavailable” is shown without campaign data; the API returns 404.`, `${status}: ${page.slice(0, 80)}; API ${answer.status}`);
    }
  } },
  'TC-F03-01': { source: 'PA4 Table 4.2.9; Table 3.2.7 R4', run: async (e) => {
    const org = await e.user(ORG), v = valid({ cover: file('size-1048576.jpg') });
    await open(org, '/my-campaigns');
    await button(org, 'Start a campaign').click();
    await org.waitForURL(/create/);
    const message = await fill(org, v, SEND), screen = await submissionScreen(org), page = await text(org);
    await e.shot(org);
    e.check(screen, 'Step 4: the submission screen (SCR-02_UC-10) is shown with the heading “Campaign submitted for approval”.', screen ? undefined : `Step 4: SCR-02_UC-10 is not shown; the app shows the message “${message}” and opens My campaigns.`);
    if (screen) e.check([v.title, v.summary, v.story, '50.000.000', shown(v.end)].every((x) => page.includes(x)), 'Step 4: the screen shows the submitted title, short summary, goal, end date and story.', 'Step 4: ' + page.slice(0, 300));
    const c = await mine(org, v.title);
    await e.shot(org);
    e.check(c?.status === 'Pending' && /\b0 ₫ raised/.test(c.text), 'Step 5: listed with the status Pending and 0 ₫ raised.', c?.status === 'Pending' ? undefined : 'Step 5: ' + JSON.stringify(c));
    e.check(c?.text.includes('50.000.000'), 'Step 5: the goal 50.000.000 ₫ is shown.', c?.text.includes('50.000.000') ? undefined : 'Step 5: the goal is not shown in My campaigns.');
    e.check(c?.text.includes(shown(v.end)), `Step 5: the end date ${shown(v.end)} is shown.`, c?.text.includes(shown(v.end)) ? undefined : 'Step 5: the end date is not shown in My campaigns.');
    const titles = await publicTitles(await e.user());
    e.check(!titles.includes(v.title), 'Step 6: not in the public list.', titles.includes(v.title) ? 'Step 6: listed publicly.' : undefined);
  } },
  'TC-F03-02': { source: 'PA4 Table 3.2.7 R1; AC-F03-09', run: async (e) => {
    const org = await e.user(ORG), title = 'Draft with title only';
    const message = await create(org, { title, firstStepOnly: true }, SAVE), c = await mine(org, title);
    await e.shot(org);
    e.check(c?.status === 'Draft', 'Step 4: listed with the status Draft.', c ? undefined : 'Step 4: not saved: ' + message);
    e.check(!(await publicTitles(await e.user())).includes(title), 'Step 5: not in the public list.');
  } },
  'TC-F03-03': { source: 'PA4 Table 3.2.7 R5, R6 (A3); PA3 Table 6.2.3 #1–#6, #8', run: async (e) => {
    const org = await e.user(ORG), before = (await own(org)).length;
    for (const [name, key, value] of [['Empty title', 'title', ''], ['Empty summary', 'summary', ''], ['Empty story', 'story', ''], ['No cover', 'cover', null], ['Empty goal', 'goal', ''], ['Empty end date', 'end', ''], ['Title of spaces', 'title', '   '], ['Summary of spaces', 'summary', '   '], ['Story of spaces', 'story', '   ']]) {
      const v = valid({ [key]: value }), message = await create(org, v, SEND);
      await refusedAtFields(e, org, name, [key], message, v);
    }
    const after = (await own(org)).length;
    e.check(after === before, 'No campaign was saved.', after === before ? undefined : `${after - before} campaign(s) saved.`);
  } },
  'TC-F03-04': { source: 'PA4 Table 3.2.7 R2, R3 (A3), note 1; PA3 Table 6.2.3 #7', run: async (e) => {
    const org = await e.user(ORG), before = (await own(org)).length;
    let v = { title: '', summary: 'A summary', firstStepOnly: true };
    await refusedAtFields(e, org, 'Step 1, no title', ['title'], await create(org, v, SAVE), { title: '', summary: 'A summary' });
    v = valid({ title: 'Goal zero draft', goal: '0' });
    await refusedAtFields(e, org, 'Step 2, goal 0', ['goal'], await create(org, v, SAVE), v);
    v = { title: 'Long summary draft', summary: 's'.repeat(201), firstStepOnly: true };
    await refusedAtFields(e, org, 'Step 3, summary of 201 characters', ['summary'], await create(org, v, SAVE), { title: v.title, summary: v.summary });
    const after = (await own(org)).length;
    e.check(after === before, 'Step 4: no campaign was saved.', after === before ? undefined : `Step 4: ${after - before} campaign(s) saved.`);
  } },
  'TC-F03-05': { source: 'PA4 Table 3.1.3 (campaign title)', run: async (e) => {
    const org = await e.user(ORG);
    for (const [name, title, ok] of [['0 characters', '', false], ['3 spaces', '   ', false], ['1 character', 'T', true], ['150 characters', 'a'.repeat(150), true], ['151 characters', 'b'.repeat(151), false]]) {
      const message = await create(org, { title, firstStepOnly: true }, SAVE);
      await e.shot(org);
      const errors = await formOpen(org) ? (await read(org)).errors : {}, saved = Boolean(title.trim()) && (await own(org)).some((c) => c.title === title);
      if (ok) e.check(saved, `${name}: saved.`, saved ? undefined : `${name}: not saved: “${message}”`);
      else e.check(!saved && /title/i.test(errors.title || message), `${name}: refused with “${errors.title || message}”`, saved ? `${name}: saved.` : undefined);
    }
  } },
  'TC-F03-06': { source: 'PA4 Table 3.1.3 (short summary)', run: async (e) => {
    const org = await e.user(ORG);
    for (const [n, ok] of [[0, true], [1, true], [200, true], [201, false]]) {
      const title = 'Summary ' + n, message = await create(org, { title, summary: 's'.repeat(n), firstStepOnly: true }, SAVE);
      await e.shot(org);
      const errors = await formOpen(org) ? (await read(org)).errors : {}, saved = (await own(org)).some((c) => c.title === title);
      if (ok) e.check(saved, `${n} character(s): draft saved.`, saved ? undefined : `${n}: not saved: “${message}”`);
      else e.check(!saved && /summary/i.test(errors.summary || message), `${n} characters: refused with “${errors.summary || message}”`, saved ? `${n}: saved.` : undefined);
    }
    const message = await create(org, valid({ summary: '' }), SEND), refused = await formOpen(org), errors = refused ? (await read(org)).errors : {};
    await e.shot(org);
    e.check(refused && /summary/i.test(errors.summary || message), `Sending with an empty summary: refused with “${errors.summary || message}”`, refused ? undefined : 'Sending with an empty summary: accepted.');
  } },
  'TC-F03-07': { source: 'PA4 Table 3.2.7 R7 (A3); Table 3.1.3 (goal); PA3 Table 6.2.3 #4', run: async (e) => {
    const org = await e.user(ORG), before = (await own(org)).length;
    for (const goal of ['0', '-1', '1.5', 'abc']) {
      const v = valid({ title: 'Goal ' + goal, goal }), message = await create(org, v, SEND);
      // A number input does not take letters, so the kept value of “abc” is empty.
      await refusedAtFields(e, org, 'Goal ' + goal, ['goal'], message, { ...v, goal: goal === 'abc' ? '' : goal });
    }
    e.check((await own(org)).length === before, 'Goals 0, -1, 1.5 and abc: nothing is saved.');
    const message = await create(org, valid({ title: 'Goal one', goal: '1' }), SEND), c = await mine(org, 'Goal one');
    await e.shot(org);
    e.check(c?.status === 'Pending', 'Goal 1: the campaign is Pending.', c ? undefined : 'Goal 1: ' + message);
  } },
  'TC-F03-08': { source: 'PA4 Table 3.1.3 (end date); PA3 §8 row 12', run: async (e) => {
    const org = await e.user(ORG);
    for (const [name, n, ok] of [['D - 1', -1, false], ['D', 0, false], ['D + 1', 1, true]]) {
      const title = 'End ' + n, message = await create(org, valid({ title, end: day(n) }), SEND);
      await e.shot(org);
      const errors = await formOpen(org) ? (await read(org)).errors : {}, c = await mine(org, title);
      if (ok) e.check(c?.status === 'Pending', `${name} (${day(n)}): the campaign is Pending.`, c ? undefined : `${name}: refused with “${message}”`);
      else e.check(!c && /date/i.test(errors.end || message), `${name} (${day(n)}): refused with “${errors.end || message}”; nothing is saved.`, c ? `${name}: accepted.` : undefined);
    }
  } },
  'TC-F03-09': { source: 'PA4 Table 3.1.3 (cover image)', run: async (e) => {
    const org = await e.user(ORG);
    for (const [name, label, ok] of [['ok.png', 'PNG', true], ['A.jpg', 'JPG', true], ['size-2097151.jpg', 'JPG of 2,097,151 bytes', true], ['size-2097152.jpg', 'JPG of 2,097,152 bytes', true], ['size-2097153.jpg', 'JPG of 2,097,153 bytes', false], ['x.gif', 'GIF', false], ['x.webp', 'WebP', false], ['x.pdf', 'PDF', false]]) {
      const title = 'Cover ' + name, message = await create(org, valid({ title, cover: file(name) }), SAVE);
      await e.shot(org);
      const saved = (await own(org)).some((c) => c.title === title);
      if (ok) e.check(saved, `${label}: accepted.`, saved ? undefined : `${label}: refused with “${message}”`);
      else e.check(!saved && message, `${label}: refused with “${message}”; nothing is saved.`, saved ? `${label}: accepted and saved.` : undefined);
    }
  } },
  'TC-F03-10': { source: 'PA4 title; UC-10 A1; PA3 Table 6.2.3 #6', run: async (e) => {
    const org = await e.user(ORG);
    await create(org, valid({ cover: file('A.jpg') }), null);
    await button(org, 'Back').click();
    await org.locator('input[type=file]').setInputFiles(file('B.jpg'));
    await org.getByText('Image selected', { exact: true }).waitFor();
    await sleep(500);
    await e.shot(org);
    await button(org, 'Continue').click();
    const message = await act(org, () => button(org, SEND).click());
    await own(org);
    await e.shot(org);
    const c = await stored(org, NEW), bytes = c?.image ? Buffer.from(await (await org.request.get(c.image)).body()) : null, same = Boolean(bytes?.equals(fs.readFileSync(file('B.jpg'))));
    e.check(same, 'The stored cover is identical to B.jpg; A.jpg is not used.', same ? undefined : 'The stored cover is not B.jpg: ' + message);
  } },
  'TC-F03-11': { source: 'PA4 Table 3.2.7 R8 (A4); UC-10 E3', storageFault: true, run: async (e) => {
    const org = await e.user(ORG), v = valid(), expected = 'The cover could not be uploaded. Try again; your data is kept.';
    const message = await create(org, v, SEND), refused = await formOpen(org), page = await text(org);
    await e.shot(org);
    e.check(refused && (message + page).includes(expected), `Step 2: “${expected}” is shown.`, refused ? 'Step 2: ' + message : 'Step 2: not refused.');
    const { values } = await read(org), lost = ['title', 'summary', 'story', 'goal', 'end'].filter((key) => values[key] !== v[key]);
    e.check(!lost.length && values.cover, 'Step 3: the entered data is kept.', lost.length ? 'Step 3: lost ' + list(lost) : undefined);
    e.check(!(await mine(org, v.title)), 'Step 4: no new campaign is listed.');
  } },
  'TC-F03-12': { source: 'PA4 title; UC-10 pre-condition; NFR-02', run: async (e) => {
    const guest = await e.user(), data = { title: 'Not allowed', summary: 's', story: 's', goal: 1000, endDate: day(9), category: 'Health', status: 'Draft' };
    await open(guest, '/campaigns/create');
    let page = await text(guest);
    await e.shot(guest);
    e.check(/Sign in to continue/.test(page), 'Step 1: “Sign in to continue.” is shown.', 'Step 1: ' + page.slice(0, 80));
    let answer = await api(guest, 'POST', '/web/campaigns', data);
    e.check(answer.status === 401, 'Step 2: refused with HTTP 401.', 'Step 2: HTTP ' + answer.status);
    const donor = await e.user(DONOR);
    await open(donor, '/campaigns/create');
    page = await text(donor);
    await e.shot(donor);
    e.check(/An organizer role is required/.test(page), 'Step 3: “An organizer role is required.” is shown.', 'Step 3: ' + page.slice(0, 80));
    answer = await api(donor, 'POST', '/web/campaigns', data);
    e.check(answer.status === 403, 'Step 4: refused with HTTP 403.', 'Step 4: HTTP ' + answer.status);
    e.check(!(await stored(await e.user(ADMIN), 'Not allowed')), 'No campaign was created.');
  } },
  'TC-F03-13': { source: 'PA4 title; UC-10 E2; UC-11 exception flow', run: async (e) => {
    const org = await e.user(ORG), v = valid(), offline = 'Changed while offline';
    await create(org, v, null);
    await e.stopApi();
    let message = await act(org, () => button(org, SAVE).click());
    await e.shot(org);
    let kept = await formOpen(org) && await field(org, 'end').inputValue() === v.end;
    e.check(message && kept, `Step 2: “${message}” is shown and the data stays in the form.`, message ? undefined : 'Step 2: no error is shown.');
    await e.startApi();
    e.check(!(await mine(org, v.title)), 'Step 3: no new campaign is stored.');
    await edit(org, WINTER);
    await field(org, 'title').fill(offline);
    await e.stopApi();
    message = await act(org, () => button(org, SAVE).click());
    await e.shot(org);
    kept = await field(org, 'title').inputValue() === offline;
    e.check(message && kept, `Step 4: “${message}” is shown and the data stays in the form.`, message ? undefined : 'Step 4: no error is shown.');
    await e.startApi();
    e.check((await mine(org, WINTER))?.status === 'Draft', 'Step 5: the Draft keeps its old title.');
  } },
  'TC-F03-14': { source: 'PA4 title; Table 3.2.8 and its note (UC-11 step 4)', run: async (e) => {
    const org = await e.user(ORG), rows = await own(org), data = await boot(org);
    await e.shot(org, true);
    const titles = data.campaigns.filter((c) => c.ownerId === data.account.id).map((c) => c.title);
    e.check(rows.length === titles.length && rows.every((c) => titles.includes(c.title) && c.status), `Only the ${titles.length} campaigns of the organizer are listed, each with its status.`);
    for (const [status, Edit, Close] of [['Draft', 'offered', 'not offered'], ['Rejected', 'offered', 'not offered'], ['Approved', 'offered', 'offered'], ['Pending', 'not offered', 'not offered'], ['Closed', 'not offered', 'not offered']]) {
      const found = rows.filter((c) => c.status === status), ok = found.length > 0 && found.every((c) => c.Edit === Edit && c.Close === Close);
      e.check(ok, `${status}: ${offered({ Edit, Close })}.`, ok ? undefined : `${status}: ${[...new Set(found.map(offered))].join(' / ')}.`);
    }
  } },
  'TC-F03-15': { source: 'PA4 Table 3.2.8 R1; AC-F03-02', run: async (e) => {
    const org = await e.user(ORG), title = 'Warm winter for highland pupils';
    await edit(org, WINTER);
    const message = await fill(org, { title, firstStepOnly: true }, SAVE), c = await mine(org, title);
    await e.shot(org);
    e.check(c, 'The new title is shown.', c ? undefined : 'Not saved: ' + message);
    e.check(c?.status === 'Draft', 'The status is still Draft.', c?.status === 'Draft' ? undefined : 'Status ' + c?.status);
  } },
  'TC-F03-16': { source: 'PA4 Table 3.2.8 R2; UC-11 A4', run: async (e) => {
    const org = await e.user(ORG);
    await edit(org, READY);
    const message = await fill(org, {}, SEND), c = await mine(org, READY);
    await e.shot(org);
    e.check(c?.status === 'Pending', 'Step 3: the status is Pending.', c?.status === 'Pending' ? undefined : `Step 3: ${c?.status}: ${message}`);
    const admin = await e.user(ADMIN);
    await open(admin, '/admin/campaigns');
    await e.shot(admin);
    e.check(await admin.getByRole('row').filter({ hasText: READY }).getByRole('button', { name: 'Review' }).isEnabled(), 'Step 4: the campaign is in the review queue.');
  } },
  'TC-F03-17': { source: 'PA4 Table 3.2.8 R2 (field errors, UC-11 E2); PA3 Table 6.2.3', run: async (e) => {
    const org = await e.user(ORG);
    await edit(org, WINTER);
    await refusedAtFields(e, org, 'Step 1, every other field empty', ['summary', 'story', 'cover', 'goal', 'end'], await fill(org, {}, SEND), { title: WINTER });
    await edit(org, WINTER);
    const v = valid({ title: WINTER, goal: '0' });
    await refusedAtFields(e, org, 'Step 2, goal 0', ['goal'], await fill(org, v, SEND), v);
    e.check((await mine(org, WINTER))?.status === 'Draft', 'Step 3: the status is still Draft.');
  } },
  'TC-F03-18': { source: 'PA4 Table 3.2.8 R4; UC-11 A3', run: async (e) => {
    const org = await e.user(ORG), story = 'Meals are served at two schools for 80 children.';
    await edit(org, MEALS);
    const message = await fill(org, { story }, SAVE), c = await mine(org, MEALS);
    await e.shot(org);
    e.check((await stored(org, MEALS)).story === story, 'The change is saved.', c?.status === 'Draft' ? undefined : 'Not saved: ' + message);
    e.check(c?.status === 'Draft', 'The status is Draft.', c?.status === 'Draft' ? undefined : 'Status ' + c?.status);
  } },
  'TC-F03-19': { source: 'PA4 Table 4.2.10; Table 3.2.8 R10', run: async (e) => {
    const org = await e.user(ORG);
    await edit(org, SCHOOL);
    const message = await fill(org, { goal: '60000000' }, SEND), c = await mine(org, SCHOOL);
    await e.shot(org);
    e.check(c?.status === 'Pending' && /\b500\.000 ₫ raised/.test(c.text), 'Step 3: My campaigns shows the status Pending and 500.000 ₫ raised.', c?.status === 'Pending' ? undefined : `Step 3: ${c?.status}: ${message}`);
    e.check(c?.text.includes('60.000.000'), 'Step 3: My campaigns shows the goal 60.000.000 ₫.', c?.text.includes('60.000.000') ? undefined : 'Step 3: My campaigns does not show the goal.');
    const data = await stored(org, SCHOOL);
    e.check(data.goal === 60000000 && data.raised === 500000, 'Post-condition: the stored goal is 60,000,000 VND and the amount raised is unchanged.', `Post-condition: goal ${data.goal}, raised ${data.raised}`);
    const titles = await publicTitles(await e.user());
    e.check(!titles.includes(SCHOOL), 'Step 4: not in the public list.', titles.includes(SCHOOL) ? 'Step 4: still public.' : undefined);
    const admin = await e.user(ADMIN);
    await open(admin, '/admin/campaigns');
    await e.shot(admin);
    e.check(await admin.getByRole('row').filter({ hasText: SCHOOL }).getByRole('button', { name: 'Review' }).isEnabled(), 'Step 5: in the review queue.');
  } },
  'TC-F03-20': { source: 'PA4 Table 3.2.8 R10', run: async (e) => {
    const org = await e.user(ORG);
    await edit(org, SCHOOL);
    e.note = `The app shows “${await fill(org, {}, SEND)}”`;
    const c = await mine(org, SCHOOL);
    await e.shot(org);
    e.check(c?.status === 'Approved', 'The status is still Approved.', c?.status === 'Approved' ? undefined : 'Status ' + c?.status);
    e.check((await publicTitles(await e.user())).includes(SCHOOL), 'The campaign is still listed publicly.');
  } },
  'TC-F03-21': { source: 'PA4 note under Table 3.2.8 (field errors of Table 3.2.7); UC-11 E2', run: async (e) => {
    const org = await e.user(ORG), before = await stored(org, SCHOOL);
    await edit(org, SCHOOL);
    await refusedAtFields(e, org, 'Step 2, goal 0', ['goal'], await fill(org, { goal: '0' }, SEND), { title: SCHOOL, goal: '0' });
    await edit(org, SCHOOL);
    await refusedAtFields(e, org, 'Step 3, end date D', ['end'], await fill(org, { end: day(0) }, SEND), { title: SCHOOL, end: day(0) });
    const after = await stored(org, SCHOOL);
    e.check(JSON.stringify(after) === JSON.stringify(before), 'Step 4: the stored data and the status are unchanged.');
  } },
  'TC-F03-22': { source: 'PA4 title; UC-11 A2', run: async (e) => {
    const org = await e.user(ORG);
    await edit(org, WINTER);
    await field(org, 'title').fill('Not to be saved');
    await e.shot(org);
    await org.locator('main').getByRole('link', { name: 'My campaigns' }).click();
    await org.waitForURL(/my-campaigns/); await settle(org);
    const page = await text(org);
    await e.shot(org);
    e.check(page.includes(WINTER) && !page.includes('Not to be saved'), 'The old title is shown.');
    e.check((await mine(org, WINTER))?.status === 'Draft', 'The status is still Draft.');
  } },
  'TC-F03-23': { source: 'PA4 Table 4.2.11; Table 3.2.8 R12', run: async (e) => {
    const org = await e.user(ORG);
    await open(org, '/my-campaigns');
    await item(org, SCHOOL).getByRole('button', { name: 'Close', exact: true }).click();
    await button(org, 'Confirm').waitFor();
    await e.shot(org);
    const before = await stored(org, SCHOOL);
    e.check(before.status === 'Approved', 'Step 1: a confirmation is requested; the status is still Approved.');
    await act(org, () => button(org, 'Confirm').click());
    const c = await mine(org, SCHOOL);
    await e.shot(org);
    e.check(c?.status === 'Closed', 'Step 3: the status is Closed.', c?.status === 'Closed' ? undefined : 'Step 3: ' + c?.status);
    const none = c.Edit === 'not offered' && c.Close === 'not offered';
    e.check(none, 'Step 3: Edit and Close are no longer offered.', none ? undefined : `Step 3: ${offered(c)}.`);
    const guest = await e.user();
    await open(guest, '/campaigns/' + before.id);
    const page = await text(guest);
    await e.shot(guest);
    e.check(/Closed/.test(page) && /\b500\.000 ₫/.test(page), 'Step 4: the campaign is shown as Closed with 500.000 ₫ raised.', 'Step 4: ' + page.slice(0, 150));
    const donate = button(guest, 'Donate now'), count = await donate.count();
    e.check(!count, 'Step 4: Donate now is not shown.', count ? `Step 4: Donate now is shown${await donate.isDisabled() ? ' as a disabled button' : ''}.` : undefined);
    const answer = await api(guest, 'GET', '/campaigns/' + before.id), closedAt = (answer.body.campaign || answer.body).closedAt;
    e.check(closedAt, 'Post-condition: the closing time is set.', closedAt ? undefined : 'Post-condition: no closing time.');
  } },
  'TC-F03-24': { source: 'PA4 title; Table 3.2.8 R12 (after confirmation)', run: async (e) => {
    const org = await e.user(ORG);
    await open(org, '/my-campaigns');
    await item(org, SCHOOL).getByRole('button', { name: 'Close', exact: true }).click();
    await button(org, 'Cancel').click();
    const c = await mine(org, SCHOOL);
    await e.shot(org);
    e.check(c?.status === 'Approved', 'The status is still Approved.', c?.status === 'Approved' ? undefined : 'Status ' + c?.status);
  } },
  'TC-F03-25': { source: 'PA4 Table 4.2.12; Table 3.2.8 R16', run: async (e) => {
    const org = await e.user(ORG), rows = await own(org), c = await stored(org, HA_GIANG);
    await e.shot(org, true);
    e.check(!rows.some((x) => x.title === HA_GIANG), 'Step 1: C is not listed.');
    let answer = await api(org, 'PATCH', '/web/campaigns/' + c.id, body(c, { title: 'Changed by another organizer' }));
    e.check(answer.status === 403, `Step 2: refused with HTTP 403, “${answer.message}”`, 'Step 2: HTTP ' + answer.status);
    answer = await api(org, 'POST', `/web/campaigns/${c.id}/close`, {});
    e.check(answer.status === 403, 'Step 3: refused with HTTP 403.', 'Step 3: HTTP ' + answer.status);
    const guest = await e.user();
    await open(guest, '/campaigns/' + c.id);
    const page = await text(guest);
    await e.shot(guest);
    e.check(page.includes(HA_GIANG) && /Approved/.test(page), 'Step 4: C keeps its title and the status Approved and is still public.', 'Step 4: ' + page.slice(0, 100));
  } },
  'TC-F03-26': { source: 'PA4 Table 3.2.8 R13–R15 and its note', run: async (e) => {
    const org = await e.user(ORG), row = await mine(org, CLOSED), before = await stored(org, CLOSED);
    await e.shot(org, true);
    const none = row.Edit === 'not offered' && row.Close === 'not offered';
    e.check(none, 'Step 1: Edit and Close are not offered.', none ? undefined : `Step 1: ${offered(row)}.`);
    const edited = await api(org, 'PATCH', '/web/campaigns/' + before.id, body(before, { title: 'Edited after close' }));
    e.check(edited.status === 409, 'Step 2: the edit request is refused with HTTP 409.', 'Step 2: HTTP ' + edited.status);
    const submitted = await api(org, 'POST', `/campaigns/${before.id}/submit`, {});
    e.check(submitted.status === 409, 'Step 2: the submit request is refused with HTTP 409.', 'Step 2: submit HTTP ' + submitted.status);
    const closed = await api(org, 'POST', `/web/campaigns/${before.id}/close`, {});
    e.check(closed.status === 409, 'Step 3: the close request is refused with HTTP 409.', 'Step 3: HTTP ' + closed.status);
    e.check(JSON.stringify(await stored(org, CLOSED)) === JSON.stringify(before), 'Step 4: the data and the status Closed are unchanged.');
  } },
  'TC-F03-27': { source: 'PA4 Table 3.2.8 R3, R5–R9, R11 and its note', run: async (e) => {
    const org = await e.user(ORG), rows = await own(org), row = (title) => rows.find((c) => c.title === title);
    await e.shot(org, true);
    for (const [status, title, actions] of [['Draft', READY, ['Close']], ['Rejected', MEALS, ['Close']], ['Pending', FLOOD, ['Edit', 'Close']]]) {
      const none = actions.every((name) => row(title)[name] === 'not offered');
      e.check(none, `${status}: ${actions.join(' and ')} ${actions.length > 1 ? 'are' : 'is'} not offered in My campaigns.`, none ? undefined : `${status}: ${actions.map((name) => `${name} is ${row(title)[name]}`).join(', ')}.`);
    }
    const before = (await boot(org)).campaigns, get = (title) => before.find((c) => c.title === title), codes = [];
    for (const title of [READY, MEALS, FLOOD]) codes.push((await api(org, 'POST', `/web/campaigns/${get(title).id}/close`, {})).status);
    e.check(codes.every((code) => code === 409), 'Step 1: the three close requests are refused with HTTP 409.', 'Step 1: HTTP ' + codes);
    const direct = await api(org, 'POST', `/campaigns/${get(MEALS).id}/submit`, {}), unchanged = await api(org, 'PATCH', '/web/campaigns/' + get(MEALS).id, body(get(MEALS)));
    e.check(direct.status === 409 && unchanged.status === 409, 'Step 2: the submit requests of the Rejected campaign are refused with HTTP 409.', `Step 2: HTTP ${direct.status}, ${unchanged.status}`);
    const edited = await api(org, 'PATCH', '/web/campaigns/' + get(FLOOD).id, body(get(FLOOD), { title: 'Edited pending' })), again = await api(org, 'POST', `/campaigns/${get(FLOOD).id}/submit`, {});
    e.check(edited.status === 409 && again.status === 409, 'Step 3: the edit and the submit request of the Pending campaign are refused with HTTP 409.', `Step 3: HTTP ${edited.status}, ${again.status}`);
    const active = await api(org, 'POST', `/campaigns/${get(SCHOOL).id}/submit`, {});
    e.check(active.status === 409, 'Step 4: the submit request of the Approved campaign is refused with HTTP 409.', 'Step 4: HTTP ' + active.status);
    const after = (await boot(org)).campaigns, same = [READY, MEALS, FLOOD, SCHOOL].every((title) => JSON.stringify(after.find((c) => c.title === title)) === JSON.stringify(get(title)));
    e.check(same, 'Step 5: every status and all data are unchanged.', same ? undefined : 'Step 5: changed.');
  } },
  'TC-F03-28': { source: 'PA4 Table 3.2.8 R17; UC-11 E3', run: async (e) => {
    const org = await e.user(ORG), second = await org.context().newPage();
    const askClose = async (page, title) => { await open(page, '/my-campaigns'); await item(page, title).getByRole('button', { name: 'Close', exact: true }).click(); await button(page, 'Confirm').waitFor(); };
    await edit(org, SCHOOL);
    await askClose(second, SCHOOL);
    await act(second, () => button(second, 'Confirm').click());
    let message = await fill(org, { title: 'Late change' }, SEND);
    await e.shot(org);
    e.check(message.includes(CHANGED), `Step 3: refused with “${message}”`, message ? undefined : 'Step 3: no message.');
    await askClose(org, SECOND);
    await askClose(second, SECOND);
    await act(second, () => button(second, 'Confirm').click());
    message = await act(org, () => button(org, 'Confirm').click());
    await e.shot(org);
    e.check(message.includes(CHANGED), `Step 4: refused with “${message}”`, message ? undefined : 'Step 4: no message.');
    const rows = await own(org), same = [SCHOOL, SECOND].every((title) => rows.find((c) => c.title === title)?.status === 'Closed');
    e.check(same, 'Both campaigns stay Closed with their titles unchanged.', same ? undefined : 'Changed: ' + JSON.stringify(rows));
  } },
  'TC-F03-29': { source: 'PA4 title; BR-09; Table 3.2.8 R2, R4, R12', run: async (e) => {
    const org = await e.user(ORG), admin = await e.user(ADMIN), seen = [], note = async () => { seen.push((await mine(org, NEW))?.status); };
    await create(org, valid(), SAVE); await note();
    await edit(org, NEW); await fill(org, {}, SEND); await note();
    await review(admin, NEW); await decide(admin, 'Reject', 'Add a cost breakdown.'); await note();
    await e.shot(org, true);
    await edit(org, NEW); await fill(org, { story: valid().story + ' Filters cost 30 million VND.' }, SAVE); await note();
    await edit(org, NEW); await fill(org, {}, SEND); await note();
    await review(admin, NEW); await decide(admin, 'Approve'); await note();
    await item(org, NEW).getByRole('button', { name: 'Close', exact: true }).click();
    await act(org, () => button(org, 'Confirm').click()); await note();
    await e.shot(org, true);
    e.check(seen.join() === 'Draft,Pending,Rejected,Draft,Pending,Approved,Closed', 'Statuses observed: ' + seen.join(', ') + '.');
  } },
  'TC-F04-01': { source: 'PA4 title; UC-12', run: async (e) => {
    const admin = await e.user(ADMIN);
    await open(admin, '/admin/campaigns');
    await e.shot(admin, true);
    const rows = (await admin.locator('tbody tr').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ')), row = rows.find((x) => x.includes(FLOOD));
    const ok = row?.includes((await stored(admin, FLOOD)).organizer) && row.includes('120.000.000');
    e.check(ok, 'The pending campaign is listed with its organizer and goal.', 'Listed: ' + rows);
    const other = rows.filter((x) => !/\bPending\b/.test(x)), pending = (await boot(admin)).campaigns.filter((c) => c.status === 'Pending').length;
    e.check(!other.length && rows.length === pending, 'Only the Pending campaigns are listed.', other.length ? 'Also listed: ' + other : undefined);
  } },
  'TC-F04-02': { source: 'PA4 title; UC-12 step 4', sql: ["update campaign set summary='Distinct summary for the review page.' where status='PENDING_APPROVAL'"], run: async (e) => {
    const admin = await e.user(ADMIN), c = await stored(admin, FLOOD), dialog = admin.getByRole('dialog');
    await review(admin, FLOOD);
    await dialog.getByText('Read campaign story').click();
    await sleep(300);
    const page = await text(admin);
    await e.shot(admin, true);
    for (const [name, ok] of [['title', page.includes(c.title)], ['organizer', page.includes(c.organizer)], ['summary', page.includes(c.summary)], ['story', page.includes(c.story)], ['goal', /120\.000\.000/.test(page)], ['cover', await dialog.locator('img.rb-cover').evaluate((x) => x.complete && x.naturalWidth > 0)], ['end date', page.includes(shown(c.endDate))]])
      e.check(ok, `The ${name} is shown as submitted.`, ok ? undefined : `The ${name} is not shown.`);
    await admin.getByRole('link', { name: 'Back to review queue' }).click(); await settle(admin);
    e.check((await stored(admin, FLOOD)).status === 'Pending', 'The status is still Pending.');
  } },
  'TC-F04-03': { source: 'PA4 title; UC-12 alternative flow', sql: ["update campaign set status='DRAFT' where status='PENDING_APPROVAL'"], run: async (e) => {
    const admin = await e.user(ADMIN);
    await open(admin, '/admin/campaigns');
    const page = await text(admin);
    await e.shot(admin, true);
    e.check(/No campaigns match/.test(page), 'The message “No campaigns match” is shown.', 'Shown: ' + page.slice(0, 200));
    e.check(!await admin.locator('.rb-toast').count() && !/Cannot connect/.test(page), 'No error is shown.');
  } },
  'TC-F04-04': { source: 'PA4 title; UC-12 exception flow', run: async (e) => {
    const admin = await e.user(ADMIN), second = await admin.context().newPage();
    await open(admin, '/admin/campaigns');
    await review(second, FLOOD); await decide(second, 'Reject', 'Closed in another tab.');
    const message = await act(admin, () => admin.getByRole('row').filter({ hasText: FLOOD }).getByRole('button', { name: 'Review' }).click());
    await sleep(500);
    const page = await text(admin), queue = /\/admin\/campaigns$/.test(admin.url());
    await e.shot(admin);
    e.check(/no longer pending/i.test(message), `“${message}” is shown.`, message ? undefined : 'No message is shown.');
    e.check(queue && !page.includes(FLOOD), 'The queue is refreshed and no longer lists the campaign.', queue ? undefined : 'The review page opens.');
  } },
  'TC-F04-05': { source: 'PA4 title; UC-12 exception flow', run: async (e) => {
    const admin = await e.user(ADMIN), { id } = await stored(admin, FLOOD);
    await open(admin, '/admin/campaigns/' + id);
    await e.stopApi();
    await open(admin, '/admin/campaigns/' + id);
    const page = await text(admin), none = !await button(admin, 'Confirm decision').count();
    await e.shot(admin);
    e.check(/Cannot connect to ImpactHub/.test(page) && none, 'Step 2: “Cannot connect to ImpactHub” is shown and no decision can be made.', 'Step 2: ' + page.slice(0, 100));
    await e.startApi();
    await button(admin, 'Retry').click();
    await button(admin, 'Confirm decision').waitFor();
    await e.shot(admin);
    e.check((await text(admin)).includes(FLOOD), 'Step 3: the campaign details are shown.');
  } },
  'TC-F04-06': { source: 'PA4 title; BR-04; NFR-02', run: async (e) => {
    const org = await e.user(ORG), guest = await e.user(), { id } = await stored(org, FLOOD);
    for (const [name, page, refusal] of [['Guest', guest, 'Sign in to continue'], ['Organizer', org, 'Administrator access required']])
      for (const [screen, url] of [['review queue', '/admin/campaigns'], ['review page', '/admin/campaigns/' + id]]) {
        await open(page, url);
        const seen = await text(page), ok = seen.includes(refusal) && !seen.includes(FLOOD) && !await button(page, 'Confirm decision').count();
        await e.shot(page);
        e.check(ok, `${name}, ${screen}: refused with “${refusal}”.`, ok ? undefined : `${name}, ${screen}: ${seen.slice(0, 100)}`);
      }
    await open(org, '/campaigns');
    const links = await org.locator('a[href^="/admin/"]').count();
    e.check(!links, 'No administration link is shown to the organizer.', links ? links + ' administration links are shown.' : undefined);
  } },
  'TC-F04-07': { source: 'PA4 Table 4.2.13; Table 3.2.9 R3', run: async (e) => {
    const admin = await e.user(ADMIN);
    await review(admin, FLOOD);
    await button(admin, 'Approve campaign').click(); await sleep(300);
    const page = await text(admin), before = await stored(admin, FLOOD), panel = page.includes('Pending Approval → Approved');
    await e.shot(admin);
    e.check(panel && before.status === 'Pending', 'Step 2: the confirmation panel shows “Pending Approval → Approved”; the status is still Pending.', panel ? undefined : 'Step 2: no confirmation panel.');
    const message = await act(admin, () => button(admin, 'Confirm decision').click());
    await e.shot(admin);
    e.check(message, `Step 3: “${message}” is shown.`, message ? undefined : 'Step 3: no message.');
    await open(admin, '/admin/campaigns');
    e.check(!(await text(admin)).includes(FLOOD), 'Step 4: the campaign is no longer listed in the queue.');
    const guest = await e.user();
    e.check((await publicTitles(guest)).includes(FLOOD), 'Step 5: listed publicly.');
    await e.shot(guest, true);
    const c = await mine(await e.user(ORG), FLOOD);
    e.check(c?.status === 'Approved', 'Step 6: the status is Approved.', c?.status === 'Approved' ? undefined : 'Step 6: ' + c?.status);
    const found = await reviews(admin, before.id), one = found.length === 1 && found[0].decision === 'APPROVED' && found[0].decidedAt;
    e.check(one, 'Post-condition: one review is recorded with the decision APPROVED and its time.', one ? undefined : 'Post-condition: ' + JSON.stringify(found));
  } },
  'TC-F04-08': { source: 'PA4 Table 4.2.14; Table 3.2.9 R5', run: async (e) => {
    const reason = 'Add how the funds will be used, with a cost breakdown.', admin = await e.user(ADMIN);
    await review(admin, FLOOD);
    await button(admin, 'Reject campaign').click();
    await admin.getByLabel('Reason for rejection *').fill(reason);
    const { id } = await stored(admin, FLOOD), panel = (await text(admin)).includes('Pending Approval → Rejected');
    await e.shot(admin);
    e.check(panel, 'Step 2: the confirmation panel shows “Pending Approval → Rejected”.', panel ? undefined : 'Step 2: no confirmation panel.');
    const message = await act(admin, () => button(admin, 'Confirm decision').click());
    await e.shot(admin);
    e.check(message, `Step 3: “${message}” is shown.`, message ? undefined : 'Step 3: no message.');
    await open(admin, '/admin/campaigns');
    e.check(!(await text(admin)).includes(FLOOD), 'Step 4: the campaign is no longer listed in the queue.');
    e.check(!(await publicTitles(await e.user())).includes(FLOOD), 'Step 5: not listed publicly.');
    const org = await e.user(ORG), c = await mine(org, FLOOD);
    await e.shot(org, true);
    const ok = c?.status === 'Rejected' && c.text.includes(reason) && c.Edit === 'offered';
    e.check(ok, 'Step 6: Rejected, the reason is shown exactly as entered and Edit is offered.', ok ? undefined : 'Step 6: ' + JSON.stringify(c));
    const found = await reviews(admin, id), one = found.length === 1 && found[0].decision === 'REJECTED' && found[0].comment === reason;
    e.check(one, 'Post-condition: one review is recorded with the decision REJECTED and the reason.', one ? undefined : 'Post-condition: ' + JSON.stringify(found));
  } },
  'TC-F04-09': { source: 'PA4 Table 3.2.9 R6 and its note; PA3 Table 6.2.4 #2', run: async (e) => {
    const admin = await e.user(ADMIN);
    await review(admin, FLOOD);
    for (const [step, value] of [['Step 1, empty reason', ''], ['Step 2, 3 spaces', '   ']]) {
      await button(admin, 'Reject campaign').click();
      await admin.getByLabel('Reason for rejection *').fill(value);
      const disabled = await button(admin, 'Confirm decision').isDisabled(), hint = (await text(admin)).includes(REASON_HINT);
      await e.shot(admin);
      e.check(disabled, `${step}: Confirm decision stays disabled.`, disabled ? undefined : `${step}: Confirm decision is enabled.`);
      e.check(hint, `${step}: “${REASON_HINT}” is shown.`, hint ? undefined : `${step}: the hint is not shown.`);
    }
    e.check((await stored(admin, FLOOD)).status === 'Pending', 'Steps 1 and 2: the status is still Pending.');
    await noReview(e, admin, FLOOD, 'Steps 1 and 2');
    await decide(admin, 'Reject', 'x');
    const { status } = await stored(admin, FLOOD);
    e.check(status === 'Rejected', 'Step 3: the campaign becomes Rejected.', 'Step 3: ' + status);
  } },
  'TC-F04-10': { source: 'PA4 Table 3.2.9 R3–R5 and its note; Table 3.1.3 (end date when Approve is confirmed)',
    sql: ['past', 'today', 'tomorrow'].map((name, i) => `insert into campaign(organizer_id,title,summary,story,cover_image_url,cover_public_id,goal_amount,deadline,status,category) values ((select id from user_account where email='${ORG}'),'Deadline ${name}','s','s','/photos/books.webp','seed/books',1000000,'${day(i - 1)}','PENDING_APPROVAL','Health')`),
    run: async (e) => {
      const admin = await e.user(ADMIN), status = async (title) => (await stored(admin, title)).status, refusal = 'The deadline has passed. Reject the campaign with a reason so that the organizer can set a new deadline.';
      await review(admin, 'Deadline past');
      const message = await decide(admin, 'Approve'), first = await status('Deadline past');
      await e.shot(admin);
      e.check(message.includes(refusal) && first === 'Pending', `Step 1: refused with “${refusal}”; still Pending.`, message.includes(refusal) ? undefined : `Step 1: ${first}: ${message}`);
      await noReview(e, admin, 'Deadline past', 'Step 1');
      for (const [step, title] of [['Step 2', 'Deadline today'], ['Step 3', 'Deadline tomorrow']]) {
        await review(admin, title); await decide(admin, 'Approve');
        const now = await status(title);
        e.check(now === 'Approved', `${step}: Approved.`, `${step}: ${now}`);
      }
      await review(admin, 'Deadline past'); await decide(admin, 'Reject', 'Set a new deadline.');
      await e.shot(admin);
      const last = await status('Deadline past');
      e.check(last === 'Rejected', 'Step 4: Rejected.', 'Step 4: ' + last);
    } },
  'TC-F04-11': { source: 'PA4 Table 3.2.9 R2 and its note; AC-F04-05', run: async (e) => {
    const admin = await e.user(ADMIN), second = await admin.context().newPage(), refusal = 'This campaign is no longer pending. Refresh the list.';
    await review(admin, FLOOD); await review(second, FLOOD);
    await decide(second, 'Approve');
    const message = await decide(admin, 'Reject', 'Late decision');
    await e.shot(admin);
    e.check(message.includes(refusal), `Step 2: refused with “${refusal}”`, 'Step 2: ' + message);
    const c = await stored(admin, FLOOD), n = (await reviews(admin, c.id)).length;
    e.check(c.status === 'Approved' && n === 1, 'The campaign stays Approved; one review is recorded.', `${c.status}, ${n} review(s).`);
  } },
  'TC-F04-12': { source: 'PA4 Table 3.2.9 R1 and its note; AC-F04-04', run: async (e) => {
    const org = await e.user(ORG), guest = await e.user(), { id } = await stored(org, FLOOD), forOrg = [], forGuest = [];
    for (const data of [{ decision: 'Approved' }, { decision: 'Rejected', reason: 'No' }]) {
      forOrg.push((await api(org, 'POST', `/web/campaigns/${id}/review`, data)).status);
      forGuest.push((await api(guest, 'POST', `/web/campaigns/${id}/review`, data)).status);
    }
    e.check(forOrg.every((code) => code === 403), 'Steps 1 and 2: refused with HTTP 403.', 'Steps 1 and 2: HTTP ' + forOrg);
    e.check(forGuest.every((code) => code === 401), 'Step 3: refused with HTTP 401.', 'Step 3: HTTP ' + forGuest);
    const admin = await e.user(ADMIN);
    await open(admin, '/admin/campaigns');
    await e.shot(admin, true);
    e.check((await stored(admin, FLOOD)).status === 'Pending', 'Step 4: the status is still Pending.');
    await noReview(e, admin, FLOOD, 'Step 4');
  } },
  'TC-F04-13': { source: 'PA4 Table 3.2.9 R7 and its note; UC-13 A1', run: async (e) => {
    const admin = await e.user(ADMIN), { id } = await stored(admin, FLOOD);
    await review(admin, FLOOD);
    await button(admin, 'Approve campaign').click();
    await e.shot(admin);
    await admin.getByRole('button', { name: 'Cancel', exact: true }).or(admin.getByRole('link', { name: 'Cancel', exact: true })).click();
    await sleep(800); await settle(admin);
    const back = admin.url().endsWith('/admin/campaigns/' + id) && (await text(admin)).includes(FLOOD);
    await e.shot(admin);
    e.check(back, 'Step 2: the page returns to the review detail of the campaign.', back ? undefined : 'Step 2: the page goes to the review queue instead of the review detail of the campaign.');
    if (back) e.check(!(await text(admin)).includes('Pending Approval →') && await button(admin, 'Confirm decision').isDisabled(), 'Step 2: no outcome is chosen any more.');
    e.check((await stored(admin, FLOOD)).status === 'Pending', 'Step 3: the campaign is still Pending.');
    await noReview(e, admin, FLOOD, 'Step 3');
  } },
  'TC-F04-14': { source: 'PA4 title; UC-13 E2', run: async (e) => {
    const admin = await e.user(ADMIN);
    await review(admin, FLOOD);
    await e.stopApi();
    const message = await decide(admin, 'Approve');
    await e.shot(admin);
    e.check(message, `Step 2: “${message}” is shown.`, message ? undefined : 'Step 2: no error is shown.');
    await e.startApi();
    await open(admin, '/admin/campaigns');
    await e.shot(admin);
    e.check((await stored(admin, FLOOD)).status === 'Pending' && (await text(admin)).includes(FLOOD), 'Step 3: the campaign is still Pending and in the queue.');
    await noReview(e, admin, FLOOD, 'Step 3');
  } },
};
