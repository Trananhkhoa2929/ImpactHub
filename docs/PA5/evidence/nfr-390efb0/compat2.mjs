// TC-NFR-06 (part): 24 Must-have pages (+2 extra payment pages) x 360/1440 px in one browser (env BROWSER). Adapted from run1.mjs/run2.mjs.
import fs from 'node:fs';
const { Environment, prepare, DONOR1, DONOR2, ORG, ADMIN } = await import('./harness.mjs');
const B = process.env.BROWSER; fs.mkdirSync(`shots/${B}`, { recursive: true });
for (const port of [36150, 36160, 36161]) { if (await fetch(`http://127.0.0.1:${port}/`).then(() => true, () => false)) throw new Error('port in use ' + port); }
const { browser, close } = await prepare(); const env = new Environment(browser, 0);
const bail = async (e) => { console.log('FATAL', e?.message || e); await env.stopApi(); await close(); process.exit(1); };
process.on('uncaughtException', bail); process.on('unhandledRejection', bail);
const U = e => `(select id from user_account where email='${e}')`, P1 = "(select id from post where content='Post-1')";
const PAY1 = '11111111-1111-4111-8111-111111111111', PAY2 = '22222222-2222-4222-8222-222222222222';
const pay = (id, status, extra) => `insert into sandbox_payment_session(id,donor_id,campaign_id,amount,checkout_url,expires_at,status,provider_transaction_no,confirmed_at) values ('${id}',${U(DONOR1)},(select id from campaign where status='ACTIVE' order by title limit 1),50000,'http://127.0.0.1:4242/checkout',now()+interval '1 hour','${status}',${extra})`;
await env.begin('NFR', { sql: [
  `insert into comment(id,post_id,author_id,content) values ('33333333-3333-4333-8333-333333333333',${P1},${U(DONOR2)},'A longer comment on this story that has to wrap over several lines on a narrow phone screen, with a link https://example.org/a/very/long/path/without/any/spaces/in/it/at/all')`,
  `insert into comment(post_id,author_id,content,parent_id) values (${P1},${U(DONOR1)},'Thank you, this is a reply to the comment above.','33333333-3333-4333-8333-333333333333')`,
  pay(PAY1, 'PENDING', 'null,null'), pay(PAY2, 'SUCCESS', "'T1',now()")] });
const q = async s => (await env.query(s))[0].id;
const active = await q("select id from campaign where status in ('ACTIVE','APPROVED') order by title limit 1"), pend = await q("select id from campaign where status='PENDING_APPROVAL' limit 1"), post = await q("select id from post where content='Post-1'"), usr = await q("select id from user_account where email='donor2@impacthub.test'");
const roles = [[null, ['/', '/about', '/login', '/register', '/campaigns', '/campaigns/' + active, '/community', '/community/' + post]],
  [DONOR1, ['/donations', '/profile', '/profile/edit', '/community/create', '/my-posts', '/community/search?q=Post', '/campaigns/' + active + '/donate', '/campaigns/' + active + '/progress', '/payments/vnpay/simulate?ref=' + PAY1, '/payments/vnpay/return?vnp_TxnRef=' + PAY2]],
  [ORG, ['/my-campaigns', '/campaigns/create']], [ADMIN, ['/admin/campaigns', '/admin/campaigns/' + pend, '/admin/users', '/admin/users/' + usr, '/admin/reports', '/admin/reports/' + post]]];
const out = [];
for (const [who, paths] of roles) {
  const page = await env.user(who); page.setDefaultTimeout(30000); const role = who ? who.split('@')[0] : 'guest';
  let errors = [], console_ = [];
  page.on('pageerror', e => errors.push(String(e.message).slice(0, 300)));
  page.on('console', m => { if (m.type() === 'error') console_.push(m.text().slice(0, 300)); });
  for (const p of paths) {
    const label = p.replace(/[0-9a-f-]{36}/g, '{id}');
    for (const w of [360, 1440]) {
      errors = []; console_ = [];
      const r = { browser: B, role, path: label, width: w, extra: label.startsWith('/payments') };
      try {
        await page.setViewportSize({ width: w, height: w === 360 ? 740 : 900 });
        await page.goto(p); await page.waitForLoadState('networkidle').catch(() => {});
        const h = page.locator('h1:visible, h2:visible').first(); r.headingVisible = await h.waitFor({ timeout: 15000 }).then(() => true, () => false);
        await page.waitForTimeout(800);
        r.heading = r.headingVisible ? (await h.innerText()).replace(/\s+/g, ' ').slice(0, 60) : '';
        r.unavailable = (await page.locator('body').innerText()).includes('This item is unavailable'); r.finalPath = new URL(page.url()).pathname.replace(/[0-9a-f-]{36}/, '{id}');
        Object.assign(r, await page.evaluate(() => {
          const W = innerWidth, o = [];
          for (const e of document.querySelectorAll('body *')) { const b = e.getBoundingClientRect(); if (b.width < 2 || b.height < 2 || (b.right <= W + 1 && b.left >= -1)) continue; const s = getComputedStyle(e); if (s.visibility === 'hidden' || s.opacity === '0') continue; let p = e.parentElement, sc = false; while (p) { const t = getComputedStyle(p).overflowX; if (t === 'auto' || t === 'scroll') { sc = true; break; } p = p.parentElement; } if (!sc && e.children.length === 0 && (e.innerText || '').trim()) o.push(e.tagName + ':' + e.innerText.slice(0, 30) + ' ' + Math.round(b.left) + '..' + Math.round(b.right)); }
          const before = scrollX; scrollTo(10000, scrollY); const scrolled = scrollX; scrollTo(before, scrollY);
          return { innerWidth: W, overflowPx: document.documentElement.scrollWidth - W, scrollableX: scrolled, outside: o, mainTextLength: (document.querySelector('main') || document.body).innerText.length };
        }));
      } catch (e) { r.failure = String(e.message).slice(0, 300); }
      r.pageErrors = errors; r.consoleErrors = console_;
      const problem = r.failure || r.unavailable || !r.headingVisible || r.overflowPx > 0 || r.scrollableX > 0 || r.outside?.length || errors.length;
      const file = `shots/${B}/${role}${label.replace(/\W+/g, '_')}_${w}.png`;
      if (problem || (label === '/campaigns') || (label === '/community/{id}' && role === 'guest')) await page.screenshot({ path: file }).catch(() => {});
      out.push(r);
      console.log(role, label, w, '|', r.heading, r.unavailable ? 'UNAVAILABLE' : '', '| over', r.overflowPx, r.scrollableX, '| outside', r.outside?.length, '| pageErr', errors.length, 'consErr', console_.length, r.failure || '', problem ? '<<' : '');
    }
  }
}
const version = browser.version();
await env.end(); await env.close(); await close();
fs.writeFileSync(`result-${B}.json`, JSON.stringify({ browser: B, version, date: new Date().toISOString(), results: out }, null, 1));
console.log('VERSION', B, version);
process.exit(0);
