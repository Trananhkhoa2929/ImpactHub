// TC-F02-01 to TC-F02-18 (PA4 Table 4.1.2) and TC-F04-15 to TC-F04-21 (Table 4.1.4). `source` names where the expected result comes from.
import { sleep, DONOR1, DONOR2, DONOR, ADMIN } from './harness.mjs';

const button = (page, name) => page.getByRole('button', { name, exact: true }).filter({ visible: true });
const flat = (value) => value.replace(/\s+/g, ' ').trim();
const main = async (page) => flat(await page.locator('main.rb-main').innerText());
async function open(page, url) {
  await page.goto(url);
  await page.waitForFunction(() => { const m = document.querySelector('main.rb-main'); return m && m.innerText.trim().length > 5 && !/^\s*Loading/.test(m.innerText); });
  await sleep(300);
}
const boot = async (page) => (await page.request.get('/api/web/bootstrap')).json();
const ids = async (page) => Object.fromEntries((await boot(page)).posts.map((p) => [p.body, p.id]));
const link = (id) => '/community/' + id;
const titles = async (page) => (await page.locator('article a.rb-card-title').filter({ visible: true }).allInnerTexts()).map(flat);
const dialog = (page) => page.getByRole('dialog');
/** Waits for a message on the screen; false when it does not appear. */
const sees = (page, text) => page.getByText(text, { exact: true }).filter({ visible: true }).first().waitFor({ timeout: 5000 }).then(() => true, () => false);
const toast = async (page) => flat(await page.locator('.rb-toast').innerText({ timeout: 4000 }).catch(() => 'no message'));
const dismiss = async (page) => { const x = page.getByRole('button', { name: 'Dismiss message' }); if (await x.count()) await x.click(); };
const ID = (text) => `(select id from post where content='${text}')`;
const failOn = (event, ...tables) => [`create or replace function test_fail() returns trigger language plpgsql as $$ begin raise exception 'simulated failure'; end $$`, ...tables.map((t) => `create trigger test_fail before ${event} on ${t} for each row execute function test_fail()`)];
const fill = (length, tag = '') => (`${length} ${tag} ` + 'word '.repeat(1100)).slice(0, length - 1) + '.';
const EMPTY = ['delete from post_report', 'delete from reaction', 'delete from comment', 'delete from post_image', 'delete from post'];
const LENGTH = 'Write between 1 and 5,000 characters.', REASON = 'Write a reason of up to 500 characters.', SENT = 'Report sent. The administrators will review this post.', GONE = 'This post is no longer available.', TWICE = 'You have already reported this post.';
const UPLOAD = 'The image could not be uploaded. Try again or publish without an image.';
const raw = /simulated|trigger|relation|SELECT|INSERT|stack/;
/** The link of a post that is not public shows a message and none of the text. */
async function unavailable(e, page, id, text, label) {
  await open(page, link(id));
  const seen = await main(page);
  await e.shot(page);
  e.check(/unavailable|no longer available/i.test(seen), `${label}: the link shows that the post is unavailable.`, `${label}: the page shows “${seen.slice(0, 160)}”`);
  e.check(!seen.includes(text), `${label}: none of its text is shown.`, `${label}: its text is shown.`);
}
async function search(page, word) {
  await open(page, '/community');
  await page.getByLabel('Search stories').filter({ visible: true }).fill(word);
  await button(page, 'Search').click();
  await sleep(900);
}
const compose = async (page, text) => { await open(page, '/community/create'); await page.getByLabel('Post content (required)').fill(text); };
async function report(page, id, reason) {
  await open(page, link(id));
  await button(page, 'Report').click();
  if (reason !== undefined) await dialog(page).getByLabel('Reason').fill(reason);
}
const png = (size) => { const b = Buffer.alloc(size); Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64').copy(b); return b; };
const jpg = () => { const b = Buffer.alloc(5000); Buffer.from([255, 216, 255, 224]).copy(b); return b; };

export const cases = {
  'TC-F02-01': { source: 'PA4 Table 4.2.5', async run(e) {
    const rows = await e.query("select id,content from post where content like 'Library%'"), id = Object.fromEntries(rows.map((r) => [r.content, r.id]));
    const guest = await e.user();
    await open(guest, '/community');
    const listed = (await titles(guest)).filter((t) => t.startsWith('Library books'));
    await e.shot(guest);
    e.check(listed.join() === 'Library books drive', 'Of the “Library books” posts only “Library books drive” is listed.', 'Listed: ' + listed);
    await guest.getByRole('link', { name: 'Library books drive' }).filter({ visible: true }).click();
    await guest.waitForURL('**' + link(id['Library books drive']));
    await sleep(500);
    const first = await main(guest);
    await guest.reload(); await open(guest, link(id['Library books drive']));
    const second = await main(guest);
    e.check(first.includes('Library books drive') && first === second, 'The detail page opens and shows the same text after a refresh.', `First: ${first.slice(0, 120)}; after the refresh: ${second.slice(0, 120)}`);
    await unavailable(e, guest, id['Library books notice'], 'Library books notice', 'Hidden post');
    await unavailable(e, guest, id['Library books offer'], 'Library books offer', 'Removed post');
    const text = JSON.stringify(await boot(guest));
    e.check(!/Library books (notice|offer|deleted)/.test(text), 'The data sent to a guest does not contain the hidden, removed or deleted posts.', 'The response to a guest contains a post that is not public.');
    for (const [name, value] of [['hidden', 'Library books notice'], ['removed', 'Library books offer']]) {
      const status = (await guest.request.get('/api/posts/' + id[value])).status();
      e.check(status === 404, `GET /api/posts/{id} of the ${name} post returns 404.`, `${name}: HTTP ${status}`);
    }
  } },
  'TC-F02-02': { source: 'PA4 Tables 3.1.2, 3.2.5 (R7) and 3.2.6 (R1, R2)', async run(e) {
    const page = await e.user(DONOR2);
    await search(page, 'library BOOKS');
    const found = await titles(page);
    await e.shot(page);
    e.check(found.join() === 'Library books drive', 'The search “library BOOKS” shows only the public matching post.', 'Shown: ' + found);
    await search(page, 'x');
    e.check(!/Enter a keyword/.test(await main(page)), 'A keyword of 1 character is accepted.', await toast(page));
    await search(page, 'zzz-no-match');
    e.check((await main(page)).includes('No stories found') && !(await titles(page)).length, 'A keyword without a match shows a no-results message.', (await main(page)).slice(0, 200));
    for (const [label, value] of [['empty', ''], ['spaces only', '   ']]) {
      await search(page, value);
      e.check(await sees(page, 'Enter a keyword to search.'), `Keyword ${label}: a keyword is requested.`, await toast(page));
    }
    const guest = await e.user();
    await search(guest, 'Library');
    await e.shot(guest);
    e.check(await dialog(guest).getByRole('heading', { name: 'Welcome back' }).count() === 1, 'A guest who searches is asked to log in.', 'No login is requested.');
    const status = (await guest.request.get('/api/posts?q=Library')).status();
    e.check(status === 401, 'GET /api/posts?q= without a login returns 401.', 'HTTP ' + status);
    const api = await (await page.request.get('/api/posts?q=library')).json();
    e.check(api.items.map((p) => p.content).join() === 'Library books drive', 'The search of the API returns only the public matching post.', JSON.stringify(api.items.map((p) => p.content)));
  } },
  'TC-F02-03': { source: 'PA4 Table 4.2.6', async run(e) {
    const page = await e.user(DONOR1), guest = await e.user(), mine = async () => (await boot(page)).posts.filter((p) => p.mine).length;
    for (const [label, text] of [['0 characters', ''], ['3 spaces', '   '], ['5,001 characters', fill(5001)]]) {
      const before = await mine();
      await compose(page, text);
      await button(page, 'Publish post').click();
      const shown = await sees(page, LENGTH);
      if (label === '3 spaces') await e.shot(page);
      e.check(shown, `${label}: “${LENGTH}” is shown.`, `${label}: ${await toast(page)}`);
      const kept = await page.getByLabel('Post content (required)').inputValue().catch(() => null), after = await mine();
      e.check(page.url().endsWith('/community/create') && kept === text && after === before, `${label}: the form stays open and the number of posts is unchanged.`, `${label}: ${page.url()}, text kept: ${kept === text}, posts ${before} → ${after}`);
    }
    for (const [label, text] of [['1 character', 'k'], ['2 characters', 'kz'], ['4,999 characters', fill(4999)], ['5,000 characters', fill(5000)]]) {
      const before = await mine();
      await compose(page, text);
      await button(page, 'Publish post').click();
      await page.waitForURL(/community\/[0-9a-f-]{36}$/).catch(() => {});
      const id = page.url().split('/').at(-1), after = await mine();
      e.check(after === before + 1, `${label}: one post is published.`, `${label}: posts ${before} → ${after}; ${await toast(page)}`);
      await open(guest, '/community');
      const card = guest.locator('article').filter({ has: guest.locator(`a.rb-card-title[href="${link(id)}"]`) }).filter({ visible: true });
      if (await card.getByText('Continue reading').count()) await card.getByText('Continue reading').click();
      const all = await card.innerText({ timeout: 500 }).catch(() => '');
      if (label === '5,000 characters') await e.shot(guest);
      e.check(flat(all).includes(flat(text)), `${label}: the post is listed in the forum with its full text.`, `${label}: the card shows ${all.length} characters.`);
    }
  } },
  'TC-F02-04': { source: 'PA4 Tables 3.1.2 and 3.2.5 (R4, R6)', async run(e) {
    const page = await e.user(DONOR1), guest = await e.user(), max = 2097152, mine = async () => (await boot(page)).posts.filter((p) => p.mine).length;
    const input = page.locator('input[type=file]');
    for (const [label, name, mimeType, buffer, ok] of [['PNG of 2,097,151 bytes', 'a.png', 'image/png', png(max - 1), 1], ['PNG of 2,097,152 bytes', 'b.png', 'image/png', png(max), 1], ['JPG', 'c.jpg', 'image/jpeg', jpg(), 1],
      ['PNG of 2,097,153 bytes', 'd.png', 'image/png', png(max + 1), 0], ['GIF', 'e.gif', 'image/gif', Buffer.from('GIF89a'), 0], ['text file', 'f.txt', 'text/plain', Buffer.from('text'), 0], ['text file named .png', 'g.png', 'image/png', Buffer.from('not an image'), 0]]) {
      const before = await mine();
      await compose(page, 'Image test ' + label);
      await input.setInputFiles({ name, mimeType, buffer });
      const message = await toast(page);
      if (ok) {
        await dismiss(page);
        await button(page, 'Publish post').click();
        await page.waitForURL(/community\/[0-9a-f-]{36}$/).catch(() => {});
        const id = page.url().split('/').at(-1);
        e.check(await mine() === before + 1, `${label}: the post is published.`, `${label}: ${await toast(page)}`);
        await open(guest, link(id));
        const src = await guest.getByAltText('Photo attached to this story').getAttribute('src').catch(() => null), file = src && await guest.request.get(src);
        e.check(file && file.ok() && (await file.body()).length === buffer.length, `${label}: a guest sees the post with the same image.`, `${label}: image ${src} HTTP ${file && file.status()}`);
      } else {
        let shown = message;
        if (/attached/.test(message)) { await dismiss(page); await button(page, 'Publish post').click(); await sleep(900); shown = await toast(page); }
        await e.shot(page);
        e.check(/image|PNG/i.test(shown) && !/attached|published/.test(shown), `${label}: the file is refused with a message.`, `${label}: ${shown}`);
        if (/attached/.test(message)) e.check(await mine() === before, `${label}: nothing is published.`, `${label}: posts ${before} → ${await mine()}`);
      }
    }
    e.check(!await input.getAttribute('multiple'), 'The form accepts one file only.', 'Several files can be chosen.');
    const boundary = 'x', part = (n) => `--${boundary}\r\nContent-Disposition: form-data; name="image"; filename="${n}.png"\r\nContent-Type: image/png\r\n\r\nx\r\n`;
    const before = await mine(), two = await page.request.post('/api/posts', { headers: { 'content-type': 'multipart/form-data; boundary=' + boundary }, data: Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="content"\r\n\r\nTwo files\r\n${part(1)}${part(2)}--${boundary}--\r\n`) });
    e.check(two.status() === 400 && await mine() === before, 'POST /api/posts with two files returns 400 and publishes nothing.', `HTTP ${two.status()}, posts ${before} → ${await mine()}`);
  } },
  'TC-F02-05': { source: 'PA4 Table 3.2.5 (R5); PA3 Table 6.2.2 #2', storageFault: true, async run(e) {
    const page = await e.user(DONOR1), text = 'Draft with an image';
    await compose(page, text);
    await page.locator('input[type=file]').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: png(3000) });
    await sleep(500); await dismiss(page);
    await button(page, 'Publish post').click();
    const shown = await sees(page, UPLOAD);
    await e.shot(page);
    e.check(shown, `“${UPLOAD}” is shown.`, await toast(page));
    e.check(await page.getByLabel('Post content (required)').inputValue() === text, 'The text of the draft is kept.', 'The text is lost.');
    e.check(!(text in await ids(page)), 'Nothing is published.', 'The post is published.');
  } },
  'TC-F02-06': { source: 'PA4 Tables 3.1.2 and 3.2.6 (R3, R4)', async run(e) {
    const page = await e.user(DONOR2), id = (await ids(page))['School supplies for Ha Giang'], box = page.getByLabel(/^Comment as/).filter({ visible: true });
    const stored = async () => (await boot(page)).posts.find((p) => p.id === id).comments;
    for (const [label, text, ok] of [['0 characters', '', 0], ['3 spaces', '   ', 0], ['1 character', 'k', 1], ['999 characters', fill(999), 1], ['1,000 characters', fill(1000), 1], ['1,001 characters', fill(1001), 0]]) {
      const before = (await stored()).length;
      await open(page, link(id));
      await box.fill(text);
      const blocked = await button(page, 'Post comment').isDisabled();
      if (!blocked) { await button(page, 'Post comment').click(); await sleep(900); }
      const after = await stored(), shown = (await main(page)) + ' ' + await page.locator('.rb-toast').innerText({ timeout: 500 }).catch(() => '');
      if (ok) e.check(after.length === before + 1 && after.some((c) => c.body === text) && shown.includes(flat(text)), `${label}: the comment is stored and shown.`, `${label}: comments ${before} → ${after.length}`);
      else {
        await e.shot(page);
        e.check(after.length === before, `${label}: nothing is stored.`, `${label}: comments ${before} → ${after.length}`);
        e.check(/between 1 and 1,000/i.test(shown), `${label}: the validation error is shown.`, `${label}: no message; Post comment is ${blocked ? 'disabled' : 'enabled'}.`);
      }
    }
    const status = (await page.request.post(`/api/posts/${id}/comments`, { data: { content: '   ' } })).status();
    e.check(status === 400, 'The API refuses an empty comment (400).', 'HTTP ' + status);
  } },
  'TC-F02-07': { source: 'PA4 Tables 3.1.2 and 3.2.6 (R5); PA3 §5.1, §5.2', async run(e) {
    const page = await e.user(DONOR2), other = await e.user(DONOR), id = (await ids(page))['School supplies for Ha Giang'];
    const state = async () => { const p = (await boot(page)).posts.find((x) => x.id === id); return p.reactions + ' ' + p.myReaction; };
    await open(page, link(id));
    for (const [name, value] of [['Like', '1 LIKE'], ['Love', '1 LOVE'], ['Show support', '1 SUPPORT']]) {
      await button(page, name).click(); await sleep(700);
      const now = await state();
      e.check(now === value, `${name}: the user has one reaction, ${value.slice(2)}.`, `${name}: ${now}`);
    }
    await e.shot(page);
    e.check((await main(page)).includes('1 reactions'), 'The page shows the updated count.', (await main(page)).slice(0, 200));
    await open(other, link(id)); await button(other, 'Like').click(); await sleep(700);
    e.check(await state() === '2 SUPPORT', 'A reaction of a second user is counted separately.', await state());
    const status = (await page.request.put(`/api/posts/${id}/reaction`, { data: { type: 'ANGRY' } })).status();
    e.check(status === 400 && await state() === '2 SUPPORT', 'Another reaction type is refused (400) and changes nothing.', `HTTP ${status}, ${await state()}`);
    const rows = await e.query(`select user_id,count(*)::int n from reaction where post_id='${id}' group by 1`);
    e.check(rows.length === 2 && rows.every((r) => r.n === 1), 'The database holds one reaction per user.', JSON.stringify(rows));
  } },
  'TC-F02-08': { source: 'PA4 Table 3.2.6 (R6); BR-16, BR-17', async run(e) {
    const page = await e.user(DONOR2), id = (await ids(page))['Library books drive'];
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: e.url });
    await open(page, link(id));
    await button(page, 'Share').click();
    await e.shot(page);
    await button(page, 'Copy link').click();
    e.check(await sees(page, 'Link copied.'), '“Link copied.” is shown.', await toast(page));
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    e.check(copied === e.url + link(id), 'The copied link is the link of the post.', copied);
    const guest = await e.user();
    await open(guest, copied);
    e.check((await main(guest)).includes('Library books drive'), 'The copied link opens the post for a guest.', (await main(guest)).slice(0, 200));
    if (await button(guest, 'Share').count()) await button(guest, 'Share').click();
    await sleep(400); await e.shot(guest);
    e.check(!await button(guest, 'Copy link').count(), 'A guest cannot get a share link without a login (BR-16).', 'A guest is given Share and Copy link without a login (BR-16: getting a share link requires login).');
  } },
  'TC-F02-09': { source: 'PA4 Table 4.2.7', async run(e) {
    const old = 'School supplies for Ha Giang', text = 'Updated school supplies', page = await e.user(DONOR1), guest = await e.user(), id = (await ids(page))[old], count = async () => (await boot(page)).posts.filter((p) => p.mine).length, before = await count();
    await open(page, link(id));
    await button(page, 'Edit story').click();
    await dialog(page).getByLabel('Post text').fill('Not saved');
    await e.shot(page);
    if (await dialog(page).getByRole('button', { name: 'Cancel', exact: true }).count()) await dialog(page).getByRole('button', { name: 'Cancel', exact: true }).click(); else await page.keyboard.press('Escape');
    await open(guest, link(id));
    e.check((await main(guest)).includes(old) && (await main(page)).includes(old), 'After Cancel the post still shows the original text.', (await main(guest)).slice(0, 150));
    await button(page, 'Edit story').click();
    await dialog(page).getByLabel('Post text').fill(text);
    await button(page, 'Save changes').click(); await sleep(900);
    e.check((await main(page)).includes(text) && await count() === before, 'After Save the same post shows the new text and no second post exists.', `${(await main(page)).slice(0, 150)}; posts ${before} → ${await count()}`);
    await open(guest, link(id));
    e.check((await main(guest)).includes(text) && !(await main(guest)).includes(old), 'The saved link opens the edited post.', (await main(guest)).slice(0, 150));
    await button(page, 'Delete story').click(); await e.shot(page);
    await button(page, 'Cancel').click();
    await open(guest, '/community');
    e.check((await titles(guest)).includes(text), 'After Cancel the post is still listed.', String(await titles(guest)));
    await button(page, 'Delete story').click(); await button(page, 'Confirm').click(); await sleep(900);
    await open(guest, '/community');
    e.check(!(await main(guest)).includes(text), 'After the confirmed deletion the post is not listed.', String(await titles(guest)));
    await search(page, 'Updated school');
    e.check(!(await titles(page)).length, 'The post is not in the search results.', String(await titles(page)));
    await unavailable(e, guest, id, text, 'Deleted post, guest'); await unavailable(e, page, id, text, 'Deleted post, author');
    const [row] = await e.query(`select status from post where id='${id}'`);
    e.check(row?.status === 'DELETED', 'The post is soft-deleted (DELETED).', JSON.stringify(row));
  } },
  'TC-F02-10': { source: 'PA4 Table 4.2.8', async run(e) {
    const text = 'School supplies for Ha Giang', guest = await e.user(), id = (await ids(guest))[text], login = () => dialog(guest).getByRole('heading', { name: 'Welcome back' }).count();
    await open(guest, link(id));
    await guest.getByLabel('Leave a comment').fill('Guest comment'); await button(guest, 'Post comment').click(); await sleep(300);
    await e.shot(guest);
    e.check(await login() === 1, 'A guest who comments is asked to sign in.', 'No sign-in is requested.');
    await guest.keyboard.press('Escape'); await button(guest, 'Like').click(); await sleep(300);
    e.check(await login() === 1, 'A guest who reacts is asked to sign in.', 'No sign-in is requested.');
    const p = (await boot(guest)).posts.find((x) => x.id === id);
    e.check(!p.comments.length && !p.reactions, 'No comment and no reaction is recorded.', JSON.stringify(p));
    const answer = (await guest.request.post('/api/posts', { data: { content: 'Guest test post' } })).status();
    e.check(answer === 401 && !('Guest test post' in await ids(guest)), 'POST /api/posts without a token returns 401 and creates no post.', 'HTTP ' + answer);
    for (const [method, url, data] of [['post', `/api/posts/${id}/comments`, { content: 'Guest comment' }], ['put', `/api/posts/${id}/reaction`, { type: 'LIKE' }]]) { const s = (await guest.request[method](url, { data })).status(); e.check(s === 401, `${method.toUpperCase()} ${url.replace(id, '{id}')} without a token returns 401.`, 'HTTP ' + s); }
    await open(guest, '/community/create');
    e.check(/Sign in|log in/i.test(await main(guest)) && !await guest.getByLabel('Post content (required)').filter({ visible: true }).count(), 'The post form shows a guest the sign-in message.', (await main(guest)).slice(0, 150));
    const page = await e.user(DONOR2);
    await open(page, link(id)); await e.shot(page);
    e.check(!await button(page, 'Edit story').count() && !await button(page, 'Delete story').count(), 'Edit and Delete are not shown to another user.', 'Edit or Delete is shown.');
    const patch = (await page.request.patch('/api/posts/' + id, { data: { content: 'Changed by reader' } })).status(), del = (await page.request.delete('/api/posts/' + id)).status();
    e.check(patch === 403 && del === 403, 'PATCH and DELETE of another user return 403.', `PATCH ${patch}, DELETE ${del}`);
    const [row] = await e.query(`select content,status from post where id='${id}'`);
    e.check(row.content === text && row.status === 'PUBLISHED', 'The post keeps its text and stays PUBLISHED.', JSON.stringify(row));
  } },
  'TC-F02-11': { source: 'PA4 Tables 3.1.2 and 3.2.6 (R9); PA3 Table 8.3 E1', async run(e) {
    const text = 'School supplies for Ha Giang', page = await e.user(DONOR1), id = (await ids(page))[text];
    for (const [label, value] of [['0 characters', ''], ['3 spaces', '   '], ['5,001 characters', fill(5001)]]) {
      await open(page, link(id));
      await button(page, 'Edit story').click(); await dialog(page).getByLabel('Post text').fill(value);
      const save = button(page, 'Save changes');
      if (!await save.isDisabled()) await save.click();
      const shown = await sees(page, LENGTH);
      await e.shot(page);
      e.check(shown, `${label}: “${LENGTH}” is shown.`, `${label}: ${await toast(page)}`);
      e.check(text in await ids(page), `${label}: the post is unchanged.`, `${label}: the post is changed.`);
    }
    for (const [label, value] of [['1 character', 'k'], ['5,000 characters', fill(5000)]]) {
      await open(page, link(id));
      await button(page, 'Edit story').click(); await dialog(page).getByLabel('Post text').fill(value); await button(page, 'Save changes').click(); await sleep(900);
      e.check((await ids(page))[value] === id, `${label}: the edit is accepted (valid boundary).`, `${label}: ${await toast(page)}`);
    }
  } },
  'TC-F02-12': { source: 'PA2 UC-05 A1; PA4 Table 2.5 (Empty)', sql: EMPTY, async run(e) {
    const guest = await e.user(); await open(guest, '/community'); await e.shot(guest);
    e.check((await main(guest)).includes('No stories found') && !(await titles(guest)).length, 'The empty-state message is shown.', (await main(guest)).slice(0, 200));
  } },
  'TC-F02-13': { source: 'PA2 UC-05 E1', async run(e) {
    await e.change(['alter table post rename to post_off']);
    const guest = await e.user(); await open(guest, '/community'); await e.shot(guest);
    const seen = await main(guest);
    e.check(/cannot|could not|went wrong|failed/i.test(seen) && !raw.test(seen), 'An error message without technical details is shown.', seen.slice(0, 250));
    e.check(!/No stories found/.test(seen), 'The error is not shown as an empty list.', 'The empty-state message is shown.');
    await e.change(['alter table post_off rename to post']);
    if (await button(guest, 'Retry').count()) { await button(guest, 'Retry').click(); await sleep(1200); }
    e.check((await titles(guest)).includes('Library books drive'), 'Retry shows the posts when the database answers again.', (await main(guest)).slice(0, 200));
  } },
  'TC-F02-14': { source: 'PA2 UC-06 E2', async run(e) {
    const page = await e.user(DONOR2); await open(page, '/community');
    await e.change(['alter table post rename to post_off']);
    await page.getByLabel('Search stories').filter({ visible: true }).fill('Library'); await button(page, 'Search').click(); await sleep(1500); await e.shot(page);
    const seen = (await main(page)) + ' ' + await page.locator('.rb-toast').innerText({ timeout: 500 }).catch(() => '');
    e.check(/cannot|could not|went wrong|failed|try again/i.test(seen) && !raw.test(seen), 'An error message is shown when the search fails.', `No error is shown; the page shows ${(await titles(page)).length} result(s) from the data loaded earlier.`);
  } },
  'TC-F02-15': { source: 'PA2 UC-07 E2; PA3 Table 6.2.2 #3', async run(e) {
    await e.change(failOn('insert', 'post'));
    const page = await e.user(DONOR1), text = 'Post that cannot be saved';
    await compose(page, text); await button(page, 'Publish post').click(); await sleep(900); await e.shot(page);
    const shown = await toast(page);
    e.check(/could not|cannot|went wrong|try again|failed/i.test(shown) && !raw.test(shown), 'An error message is shown.', shown);
    e.check(await page.getByLabel('Post content (required)').inputValue() === text, 'The form keeps the text.', 'The text is lost.');
    e.check(!(text in await ids(page)), 'The post is not published.', 'The post is published.');
  } },
  'TC-F02-16': { source: 'PA2 UC-08 E2', async run(e) {
    await e.change(failOn('insert or update', 'comment', 'reaction'));
    const page = await e.user(DONOR2), id = (await ids(page))['Library books drive'];
    await open(page, link(id));
    await page.getByLabel(/^Comment as/).fill('Lost comment'); await button(page, 'Post comment').click(); await sleep(900); await e.shot(page);
    const one = await toast(page);
    e.check(/could not|cannot|went wrong|try again|failed/i.test(one) && !raw.test(one), 'Comment: an error message is shown.', one);
    e.check(await page.getByLabel(/^Comment as/).inputValue() === 'Lost comment', 'The text of the comment is kept.', 'The text is lost.');
    await dismiss(page); await button(page, 'Like').click(); await sleep(900);
    const two = await toast(page);
    e.check(/could not|cannot|went wrong|try again|failed/i.test(two) && !raw.test(two), 'Reaction: an error message is shown.', two);
    const p = (await boot(page)).posts.find((x) => x.id === id);
    e.check(!p.comments.length && !p.reactions, 'Nothing is recorded.', JSON.stringify(p));
  } },
  'TC-F02-17': { source: 'PA2 UC-09 E1', async run(e) {
    const page = await e.user(DONOR2), id = (await ids(page))['Library books drive'];
    await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('simulated')) } }));
    await open(page, link(id)); await button(page, 'Share').click(); await button(page, 'Copy link').click(); await sleep(400); await e.shot(page);
    const shown = await toast(page);
    e.check(/could not|cannot/i.test(shown) && !/copied/i.test(shown), 'An error message is shown and no success message.', shown);
    e.note = 'The link is the address of the page, so no server call can fail; the browser refuses the clipboard instead.';
  } },
  'TC-F02-18': { source: 'PA3 Table 8.3, UC-19 E3', async run(e) {
    const id = Object.fromEntries((await e.query("select id,content from post where content like 'Library%'")).map((r) => [r.content, r.id])), page = await e.user(DONOR1);
    await open(page, link(id['Library books drive']));
    e.check(await button(page, 'Edit story').count() === 1, 'Edit is offered on the public post.', 'Edit is missing.');
    for (const [label, text] of [['Hidden', 'Library books notice'], ['Removed', 'Library books offer']]) {
      await open(page, link(id[text])); await e.shot(page);
      e.check(!await button(page, 'Edit story').count(), `${label} post: Edit is not offered to the author.`, `${label}: Edit is offered.`);
      const s = (await page.request.patch('/api/posts/' + id[text], { data: { content: 'Changed' } })).status();
      e.check(s >= 400 && s < 500, `${label} post: the API refuses the edit.`, `HTTP ${s}`);
    }
    const rows = await e.query("select 1 from post where content='Changed'");
    e.check(!rows.length, 'Neither post is changed.', 'A post is changed.');
  } },
  'TC-F04-15': { source: 'PA4 Table 4.2.15', async run(e) {
    const page = await e.user(DONOR2), id = await ids(page);
    for (const [n, reason] of [[4, 'r'], [5, fill(499)], [6, fill(500)]]) {
      await report(page, id['Post-' + n], reason); if (n === 4) await e.shot(page);
      await button(page, 'Send report').click();
      e.check(await sees(page, SENT), `${reason.length} characters: “${SENT}” is shown.`, `${reason.length} characters: ${await toast(page)}`);
    }
    for (const [label, reason] of [['Empty', ''], ['3 spaces', '   '], ['501 characters', fill(501)]]) {
      await report(page, id['Post-7'], 'a'); await dialog(page).getByLabel('Reason').fill(reason);
      const shown = await sees(page, REASON); await e.shot(page);
      e.check(shown && await button(page, 'Send report').isDisabled(), `${label}: “${REASON}” is shown and Send report stays disabled.`, `${label}: message ${shown}, disabled ${await button(page, 'Send report').isDisabled()}`);
    }
    const admin = await e.user(ADMIN); await open(admin, '/admin/reports'); await e.shot(admin);
    const seen = await main(admin);
    e.check(['Post-4', 'Post-5', 'Post-6'].every((t) => seen.includes(t)) && !seen.includes('Post-7'), 'Post-4 to Post-6 are in the queue; Post-7 is not.', seen.slice(0, 300));
    const rows = await e.query("select p.content,r.status,length(r.reason) n from post_report r join post p on p.id=r.post_id where p.content in ('Post-4','Post-5','Post-6','Post-7') order by 1");
    e.check(rows.map((r) => `${r.content} ${r.status} ${r.n}`).join() === 'Post-4 OPEN 1,Post-5 OPEN 499,Post-6 OPEN 500', 'Each of the three posts has exactly one OPEN report; Post-7 has none.', JSON.stringify(rows));
  } },
  'TC-F04-16': { source: 'PA4 Table 3.2.10 (R2, R3, R4, R6); PA3 Tables 8.3 and 8.7', async run(e) {
    const guest = await e.user(), id = await ids(guest), url = (n) => `/api/posts/${id['Post-' + n]}/reports`, data = { reason: 'Test reason' };
    await open(guest, link(id['Post-4']));
    e.check(!await button(guest, 'Report').count(), 'A guest sees no Report button.', 'Report is shown.');
    let s = (await guest.request.post(url(4), { data })).status(); e.check(s === 401, 'A report without a login returns 401.', 'HTTP ' + s);
    const own = await e.user(DONOR1); await open(own, link(id['Post-4']));
    e.check(!await button(own, 'Report').count(), 'The author sees no Report button.', 'Report is shown.');
    s = (await own.request.post(url(4), { data })).status(); e.check(s === 403, 'A report on the user’s own post returns 403.', 'HTTP ' + s);
    const page = await e.user(DONOR2); await open(page, link(id['Post-1'])); await button(page, 'Report').click();
    if (await dialog(page).count()) { await dialog(page).getByLabel('Reason').fill('Again'); await button(page, 'Send report').click(); }
    e.check(await sees(page, TWICE), `Second report: “${TWICE}” is shown.`, await toast(page)); await e.shot(page);
    s = (await page.request.post(url(1), { data })).status(); e.check(s === 409, 'A second report is refused by the API (409).', 'HTTP ' + s);
    await report(page, id['Post-5'], 'Too late');
    await e.change([`update post set status='HIDDEN' where content='Post-5'`]);
    await button(page, 'Send report').click();
    e.check(await sees(page, GONE), `Post hidden in the meantime: “${GONE}” is shown.`, await toast(page)); await e.shot(page);
    const rows = await e.query("select p.content,count(r.id)::int n from post p left join post_report r on r.post_id=p.id where p.content in ('Post-1','Post-4','Post-5') group by 1 order by 1");
    e.check(rows.map((r) => r.content + ' ' + r.n).join() === 'Post-1 2,Post-4 0,Post-5 0', 'No further report is recorded.', JSON.stringify(rows));
  } },
  'TC-F04-17': { source: 'PA4 Table 4.2.16', async run(e) {
    const page = await e.user(DONOR), id = await ids(page);
    await open(page, '/admin/reports'); await e.shot(page);
    const seen = await main(page);
    e.check(/Administrator access required|permission/i.test(seen) && !seen.includes('Post-1'), 'A user without the Admin role sees the permission-denied screen.', seen.slice(0, 200));
    let s = (await page.request.post(`/api/admin/reports/${id['Post-1']}/decision`, { data: { action: 'HIDDEN' } })).status();
    e.check(s === 403, 'The moderation request of that user returns 403.', 'HTTP ' + s);
    s = (await page.request.post(`/api/web/posts/${id['Post-1']}/moderate`, { data: { action: 'hide' } })).status();
    e.check(s === 403, 'The request of the web screen returns 403 as well.', 'HTTP ' + s);
    const state = async () => Object.fromEntries((await e.query("select p.content,p.status||' '||string_agg(r.status,' ') s from post p join post_report r on r.post_id=p.id where p.content in ('Post-1','Post-2','Post-3') group by p.id")).map((r) => [r.content, r.s]));
    let now = await state();
    e.check(now['Post-1'] === 'PUBLISHED OPEN OPEN', 'Post-1 stays PUBLISHED with two OPEN reports.', now['Post-1']);
    const admin = await e.user(ADMIN);
    for (const [n, action] of [[1, 'Hide post'], [2, 'Remove post'], [3, 'Keep the post']]) {
      await open(admin, '/admin/reports');
      await admin.getByRole('row').filter({ hasText: 'Post-' + n }).getByRole('link', { name: 'Review' }).click();
      await admin.waitForURL('**/admin/reports/' + id['Post-' + n]); await sleep(400);
      const detail = await main(admin);
      e.check(detail.includes('Post-' + n) && detail.includes('Fixture reason'), `Post-${n}: the review shows the post and the report reason.`, detail.slice(0, 200));
      await admin.getByRole('button', { name: action }).filter({ visible: true }).click(); await e.shot(admin);
      await button(admin, 'Confirm action').click();
      e.check(await sees(admin, 'Moderation decision saved.'), `Post-${n}: ${action} is confirmed with a message.`, await toast(admin));
    }
    await open(admin, '/admin/reports'); const queue = await main(admin); await e.shot(admin);
    e.check(!/Post-[123]/.test(queue), 'None of the three posts is in the queue.', queue.slice(0, 250));
    now = await state();
    e.check(JSON.stringify(now, Object.keys(now).sort()) === JSON.stringify({ 'Post-1': 'HIDDEN ACTION_TAKEN ACTION_TAKEN', 'Post-2': 'REMOVED ACTION_TAKEN ACTION_TAKEN', 'Post-3': 'PUBLISHED DISMISSED DISMISSED' }), 'Post-1 HIDDEN and Post-2 REMOVED with reports ACTION_TAKEN; Post-3 PUBLISHED with reports DISMISSED.', JSON.stringify(now));
    const guest = await e.user(); await open(guest, '/community'); const list = await titles(guest);
    e.check(!list.includes('Post-1') && !list.includes('Post-2') && list.includes('Post-3'), 'The public list shows Post-3 but not Post-1 and Post-2.', String(list));
    await search(page, 'Post-'); const found = await titles(page);
    e.check(!found.includes('Post-1') && !found.includes('Post-2') && found.includes('Post-3'), 'The search shows Post-3 but not Post-1 and Post-2.', String(found));
    for (const n of [1, 2]) await unavailable(e, guest, id['Post-' + n], 'Post-' + n, 'Post-' + n);
  } },
  'TC-F04-18': { source: 'PA4 Table 3.2.10 (R10); PA3 Figure 4.5.2', async run(e) {
    const admin = await e.user(ADMIN), author = await e.user(DONOR1), id = (await ids(author))['Post-1'];
    await open(admin, '/admin/reports');
    await open(author, link(id)); await button(author, 'Delete story').click(); await button(author, 'Confirm').click(); await sleep(900);
    const before = await e.query(`select status from post_report where post_id='${id}'`);
    e.check(before.length === 2 && before.every((r) => r.status === 'OPEN'), 'After the deletion the reports are still OPEN (PA3 Figure 4.5.2).', JSON.stringify(before));
    await open(admin, '/admin/reports'); await e.shot(admin);
    e.check(await admin.getByRole('row').filter({ hasText: 'Post-1' }).count() === 1, 'The deleted post is still in the queue until an administrator opens it.', 'It is not in the queue.');
    if (!await admin.getByRole('row').filter({ hasText: 'Post-1' }).count()) return;
    await admin.getByRole('row').filter({ hasText: 'Post-1' }).getByRole('link', { name: 'Review' }).click(); await sleep(1200); await e.shot(admin);
    const shown = (await main(admin)) + ' ' + await page0(admin);
    const after = shown;
    e.check(/unavailable|no longer/i.test(after), 'The administrator is told that the post is unavailable.', after.slice(0, 250));
    e.check(!await button(admin, 'Confirm action').count(), 'No decision is offered on the deleted post.', 'A decision is offered.');
    await open(admin, '/admin/reports');
    e.check(!(await main(admin)).includes('Post-1'), 'The post is no longer in the queue.', (await main(admin)).slice(0, 250));
    const rows = await e.query(`select status from post_report where post_id='${id}'`);
    e.check(rows.length === 2 && rows.every((r) => r.status === 'DISMISSED'), 'Its open reports are DISMISSED.', JSON.stringify(rows));
  } },
  'TC-F04-19': { source: 'PA2 UC-14 A1; PA4 Table 2.5 (Empty)', sql: EMPTY, async run(e) {
    const admin = await e.user(ADMIN); await open(admin, '/admin/reports'); await e.shot(admin);
    e.check((await main(admin)).includes('All caught up.'), 'The empty-state message is shown.', (await main(admin)).slice(0, 200));
  } },
  'TC-F04-20': { source: 'PA2 UC-14 E2', async run(e) {
    await e.change(failOn('update', 'post'));
    const admin = await e.user(ADMIN), id = (await ids(admin))['Post-1'];
    await open(admin, '/admin/reports/' + id); await button(admin, 'Hide post').click(); await button(admin, 'Confirm action').click(); await sleep(900); await e.shot(admin);
    const shown = await toast(admin);
    e.check(/could not|cannot|went wrong|try again|failed/i.test(shown) && !raw.test(shown), 'An error message is shown.', shown);
    const [row] = await e.query(`select p.status||' '||string_agg(r.status,' ') s from post p join post_report r on r.post_id=p.id where p.id='${id}' group by p.id`);
    e.check(row.s === 'PUBLISHED OPEN OPEN', 'The post stays PUBLISHED and its reports stay OPEN.', row.s);
  } },
  'TC-F04-21': { source: 'PA3 Table 8.3, UC-20 A1; Table 8.7 #4', async run(e) {
    const page = await e.user(DONOR2), id = (await ids(page))['Post-4'];
    for (const [label, leave] of [['Cancel', () => dialog(page).getByRole('button', { name: 'Cancel', exact: true }).click()], ['Esc', () => page.keyboard.press('Escape')]]) {
      await report(page, id, 'Not sent'); await e.shot(page); await leave(); await sleep(400);
      e.check(!await dialog(page).count(), `${label} closes the dialog.`, `${label}: the dialog stays open.`);
    }
    const rows = await e.query(`select 1 from post_report where post_id='${id}'`);
    e.check(!rows.length, 'No report is recorded.', rows.length + ' report(s)');
  } },
};
async function page0(page) { return page.locator('.rb-toast').innerText({ timeout: 500 }).catch(() => ''); }
