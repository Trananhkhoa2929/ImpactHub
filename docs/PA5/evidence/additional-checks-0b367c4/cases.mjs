// Supplementary checks: behaviour of PA2 or of the extensions that no PA4 case covers. PA4 is not changed.
import { day, sleep } from './harness.mjs';
import { ADMIN, DONOR, ORG, act, api, boot, button, decide, edit, fill, item, mine, open, own, publicTitles, settle, stored, text } from './screens.mjs';
const SCHOOL = 'School supplies for rural students', FLOOD = 'Emergency relief for flood victims', SECOND = 'Fixture second active', CLOSED = 'Fixture closed campaign';
const VOL = 'volunteer1@impacthub.test';
const user = (email, name, role) => [`insert into user_account(email,password_hash,full_name) select '${email}',password_hash,'${name}' from user_account where email='${DONOR}'`,
  `insert into user_role(user_id,role_id) select u.id,r.id from user_account u, role r where u.email='${email}' and r.name='${role}'`];
const donate = (page, id, amount = '10000') => api(page, 'POST', `/campaigns/${id}/donations`, { donationId: crypto.randomUUID(), amount });
const toast = async (page) => (await page.locator('.rb-toast').innerText().catch(() => '')).trim();
const cards = (page) => page.locator('.rb-grid .rb-card-title, .rb-grid h3').allInnerTexts();
export const cases = {
  'UC-11-A5': { source: 'PA2 UC-11 A5; BR-09, BR-10; PA3 §4.5', sql: [`update campaign set deadline='${day(-1)}' where title='${SCHOOL}'`, `update campaign set deadline='${day(0)}' where title='${SECOND}'`,
    `insert into donation(id,donor_id,campaign_id,amount) select gen_random_uuid(),u.id,c.id,20000 from user_account u,campaign c where u.email='${DONOR}' and c.title='${SCHOOL}'`, `update campaign set amount_raised=amount_raised+20000 where title='${SCHOOL}'`], run: async (e) => {
    const guest = await e.user(), titles = await publicTitles(guest), c = await stored(guest, SCHOOL), today = await stored(guest, SECOND);
    e.check(c?.status === 'Closed', 'Deadline yesterday: the campaign is Closed without an action of the organizer.', 'Status ' + c?.status);
    e.check(today?.status === 'Approved', 'Deadline today: the campaign is still Approved.', 'Status ' + today?.status);
    e.check(titles.includes(SCHOOL), 'The Closed campaign is still in the public list.');
    await open(guest, '/campaigns/' + c.id); const page = await text(guest); await e.shot(guest, true);
    e.check(/Closed/.test(page) && /520\.000 ₫/.test(page), 'The detail page shows Closed and the total of 520.000 ₫.', page.slice(0, 300));
    e.check(!await button(guest, 'Donate now').count(), 'Donate now is not shown.');
    await button(guest, 'Donors').click(); await sleep(500);
    e.check(/20\.000 ₫/.test(await text(guest)), 'The donation history is kept in the donor list.'); await e.shot(guest);
    const donor = await e.user(DONOR), a = await donate(donor, c.id);
    e.check(a.status === 409, 'A direct donation request is refused with HTTP 409.', 'HTTP ' + a.status);
    e.check([200, 201].includes((await donate(donor, today.id)).status), 'Deadline today: a donation is accepted.');
    const org = await e.user(ORG), row = await mine(org, SCHOOL); await e.shot(org);
    e.check(row.status === 'Closed' && row.Edit === 'not offered' && row.Close === 'not offered', 'My campaigns shows Closed without Edit and Close.', JSON.stringify(row));
  } },
  'VOLUNTEER-ROLE': { source: 'PA2 FR-01.4, BR-01; PA4 Table 2.4 (volunteer1)', sql: user(VOL, 'Vera Volunteer', 'VOLUNTEER'), run: async (e) => {
    const p = await e.user(VOL), c = await stored(p, SCHOOL);
    const roles = (await boot(p)).account.roles; e.check(roles.join() === 'VOLUNTEER', 'The account has the Volunteer role only.', roles.join());
    await open(p, '/campaigns/create'); e.check(/organizer role is required/i.test(await text(p)), 'Create campaign: an organizer role is required.', (await text(p)).slice(0, 150)); await e.shot(p);
    await open(p, `/campaigns/${c.id}/donate`); e.check(/donor role is required/i.test(await text(p)), 'Donation page: a donor role is required.', (await text(p)).slice(0, 150)); await e.shot(p);
    for (const u of ['/admin/campaigns', '/admin/reports', '/admin/users']) { await open(p, u); e.check(/Administrator access required/i.test(await text(p)), u + ': administrator access required.', (await text(p)).slice(0, 150)); }
    for (const [m, u, d] of [['POST', '/web/campaigns', { title: 'x', status: 'Draft' }], ['POST', `/campaigns/${c.id}/donations`, { donationId: crypto.randomUUID(), amount: '10000' }], ['GET', '/users', undefined], ['GET', '/admin/campaigns/pending', undefined], ['GET', '/admin/reports', undefined], ['GET', '/my/campaigns', undefined], ['GET', '/donations', undefined]]) {
      const a = await api(p, m, u, d); e.check(a.status === 403, `${m} ${u.replace(c.id, '{id}')}: HTTP 403.`, `${m} ${u}: HTTP ${a.status}`); }
    await open(p, '/profile'); e.check((await text(p)).includes('Vera Volunteer'), 'The own profile opens.');
    e.check((await api(p, 'POST', '/web/posts', { title: '', body: 'Post of a volunteer', image: '' })).status === 201, 'A forum post is accepted: every logged-in user may post.');
  } },
  'LIST-CONTROLS': { source: 'Extension: PA5 Table 2.3 row 8 (category filter); search, sort and Load more of the campaign list', run: async (e) => {
    const p = await e.user(); const all = await publicTitles(p), data = (await boot(p)).campaigns.filter((c) => ['Approved', 'Closed'].includes(c.status));
    for (const cat of [...new Set(data.map((c) => c.category))]) { await open(p, '/campaigns'); await button(p, cat).click(); await sleep(300); const t = await cards(p), want = data.filter((c) => c.category === cat).map((c) => c.title);
      e.check(t.length === Math.min(6, want.length) && t.every((x) => want.includes(x)), `Category ${cat}: exactly the ${want.length} matching campaigns.`, `${cat}: ${t}`); }
    await e.shot(p);
    await open(p, '/campaigns'); await p.getByLabel('Search', { exact: true }).fill('SCHOOL supplies'); await sleep(400); let t = await cards(p);
    e.check(t.length === 1 && t[0] === SCHOOL, 'Search by title, in any case: one campaign.', String(t));
    const org = data.find((c) => c.title === 'Clean water for Ha Giang schools').organizer; await p.getByLabel('Search', { exact: true }).fill(org); await sleep(400); t = await cards(p);
    e.check(t.length === data.filter((c) => c.organizer === org).length && t.length > 0, 'Search by organizer: the campaigns of this organizer.', String(t));
    await p.getByLabel('Search', { exact: true }).fill('zzzz'); await sleep(400); await button(p, 'Clear filters').click(); await sleep(400);
    e.check((await cards(p)).length === Math.min(6, all.length), 'Clear filters shows the list again.');
    const sorts = { Name: (a, b) => a.title.localeCompare(b.title), 'Most funded': (a, b) => b.raised - a.raised, 'Most urgent': (a, b) => a.days - b.days };
    for (const s in sorts) { await open(p, '/campaigns?more=true&sort=' + encodeURIComponent(s)); const got = (await cards(p)).map((x) => data.find((c) => c.title === x)); await e.shot(p, true);
      e.check(got.length === data.length && got.every((c, i) => !i || sorts[s](got[i - 1], c) <= 0), `Sort by ${s}: the order is correct.`, `${s}: ${got.map((c) => c?.title + '/' + c?.days + '/' + c?.raised + '/' + c?.status)}`);
      if (s === 'Most urgent') e.note = 'Most urgent order: ' + got.map((c) => `${c.title} (${c.status}, ${c.days} days)`).join('; '); }
  } },
  'SHARE-UPDATES': { source: 'Extension: PA5 Table 2.3 row 9', run: async (e) => {
    const p = await e.user(DONOR), c = await stored(p, SCHOOL); await p.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: e.url });
    await open(p, '/campaigns/' + c.id); await button(p, 'Share').click(); await button(p, 'Copy link').click(); await sleep(300);
    e.check(/Link copied/.test(await toast(p)), '“Link copied.” is shown.', await toast(p)); const link = await p.evaluate(() => navigator.clipboard.readText());
    e.check(link === e.url + '/campaigns/' + c.id, 'The link is the address of the campaign.', link);
    const g = await e.user(); await open(g, link); e.check((await text(g)).includes(SCHOOL), 'The link opens the campaign for a guest.');
    await button(g, 'Updates').click(); await sleep(300); e.check(/No organizer updates yet/.test(await text(g)), 'The Updates tab says that there are no updates.'); await e.shot(g);
    await open(g, `/campaigns/${c.id}/progress`); const t = await text(g); e.check(t.includes('500.000 ₫') && t.includes(SCHOOL), 'The progress page shows the same total as the detail page.', t.slice(0, 200)); await e.shot(g, true);
  } },
  'OWN-CAMPAIGN': { source: 'Extension: PA5 Table 2.3 row 10', sql: [`update campaign set organizer_id=(select id from user_account where email='${ADMIN}') where title='${FLOOD}'`, ...user('admin2@impacthub.test', 'Second Admin', 'ADMIN')], run: async (e) => {
    const p = await e.user(ADMIN), c = await stored(p, FLOOD); await open(p, '/admin/campaigns/' + c.id); await e.shot(p); const page = await text(p);
    const can = await button(p, 'Confirm decision').count(); let msg = ''; if (can) { msg = await decide(p, 'Approve'); await e.shot(p); }
    e.check(!can || /cannot review your own/i.test(msg), can ? `The decision is refused: “${msg}”` : 'No decision is offered on the own campaign.', msg || page.slice(0, 200));
    const a = await api(p, 'POST', `/admin/campaigns/${c.id}/decision`, { decision: 'APPROVED' }); e.check(a.status === 403, 'POST …/decision returns HTTP 403.', 'HTTP ' + a.status);
    e.check((await stored(p, FLOOD)).status === 'Pending', 'The campaign is still Pending.');
    const b = await e.user('admin2@impacthub.test'); e.check((await api(b, 'POST', `/admin/campaigns/${c.id}/decision`, { decision: 'APPROVED' })).status === 200, 'Another administrator can approve it.');
  } },
  'OWN-POST': { source: 'Rule of the application: an administrator does not moderate reports about an own post', sql: [`insert into post(author_id,title,content,status) select id,'','Post of the administrator','PUBLISHED' from user_account where email='${ADMIN}'`,
    `insert into post_report(post_id,reporter_id,reason) select p.id,u.id,'Reported for the test' from post p,user_account u where p.content='Post of the administrator' and u.email='${DONOR}'`, ...user('admin2@impacthub.test', 'Second Admin', 'ADMIN')], run: async (e) => {
    const p = await e.user(ADMIN), post = (await boot(p)).posts.find((x) => x.body === 'Post of the administrator'); await open(p, '/admin/reports/' + post.id); await e.shot(p); e.note = 'Review page: ' + (await text(p)).replace(/\s+/g, ' ').slice(0, 400);
    const a = await api(p, 'POST', `/admin/reports/${post.id}/decision`, { decision: 'HIDDEN', action: 'HIDDEN' }), w = await api(p, 'POST', `/web/posts/${post.id}/moderate`, { action: 'hide' });
    e.check(a.status === 403 && w.status === 403, `The decision is refused (HTTP ${a.status}/${w.status}: ${a.message || w.message}).`, `HTTP ${a.status} ${a.message} / ${w.status} ${w.message}`);
    await open(p, '/admin/reports/' + post.id); await button(p, 'Hide post').click(); const said = await act(p, () => button(p, 'Confirm action').click()); await e.shot(p); e.check(/cannot moderate reports about your own post/i.test(said), 'The page shows the refusal.', said);
    e.check((await boot(p)).posts.find((x) => x.id === post.id).status === post.status, 'The post is unchanged.');
  } },
  'POST-TITLE': { source: 'Extension: PA5 Table 2.3 row 12', run: async (e) => {
    const p = await e.user(DONOR); const publish = async (title, body) => { await open(p, '/community/create'); await p.getByLabel('Post title (optional)').fill(title); await p.getByLabel('Post content (required)').fill(body); const b = p.getByRole('button', { name: /^(Publish|Post)/ }).last(); const m = await act(p, () => b.click()); return m; };
    const t160 = 'T'.repeat(160), t161 = 'U'.repeat(161); await publish(t160, 'Body A'); await sleep(500); const one = (await boot(p)).posts.find((x) => x.body === 'Body A'); e.check(one?.title === t160, 'Title of 160 characters: the post is published with it.', JSON.stringify(one)?.slice(0, 200)); await e.shot(p);
    const m = await publish(t161, 'Body B'); await sleep(400); await e.shot(p); e.check(!(await boot(p)).posts.some((x) => x.body === 'Body B'), `Title of 161 characters: refused (“${m}”).`, 'published');
    await publish('', 'Body without a title'); await sleep(500); await open(p, '/community'); e.check((await text(p)).includes('Body without a title'), 'A post without a title is listed with its text.');
  } },
  'CATEGORY-CHANGE': { source: 'Extension: PA5 Table 2.3 row 8; BR-09', run: async (e) => {
    const p = await e.user(ORG); const c = await stored(p, SECOND); await edit(p, SECOND); const box = p.getByLabel(/^Category/); const options = await box.locator('option').allInnerTexts().catch(() => []);
    await box.selectOption({ label: options.find((o) => o && o !== c.category && o !== 'All') }); const m = await fill(p, {}, 'Send for review'); await e.shot(p); const after = await stored(p, SECOND);
    e.check(after.status === 'Pending' && after.category !== c.category, 'After a change of the category the campaign is Pending again.', m + ' ' + JSON.stringify([after.status, c.category, after.category]));
  } },
  'WORKSPACE-FILTERS': { source: 'Search and filters of My campaigns, Campaign approval and Manage users', sql: user(VOL, 'Vera Volunteer', 'VOLUNTEER'), run: async (e) => {
    const p = await e.user(ORG), rows = await own(p);
    for (const s of ['Draft', 'Pending', 'Approved', 'Rejected', 'Closed']) { await open(p, '/my-campaigns'); await p.locator('.rb-filter select').selectOption(s); await sleep(300); const t = await p.locator('article.rb-own-item .rb-card-title').allInnerTexts(), w = rows.filter((r) => r.status === s).map((r) => r.title);
      e.check(t.length === w.length && t.every((x) => w.includes(x)), `My campaigns, ${s}: ${w.length} campaign(s).`, `${s}: ${t}`); }
    const a = await e.user(ADMIN), data = await boot(a); for (const s of ['Pending', 'Approved', 'Rejected']) { await open(a, '/admin/campaigns'); await a.locator('.rb-filter select').selectOption(s); await sleep(300); const n = await a.locator('tbody tr').count(), w = data.campaigns.filter((c) => c.status === s).length; e.check(n === w, `Campaign approval, ${s}: ${w} campaign(s).`, `${s}: ${n} of ${w}`); }
    for (const s of ['Admin', 'Organizer', 'Volunteer']) { await open(a, '/admin/users'); await a.locator('.rb-filter select').selectOption(s); await sleep(300); const r = await a.locator('tbody tr').allInnerTexts(); e.check(r.length > 0 && r.every((x) => x.includes(s)), `Manage users, role ${s}: ${r.length} account(s), all with this role.`, `${s}: ${r}`); }
    await open(a, '/admin/users'); await a.getByLabel('Search by name or email').fill('vera'); await sleep(300); const r = await a.locator('tbody tr').allInnerTexts(); e.check(r.length === 1 && /Vera/.test(r[0]), 'Manage users, search by name: one account.', String(r)); await e.shot(a);
  } },
  'UNSIGNED-TOKEN': { source: 'NFR-02; supplement to TC-F01-32', run: async (e) => {
    const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), now = Math.floor(Date.now() / 1000), admin = await e.user(ADMIN), id = (await boot(admin)).account.id;
    const t = `${b({ alg: 'none', typ: 'JWT' })}.${b({ sub: id, iat: now, exp: now + 7200 })}.`;
    for (const u of ['/users', '/admin/reports', '/donations']) { const r = await fetch(e.url + '/api' + u, { headers: { Authorization: 'Bearer ' + t } }); e.check(r.status === 401, `${u} with an unsigned token of the administrator: HTTP 401.`, 'HTTP ' + r.status); }
  } },
  'PUBLIC-PAGES': { source: 'Home and About pages; not part of a use case', run: async (e) => {
    const p = await e.user(), errors = []; p.on('pageerror', (x) => errors.push(String(x))); const seen = new Set();
    for (const u of ['/', '/about']) { await open(p, u); await e.shot(p, true); for (const h of await p.locator('a[href^="/"]').evaluateAll((l) => l.map((a) => a.getAttribute('href')))) seen.add(h.split('#')[0] || '/'); }
    const bad = []; for (const h of seen) { const r = await p.goto(h); await settle(p); const t = await text(p); if (r.status() !== 200 || /page (could )?not (be )?found|404/i.test(t)) bad.push(h); }
    e.check(!bad.length, `All ${seen.size} internal links of Home and About open a page.`, 'Broken: ' + bad); e.check(!errors.length, 'No script error occurs.', errors.join(' | '));
  } },
  'VNPAY-HISTORY': { source: 'PA2 FR-05.3 (method) for the VNPay extension; PA5 Table 2.3 row 6', sql: [`insert into donation(id,donor_id,campaign_id,amount,method) select gen_random_uuid(),u.id,c.id,30000,'SANDBOX_GATEWAY' from user_account u,campaign c where u.email='${DONOR}' and c.title='${SCHOOL}'`, `insert into donation(id,donor_id,campaign_id,amount,method) select gen_random_uuid(),u.id,c.id,40000,'DEMO_WALLET' from user_account u,campaign c where u.email='${DONOR}' and c.title='${SECOND}'`], run: async (e) => {
    const p = await e.user(DONOR); await open(p, '/donations'); await e.shot(p, true); const rows = await p.locator('tbody tr').allInnerTexts(); const v = rows.find((r) => /30\.000/.test(r)), w = rows.find((r) => /40\.000/.test(r));
    e.check(v && /VNPay simulator/.test(v) && !/Demo wallet/i.test(v) && v.includes(SCHOOL) && /Successful/.test(v), 'A donation paid in the VNPay step shows the method “VNPay simulator”, with its campaign, amount and status.', v || rows.join(' / '));
    e.check(w && /Demo wallet/i.test(w) && !/VNPay/.test(w), 'A donation from the wallet shows the method “Demo wallet”.', w);
  } },
};
