// The 32 cases of PA4 Table 4.1.5 (F05). `source` names where the expected result comes from.
import { randomUUID } from 'node:crypto';
import { sleep, DONOR1, DONOR2, DONOR, READER, ORG } from './harness.mjs';

const button = (page, name) => page.getByRole('button', { name, exact: true });
const flat = (value) => value.replace(/\s+/g, ' ').trim();
const vnd = (n) => new Intl.NumberFormat('vi-VN').format(n);
const main = async (page) => flat(await page.locator('main.rb-main').innerText());
async function open(page, url) {
  await page.goto(url);
  await page.waitForFunction(() => { const m = document.querySelector('main.rb-main'); return m && m.innerText.trim().length > 5 && !/^\s*Loading/.test(m.innerText); });
  await sleep(300);
}
const boot = async (page) => (await page.request.get('/api/web/bootstrap')).json();
const F = async (page, name) => (await boot(page)).campaigns.find((c) => c.title === 'Fixture ' + name);
const donors = async (page, id) => (await page.request.get(`/api/campaigns/${id}/donors?pageSize=50`)).json();
async function post(page, id, data) {
  const answer = await page.request.post(`/api/campaigns/${id}/donations`, { data: { donationId: randomUUID(), isAnonymous: false, ...data } });
  return { status: answer.status(), body: await answer.json().catch(() => ({})) };
}
const state = async (page, id) => { const b = await boot(page); return { wallet: b.balance, raised: b.campaigns.find((c) => c.id === id).raised, records: (await donors(page, id)).total }; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const amountField = (page) => page.getByRole('spinbutton', { name: /^Other amount/ });

/** Opens the form from the campaign page and fills the first step. */
async function form(page, id, { amount, message, anonymous } = {}) {
  await open(page, '/campaigns/' + id);
  await button(page, 'Donate now').click();
  await amountField(page).waitFor();
  if (amount !== undefined) { await amountField(page).fill(''); await amountField(page).pressSequentially(String(amount)); }
  if (message !== undefined) { const box = page.getByLabel('Message of encouragement'); if (!await box.isVisible().catch(() => false)) await page.getByText('Add a message (optional)').click(); await box.fill(message); }
  if (anonymous) await page.getByLabel('Give anonymously').check();
}
const next = async (page) => { await button(page, 'Continue').click(); await sleep(200); };
async function toConfirm(page, id, values) { await form(page, id, values); await next(page); await next(page); await button(page, 'Confirm donation').waitFor(); }
/** Confirms and returns the text shown: the success heading or the message. */
async function confirm(page) {
  await button(page, 'Confirm donation').click();
  const done = page.getByRole('heading', { name: /made a difference/ });
  await done.or(page.locator('.rb-toast')).first().waitFor();
  await sleep(500);
  return await done.count() ? 'success' : flat(await page.locator('.rb-toast').innerText().catch(() => ''));
}
const donate = async (page, id, values) => { await toConfirm(page, id, values); return confirm(page); };
const MIN = 'Enter at least 10.000 đ.', LONG = 'Shorten the message to 200 characters.';
const FAILED = 'Something went wrong while recording your donation. Nothing was deducted from your demo wallet and no donation was recorded. Please try again.';
const failOn = (event, table, when = 'true') => [`create or replace function test_fail() returns trigger language plpgsql as $$ begin raise exception 'simulated failure'; end $$`, `create trigger test_fail before ${event} on ${table} for each row when (${when}) execute function test_fail()`];
const TABLES = ['donation', 'wallet', 'campaign'];
const hookOff = TABLES.map((t) => `drop trigger if exists test_fail on ${t}`);
const history = (page) => page.locator('table').filter({ hasText: 'Campaign' }).filter({ hasText: 'Amount' }).first();

/** Reads the first step after an invalid amount. */
async function refusedAmount(e, page, id, value, label) {
  await form(page, id, { amount: value });
  const blocked = await button(page, 'Continue').isDisabled(), shown = await main(page);
  await e.shot(page);
  e.check(blocked, `${label}: the donor cannot continue.`, `${label}: Continue is available.`);
  e.check(shown.includes(MIN), `${label}: the error “${MIN}” is shown.`, `${label}: no error is shown; Continue is disabled and only the hint “Minimum 10,000 VND” is visible.`);
}

export const cases = {
  'TC-F05-01': { source: 'PA4 Table 4.2.17', run: async (e) => {
    const page = await e.user(DONOR1), { id } = await F(page, 'F1'), before = await state(page, id);
    const shown = await donate(page, id, { amount: 100000 }); await e.shot(page);
    e.check(shown === 'success', 'Step 2: the success screen is shown.', 'Step 2: ' + shown);
    const after = await state(page, id); await open(page, '/campaigns/' + id); const text = await main(page); await e.shot(page);
    e.check(after.wallet === 900000, 'Step 3: the wallet is 900,000 VND.', 'Step 3: the wallet is ' + after.wallet);
    e.check(after.raised === 2100000 && text.includes(vnd(2100000)) && text.includes('21% funded'), 'Step 3: F1 has raised 2,100,000 VND (21%).', `Step 3: raised ${after.raised}; page: ${text.slice(0, 300)}`);
    e.check(after.records === before.records + 1, 'Step 3: one donation is recorded.', `Step 3: ${after.records - before.records} donations`);
  } },
  'TC-F05-02': { source: 'PA4 Table 3.1.4; Table 3.2.11 R5 (amount validation error); PA3 Table 6.2.5 #2', run: async (e) => {
    const page = await e.user(DONOR1), { id } = await F(page, 'F1'), before = await state(page, id);
    await refusedAmount(e, page, id, 9999, '9,999 VND');
    const answer = await post(page, id, { amount: '9999' });
    e.check(answer.status === 400, 'A direct request with 9,999 VND is refused with HTTP 400.', 'HTTP ' + answer.status);
    e.check(same(before, await state(page, id)), 'The wallet, the records and the amount raised are unchanged.');
  } },
  'TC-F05-03': { source: 'PA4 Table 3.1.4 (10,000 and 10,001)', run: async (e) => {
    const page = await e.user(DONOR1), { id } = await F(page, 'F1');
    let wallet = 1000000;
    for (const amount of [10000, 10001]) { const shown = await donate(page, id, { amount }); wallet -= amount; const now = await state(page, id); await e.shot(page);
      e.check(shown === 'success' && now.wallet === wallet, `${vnd(amount)} VND: the donation succeeds.`, `${vnd(amount)} VND: ${shown}, wallet ${now.wallet}`); }
  } },
  'TC-F05-04': { source: 'PA4 Table 3.1.4 (B - 1 and B)', run: async (e) => {
    for (const [email, amount] of [[DONOR1, 999999], [DONOR2, 1000000]]) { const page = await e.user(email), { id } = await F(page, 'F1');
      const shown = await donate(page, id, { amount }), now = await state(page, id); await e.shot(page);
      e.check(shown === 'success' && now.wallet === 1000000 - amount, `Balance 1,000,000 VND, donation ${vnd(amount)} VND: succeeds; ${1000000 - amount} VND is left.`, `${vnd(amount)} VND: ${shown}, wallet ${now.wallet}`); }
  } },
  'TC-F05-05': { source: 'PA4 Table 4.2.18', run: async (e) => {
    const page = await e.user(DONOR1), { id } = await F(page, 'F1'), before = await state(page, id);
    await form(page, id, { amount: 1000001 }); await next(page);
    const alert = flat(await page.getByRole('alert').filter({ hasText: /balance/i }).innerText().catch(() => '')); await e.shot(page);
    const expected = 'Insufficient demo wallet balance. Your balance (1.000.000 đ) is lower than the donation amount (1.000.001 đ). Go back and enter a smaller amount.';
    e.check(alert.replace(/ ?₫/g, ' đ') === expected, `Step 2: “${expected}” is shown.`, `Step 2: “${alert}” is shown.`);
    e.check(await button(page, 'Continue').isDisabled(), 'Step 2: the donation cannot be confirmed.');
    const answer = await post(page, id, { amount: '1000001' });
    e.check(answer.status === 409 && same(before, await state(page, id)), 'Post-condition: a direct request is refused; wallet, records and progress are unchanged.', 'HTTP ' + answer.status);
  } },
  'TC-F05-06': { source: 'PA4 Table 3.1.4; Table 3.2.11 R5; PA3 Table 6.2.5 #2', run: async (e) => {
    const page = await e.user(DONOR1), { id } = await F(page, 'F1'), before = await state(page, id);
    for (const [value, label] of [['10000.5', 'Decimal 10000.5'], ['abc', 'Text “abc”'], ['', 'Empty'], ['-10000', 'Negative -10000']]) {
      await refusedAmount(e, page, id, value, label);
      const answer = await post(page, id, { amount: value });
      e.check(answer.status === 400, `${label}: a direct request is refused with HTTP 400.`, `${label}: HTTP ${answer.status}`);
    }
    e.check(same(before, await state(page, id)), 'The wallet, the records and the amount raised are unchanged.');
  } },
  'TC-F05-07': { source: 'PA4 Table 3.2.11 R2; AC-F05-06', run: async (e) => {
    const page = await e.user(), { id } = await F(page, 'F1'), before = (await donors(page, id)).total;
    await open(page, '/campaigns/' + id); await button(page, 'Donate now').click();
    const asked = await page.getByRole('dialog').waitFor({ timeout: 4000 }).then(() => true, () => false); const text = asked ? flat(await page.getByRole('dialog').innerText()) : ''; await e.shot(page);
    e.check(asked && /log in|sign in/i.test(text), 'Donate now asks the guest to log in.', 'Shown: ' + text);
    await open(page, `/campaigns/${id}/donate`);
    e.check(/Sign in to continue/.test(await main(page)), 'The donation page asks the guest to log in.');
    const answer = await post(page, id, { amount: '100000' });
    e.check(answer.status === 401 && (await donors(page, id)).total === before, 'A direct request is refused with HTTP 401; nothing is recorded.', 'HTTP ' + answer.status);
  } },
  'TC-F05-08': { source: 'PA4 Table 3.2.11 R3', run: async (e) => {
    const page = await e.user(READER), { id } = await F(page, 'F1'), before = (await donors(page, id)).total;
    await open(page, `/campaigns/${id}/donate`); await e.shot(page);
    e.check(/A donor role is required/.test(await main(page)), 'The donation page says that a donor role is required.');
    const answer = await post(page, id, { amount: '100000' });
    e.check(answer.status === 403 && (await donors(page, id)).total === before, 'A direct request is refused with HTTP 403; nothing is recorded.', 'HTTP ' + answer.status);
  } },
  'TC-F05-09': { source: 'PA4 Table 3.1.4 (campaign status); Table 3.2.11 R4', run: async (e) => {
    const org = await e.user(ORG), page = await e.user(DONOR1);
    for (const status of ['DRAFT', 'PENDING_APPROVAL', 'REJECTED', 'CLOSED']) { const { id } = await F(org, status);
      const answer = await post(page, id, { amount: '100000' }), c = await F(org, status);
      e.check(answer.status === 409 && c.raised === 0, `${status}: refused with HTTP 409; the amount raised is unchanged.`, `${status}: HTTP ${answer.status}, raised ${c.raised}`); }
    e.check((await boot(page)).balance === 1000000, 'The wallet is unchanged.');
  } },
  'TC-F05-10': { source: 'PA4 Table 3.1.4 (campaign deadline); Table 3.2.11 R4',
    // The API closes expired campaigns when it starts; the trigger keeps F7 Approved so that the check of the donation itself is tested.
    sql: [`create function keep_f7() returns trigger language plpgsql as $$ begin if old.title='Fixture F7' and new.status<>old.status then return old; end if; return new; end $$`, 'create trigger keep_f7 before update on campaign for each row execute function keep_f7()'], run: async (e) => {
      const page = await e.user(DONOR1), all = (await boot(page)).campaigns;
      for (const [name, label, status] of [['F5', 'Deadline D + 1', 201], ['F6', 'Deadline D', 201], ['F7', 'Deadline D - 1', 409]]) {
        const c = all.find((x) => x.title === 'Fixture ' + name), answer = await post(page, c.id, { amount: '10000' });
        e.check(c.status === 'Approved' && answer.status === status, `${label}: ${status === 201 ? 'accepted' : 'refused with HTTP 409'}.`, `${label}: status ${c.status}, HTTP ${answer.status}`); }
      e.check((await boot(page)).balance === 980000, 'Only the two accepted donations are deducted from the wallet.');
    } },
  'TC-F05-11': { source: 'PA4 Table 4.2.19; Table 3.2.12 R3-R5; Table 3.2.13 R3', run: async (e) => {
    for (const [stage, event, table] of [['donation insert', 'insert', 'donation'], ['wallet deduction', 'update', 'wallet'], ['campaign total update', 'update', 'campaign']]) {
      await e.change([...hookOff, ...failOn(event, table)]);
      const page = await e.user(DONOR1), { id } = await F(page, 'F1'), before = await state(page, id);
      const shown = await donate(page, id, { amount: 100000 }); await e.shot(page);
      e.check(shown.includes(FAILED), `${stage} fails: “${FAILED}” is shown.`, `${stage} fails: “${shown}” is shown.`);
      const after = await state(page, id); await open(page, `/campaigns/${id}?tab=Donors`);
      e.check(before.wallet === 1000000 && before.raised === 2000000 && same(before, after) && await page.locator('table tbody tr').count() === before.records, `${stage} fails: wallet 1,000,000 VND, raised 2,000,000 VND, no new donation and no new entry in the donor list.`, `${stage} fails: before ${JSON.stringify(before)}, after ${JSON.stringify(after)}`);
    }
  } },
  'TC-F05-12': { source: 'PA4 Table 3.2.13 R1; AC-F05-09', run: async (e) => {
    const page = await e.user(DONOR2), { id } = await F(page, 'F1'), shown = await donate(page, id, { amount: 50000, anonymous: true });
    const guest = await e.user(); await open(guest, `/campaigns/${id}?tab=Donors`); const row = flat(await guest.locator('table tbody tr').filter({ hasText: vnd(50000) }).first().innerText()); await e.shot(guest);
    e.check(shown === 'success' && row.includes('Anonymous') && !(await main(guest)).includes('Donor Two'), 'The public donor list shows “Anonymous” and not the name.', `${shown}; row: ${row}`);
    e.check(!JSON.stringify(await donors(guest, id)).includes('Donor Two'), 'The API answer does not contain the name.');
  } },
  'TC-F05-13': { source: 'PA4 Table 3.1.4 (0, 1, 199 and 200 characters)', run: async (e) => {
    const page = await e.user(DONOR1), { id } = await F(page, 'F1');
    for (const n of [0, 1, 199, 200]) { const message = 'x'.repeat(n), shown = await donate(page, id, { amount: 10000 + n, message });
      const saved = (await donors(page, id)).items.find((d) => Number(d.amount) === 10000 + n);
      e.check(shown === 'success' && saved && (saved.message || '') === message, `${n} characters: accepted and saved.`, `${n} characters: ${shown}`); }
    await e.shot(page);
  } },
  'TC-F05-14': { source: 'PA4 Table 3.2.11 R6; Table 3.1.4 (201 characters)', run: async (e) => {
    const page = await e.user(DONOR1), { id } = await F(page, 'F1'), before = await state(page, id);
    await form(page, id, { amount: 100000, message: 'x'.repeat(201) });
    let shown = (await main(page)).includes(LONG) ? LONG : '';
    if (!shown && !await button(page, 'Continue').isDisabled()) { await next(page); await next(page); shown = await confirm(page); }
    await e.shot(page);
    e.check(shown && shown !== 'success' && /200/.test(shown), 'Refused; an error about the limit of 200 characters is shown.', 'Shown: ' + shown);
    if (shown !== LONG) e.note = `The message is “${shown}” after Confirm; PA3 Table 6.2.5 #3 has “${LONG}” on input.`;
    e.check(same(before, await state(page, id)), 'The wallet, the records and the amount raised are unchanged.');
  } },
  'TC-F05-15': { source: 'PA4 title; AC-F05-02', run: async (e) => {
    const page = await e.user(DONOR1), { id } = await F(page, 'F1'); await post(page, id, { amount: '500000' });
    const guest = await e.user(); await open(guest, '/campaigns/' + id); const text = await main(guest), bar = await guest.getByRole('progressbar').first().getAttribute('aria-valuenow'); await e.shot(guest);
    e.check(text.includes(vnd(2500000)) && text.includes('25% funded') && bar === '25', 'The guest sees 2,500,000 VND, 25% and the progress bar at 25%.', `Bar ${bar}; ${text.slice(0, 300)}`);
  } },
  'TC-F05-16': { source: 'PA4 title; UC-17 A1', run: async (e) => {
    const guest = await e.user(), { id } = await F(guest, 'F2'); await open(guest, '/campaigns/' + id); const text = await main(guest), bar = await guest.getByRole('progressbar').first().getAttribute('aria-valuenow'); await e.shot(guest);
    e.check(/(^| )0 ?₫/.test(text) && text.includes('0% funded') && bar === '0', 'The amount raised is 0 and the progress is 0%.', `Bar ${bar}; ${text.slice(0, 300)}`);
  } },
  'TC-F05-17': { source: 'PA4 title; AC-F05-07; BR-14', run: async (e) => { const page = await e.user(DONOR1); await historyChecks(e, page); } },
  'TC-F05-18': { source: 'PA4 Table 4.2.20', sql: failOn('update', 'wallet'), run: async (e) => {
    const page = await e.user(DONOR1), { id } = await F(page, 'F1'), shown = await donate(page, id, { amount: 50000 }); await e.shot(page);
    e.check(shown.includes(FAILED), `Step 1: “${FAILED}” is shown.`, `Step 1: “${shown}” is shown.`);
    await historyChecks(e, page);
    const text = flat(await history(page).innerText());
    e.check(!text.includes(vnd(50000)) && !text.includes(vnd(300000)), 'The failed attempt and the donation of the other donor are not listed.', text);
  } },
  'TC-F05-19': { source: 'PA4 title; UC-18 A1', run: async (e) => {
    const page = await e.user(DONOR2); await open(page, '/donations'); const text = await main(page); await e.shot(page);
    e.check(/Your impact starts here/.test(text), 'An empty-state message is shown.', text.slice(0, 300));
  } },
  'TC-F05-20': { source: 'PA4 title; PA3 §8 row 13', run: async (e) => {
    const page = await e.user(DONOR1), { id } = await F(page, 'F1'), before = await state(page, id), donationId = randomUUID();
    const first = await post(page, id, { donationId, amount: '100000' }), second = await post(page, id, { donationId, amount: '100000' }); let now = await state(page, id);
    e.check(first.status === 201 && second.status === 200 && now.records === before.records + 1 && now.wallet === 900000, 'The same UUID sent twice: one donation, one deduction.', `HTTP ${first.status}, ${second.status}; ${JSON.stringify(now)}`);
    // The answer of the first confirmation is lost, then the donor confirms again.
    await toConfirm(page, id, { amount: 100000 }); let lost = false;
    await page.route('**/donations', async (route) => { if (lost || route.request().method() !== 'POST') return route.continue(); lost = true; await route.fetch(); await route.abort(); });
    const message = await confirm(page); await button(page, 'Dismiss message').click().catch(() => {}); const retry = await confirm(page); await e.shot(page); now = await state(page, id);
    e.check(lost && retry === 'success' && now.records === before.records + 2 && now.wallet === 800000, 'The answer is lost and the donor confirms again: still one donation.', `${message} / ${retry}; ${JSON.stringify(now)}`);
  } },
  'TC-F05-21': { source: 'PA4 title; BR-11', run: async (e) => {
    const a = await e.user(DONOR1), b = await e.user(DONOR2), { id } = await F(a, 'F1'), before = await state(a, id);
    const one = await Promise.all([a, b].flatMap((page) => [1, 2, 3].map(() => post(page, id, { amount: '100000' })))); let now = await state(a, id);
    e.check(one.every((x) => x.status === 201) && now.raised === before.raised + 600000 && now.records === before.records + 6 && now.wallet === 700000, 'Six donations of two donors at the same time: total, records and wallets agree.', `${one.map((x) => x.status)}; ${JSON.stringify(now)}`);
    const two = await Promise.all([1, 2].map(() => post(a, id, { amount: '700000' }))); now = await state(a, id);
    e.check(two.map((x) => x.status).sort().join() === '201,409' && now.wallet === 0, 'Two donations that together exceed the wallet: one succeeds, one is refused; the wallet is not negative.', `${two.map((x) => x.status)}; wallet ${now.wallet}`);
    e.note = 'PGlite runs transactions one after another. Row locks under real concurrency need a PostgreSQL server.';
  } },
  'TC-F05-22': { source: 'PA4 title; Table 2.5 (F3)', run: async (e) => {
    const page = await e.user(DONOR1), { id } = await F(page, 'F3'); await post(page, id, { amount: '200000' });
    const shown = await donate(page, id, { amount: 100000 }), now = await state(page, id); await open(page, '/campaigns/' + id); const bar = await page.getByRole('progressbar').first().getAttribute('aria-valuenow'); await e.shot(page);
    e.check(shown === 'success' && now.raised === 10200000, 'The goal is passed (10,100,000 of 10,000,000 VND) and a further donation succeeds.', `${shown}; raised ${now.raised}`);
    e.check(Number(bar) <= 100, 'The progress bar stays at 100%.', 'Bar ' + bar);
  } },
  'TC-F05-23': { source: 'PA4 Table 3.2.13 R2', run: async (e) => {
    const page = await e.user(DONOR2), { id } = await F(page, 'F1'), shown = await donate(page, id, { amount: 50000 });
    const guest = await e.user(); await open(guest, `/campaigns/${id}?tab=Donors`); const row = flat(await guest.locator('table tbody tr').filter({ hasText: vnd(50000) }).first().innerText()); await e.shot(guest);
    e.check(shown === 'success' && row.includes('Donor Two'), 'The public donor list shows the donor name.', `${shown}; row: ${row}`);
  } },
  'TC-F05-24': { source: 'PA4 title; BR-18, NFR-02', run: async (e) => {
    const page = await e.user(); await open(page, '/donations'); const text = await main(page); await e.shot(page);
    e.check(/Sign in to continue/.test(text) && !text.includes('Contribution history'), 'My donations asks the guest to log in and shows no history.', text.slice(0, 200));
    e.check((await page.request.get('/api/donations')).status() === 401, 'A direct request is refused with HTTP 401.');
  } },
  'TC-F05-25': { source: 'PA4 Table 3.2.12 R2; UC-16 E5', run: async (e) => {
    const page = await e.user(DONOR1), org = await e.user(ORG), { id } = await F(page, 'F1'); await toConfirm(page, id, { amount: 100000 });
    const closed = await org.request.post(`/api/web/campaigns/${id}/close`, { data: {} }), before = await state(page, id), shown = await confirm(page); await e.shot(page);
    e.check(closed.ok() && shown !== 'success' && /accept/.test(shown), 'The donation is refused and an error is shown.', 'Shown: ' + shown);
    e.check(same(before, await state(page, id)), 'The wallet, the records and the amount raised are unchanged.');
    if (!/no longer accepts donations/.test(shown)) e.note = `The message is “${shown}”; PA3 Table 6.2.5 #6 (E5) has “This campaign no longer accepts donations. Nothing was deducted from your demo wallet. Choose another campaign to support.”`;
  } },
  'TC-F05-26': { source: 'PA4 title; UC-16 A1', run: async (e) => {
    const page = await e.user(DONOR1), { id } = await F(page, 'F1'), before = await state(page, id); await toConfirm(page, id, { amount: 100000 });
    await button(page, 'Back').click(); await button(page, 'Back').click(); await amountField(page).fill('200000'); await next(page);
    e.check((await main(page)).includes(vnd(800000)), 'The balance after the donation is calculated again: 800,000 VND.');
    await next(page); const shown = await confirm(page), now = await state(page, id); await e.shot(page);
    e.check(shown === 'success' && now.wallet === 800000 && now.raised === before.raised + 200000 && now.records === before.records + 1, 'One donation of 200,000 VND is recorded.', `${shown}; ${JSON.stringify(now)}`);
  } },
  'TC-F05-27': { source: 'PA4 title; UC-16 A2', run: async (e) => {
    const page = await e.user(DONOR1), { id } = await F(page, 'F1'), before = await state(page, id); await toConfirm(page, id, { amount: 100000 });
    await page.getByRole('link', { name: 'Back to campaign' }).first().click(); await page.waitForURL(new RegExp(`/campaigns/${id}$`)); await e.shot(page);
    e.check(true, 'The campaign page opens.'); e.check(same(before, await state(page, id)), 'No donation is recorded.');
  } },
  'TC-F05-28': { source: 'PA4 title; UC-17 A2', run: async (e) => {
    const guest = await e.user(), page = await e.user(DONOR1), { id } = await F(page, 'F1'); await open(guest, '/campaigns/' + id); const before = await main(guest);
    await post(page, id, { amount: '300000' }); await guest.reload(); await guest.getByText(vnd(2300000)).first().waitFor({ timeout: 6000 }).catch(() => {}); const after = await main(guest); await e.shot(guest);
    e.check(before.includes(vnd(2000000)) && after.includes(vnd(2300000)) && after.includes('23% funded'), 'After a refresh the page shows 2,300,000 VND and 23%.', after.slice(0, 300));
  } },
  'TC-F05-29': { source: 'PA4 title; UC-17 E1', run: async (e) => {
    const guest = await e.user(), { id } = await F(guest, 'F1'); await e.stopApi(); await open(guest, '/campaigns/' + id); const text = await main(guest); await e.shot(guest);
    e.check(/Cannot connect to ImpactHub/.test(text), 'The API is stopped: an error message is shown.', text.slice(0, 200));
    await e.startApi(); await guest.route('**/donors*', (route) => route.abort()); await open(guest, `/campaigns/${id}?tab=Donors`); const list = await main(guest); await e.shot(guest);
    e.check(!/No contributions yet/.test(list), 'Only the donor list cannot be retrieved: an error message is shown.', 'Only the donor list cannot be retrieved: “No contributions yet” is shown although the campaign has 3 donations.');
  } },
  'TC-F05-30': { source: 'PA4 title; UC-17 E2', run: async (e) => {
    const guest = await e.user(), { id } = await F(guest, 'F1');
    await guest.route('**/api/web/bootstrap', async (route) => { const answer = await route.fetch(), json = await answer.json(); json.campaigns.find((c) => c.id === id).goal = 0; await route.fulfill({ response: answer, json }); });
    await open(guest, '/campaigns/' + id); const text = await main(guest); await e.shot(guest);
    e.check(text.includes('Fixture F1'), 'The campaign information is shown.', text.slice(0, 200));
    e.check(/progress (is |cannot|could not|unavailable)|cannot be calculated|not available/i.test(text), 'A message says that the progress cannot be calculated.', 'No message; the page shows: ' + (text.match(/raised of.{0,60}/) || [''])[0]);
    e.note = 'Simulated: the goal in the answer of the API is changed to 0.';
  } },
  'TC-F05-31': { source: 'PA4 title; UC-18 A2', run: async (e) => {
    const page = await e.user(DONOR1); await open(page, '/donations'); const link = page.locator('main').getByRole('link', { name: 'Explore campaigns' }), found = await link.count(); await e.shot(page);
    e.check(found, 'My donations offers Explore campaigns.', 'My donations of a donor with donations has no Explore campaigns link.');
    if (found) { await link.first().click(); await page.waitForURL(/\/campaigns$/); e.check(true, 'The campaign list opens.'); }
  } },
  'TC-F05-32': { source: 'PA4 title; UC-18 E1', run: async (e) => {
    const page = await e.user(DONOR1); await e.stopApi(); await open(page, '/donations'); const text = await main(page); await e.shot(page);
    e.check(/Cannot connect to ImpactHub/.test(text), 'An error message is shown.', text.slice(0, 200));
  } },
};

/** AC-F05-07 for donor1: 300,000 VND, 2 campaigns, 2 donations. */
async function historyChecks(e, page) {
  await open(page, '/donations'); const text = await main(page), head = flat(await history(page).locator('thead').innerText()), rows = (await history(page).locator('tbody tr').allInnerTexts()).map(flat); await e.shot(page);
  e.check(text.includes(vnd(300000)) && rows.length === 2, 'My donations shows a total of 300,000 VND and 2 donations.', `${rows.length} rows; ${text.slice(0, 250)}`);
  e.check(/campaigns supported/i.test(text), 'The number of campaigns supported (2) is shown.', 'The number of campaigns supported is not shown.');
  e.check(/campaign/i.test(head) && /amount/i.test(head) && /status/i.test(head) && rows.every((r) => /Fixture F/.test(r) && /Successful/.test(r)), 'Each donation shows campaign, amount and status.', head);
  e.check(rows.every((r) => /\d{1,2}:\d{2}/.test(r)), 'Each donation shows date and time.', rows.join(' / '));
  e.check(/method/i.test(head), 'Each donation shows the method.', 'The method is not shown; the columns are: ' + head);
  e.check(await history(page).getByRole('button').count() === 0, 'There is no option to cancel a donation.');
}
