
import { chromium } from '../demo-ui/node_modules/playwright-core/index.mjs';
import {openDatabase,migrate} from '../server/src/db.js';
import {createModules} from '../server/src/container.js';
import {createApp} from '../server/src/app.js';
import {spawn} from 'node:child_process';
import {resolve} from 'node:path';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
const root=process.cwd(), out=resolve('.integration-local/qa/browser');
mkdirSync(out,{recursive:true});
const db=await openDatabase({memory:true});let server,web,browser;
const origin='http://127.0.0.1:33101', api='http://127.0.0.1:3002/api';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const results=[],errors=[],screens=[];
async function check(name,fn){try{await fn();results.push({name,status:'PASS'});console.log('PASS '+name)}catch(e){results.push({name,status:'FAIL',error:String(e.message).slice(0,1200)});console.log('FAIL '+name+' '+String(e.message).slice(0,650))}}
async function eventually(fn,limit=12000){const end=Date.now()+limit;let last;while(Date.now()<end){try{const x=await fn();if(x)return x}catch(e){last=e}await sleep(150)}throw last||new Error('Timed out')}
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/mZkAAAAASUVORK5CYII=','base64');
try{
 await migrate(db);
 const modules=await createModules({pool:db,imageStorage:{upload:async()=>({url:'/photos/education.webp',publicId:randomUUID()}),delete:async()=>{}}});
 server=createApp(modules).listen(3002,'127.0.0.1');await new Promise((r,j)=>{server.once('listening',r);server.once('error',j)});
 const fixture=async(name,role)=>{
  const email=name+'@qa.test',password='BrowserTest2026';
  const r=await fetch(api+'/auth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name,email,password,confirmPassword:password,terms:true})});
  const b=await r.json();assert.equal(r.status,201,JSON.stringify(b));
  if(role)await db.query('INSERT INTO user_role(user_id,role_id) VALUES ($1,$2)',[b.account.id,role]);
  return {email,password,id:b.account.id,name};
 };
 const org=await fixture('Organizer',2),admin=await fixture('Admin',4),donor=await fixture('Donor'),other=await fixture('Other');
 const c=(await db.query("INSERT INTO campaign(organizer_id,title,summary,story,cover_image_url,cover_public_id,goal_amount,deadline,status,category) VALUES ($1,'QA active campaign','Summary','Long campaign story for testing','/photos/education.webp','seed/education',1000000,'2027-12-31','ACTIVE','Education') RETURNING id",[org.id])).rows[0].id;
 const pending=(await db.query("INSERT INTO campaign(organizer_id,title,summary,story,cover_image_url,cover_public_id,goal_amount,deadline,status,category) VALUES ($1,'QA pending campaign','Summary','Pending campaign story','/photos/education.webp','seed/education',1000000,'2027-12-31','PENDING_APPROVAL','Education') RETURNING id",[org.id])).rows[0].id;
 const p=(await db.query("INSERT INTO post(author_id,title,content,status) VALUES ($1,'QA public story','A useful community story','PUBLISHED') RETURNING id",[org.id])).rows[0].id;
 const pp=(await db.query("INSERT INTO post(author_id,title,content,status) VALUES ($1,'QA pending story','Pending community story','PENDING') RETURNING id",[org.id])).rows[0].id;
 await db.query("INSERT INTO post_report(post_id,reporter_id,reason,details) VALUES ($1,$2,'Other','QA report')",[p,other.id]);
 web=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-p','33101','-H','127.0.0.1'],{cwd:resolve('demo-ui'),env:{...process.env,IMPACTHUB_API_URL:'http://127.0.0.1:3002'},stdio:['ignore','ignore','inherit']});
 await eventually(async()=>{const r=await fetch(origin+'/api/health');return r.ok},30000);
 const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
 browser=await chromium.launch({executablePath:existsSync(edge)?edge:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const page=await browser.newPage({viewport:{width:1440,height:900}});page.setDefaultTimeout(6000);
 page.on('pageerror',e=>errors.push({url:page.url(),message:e.message}));
 const visit=async(path)=>{const r=await page.goto(origin+path,{waitUntil:'domcontentloaded'});assert.ok(r&&r.status()<400,'HTTP '+r?.status());await page.locator('main').waitFor();await eventually(async()=>{const t=await page.locator('main').innerText();return t.trim().length>15&&!/Cannot connect to ImpactHub/.test(t)});};
 const login=async(u)=>{await page.context().clearCookies();await visit('/login');await page.getByLabel('Email address',{exact:true}).fill(u.email);await page.locator('input[type=password]').first().fill(u.password);await page.getByRole('button',{name:'Log in',exact:true}).click();await page.waitForURL('**/campaigns');await eventually(async()=>{const r=await page.request.get(origin+'/api/auth/me');return (await r.json()).account?.id===u.id});};
 const snap=async(name)=>{const path=resolve(out,name+'.png');await page.evaluate(async()=>{await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})))});await page.screenshot({path,fullPage:true,animations:'disabled'});screens.push(path)};
 const route=async(path,expected,name)=>check('Route '+path+' @'+name,async()=>{await visit(path);await page.getByText(expected,{exact:true}).first().waitFor();assert.equal(await page.locator('main').getByText('Cannot connect to ImpactHub').count(),0);const size=await page.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth}));assert.ok(size.document<=size.viewport+2,'Horizontal overflow '+JSON.stringify(size));});
 // Functional user journeys, real clicks and independent persistence assertions.
 await check('Guest sees approved campaign but not pending',async()=>{await visit('/campaigns');await page.getByText('QA active campaign',{exact:true}).waitFor();assert.equal(await page.getByText('QA pending campaign',{exact:true}).count(),0);await snap('desktop-campaigns')});
 await check('Guest direct admin route blocked',async()=>{await visit('/admin/users');await page.getByText('Sign in to continue.',{exact:true}).waitFor()});
 await check('Guest sees public forum but not pending',async()=>{await visit('/community');await page.getByText('QA public story',{exact:true}).waitFor();assert.equal(await page.getByText('QA pending story',{exact:true}).count(),0)});
 await check('Wrong login displays error',async()=>{await visit('/login');await page.getByLabel('Email address',{exact:true}).fill(donor.email);await page.locator('input[type=password]').first().fill('incorrect');await page.getByRole('button',{name:'Log in',exact:true}).click();await page.getByText('The email or password is incorrect.',{exact:true}).waitFor()});
 await check('Registration and persistent session',async()=>{await visit('/register');await page.getByLabel('Your name',{exact:true}).fill('New QA User');await page.getByLabel('Email address',{exact:true}).fill('new@qa.test');await page.locator('input[type=password]').first().fill('NewTest2026');await page.getByLabel('Confirm password',{exact:true}).fill('NewTest2026');await page.getByRole('checkbox').check();await page.getByRole('button',{name:'Create account',exact:true}).click();await page.waitForURL('**/campaigns');await visit('/profile');await page.getByText('Hi, New QA User.',{exact:true}).waitFor();await page.reload();await page.getByText('Hi, New QA User.',{exact:true}).waitFor()});
 await check('Profile edit saves to database',async()=>{await login(donor);await visit('/profile/edit');await page.getByLabel('Full name',{exact:true}).fill('Donor Updated');await page.getByLabel('Short bio',{exact:true}).fill('QA saved bio');await page.getByRole('button',{name:'Save changes',exact:true}).click();await page.waitForURL('**/profile');await page.getByText('Hi, Donor Updated.',{exact:true}).waitFor();assert.equal((await db.query('SELECT bio FROM user_account WHERE id=$1',[donor.id])).rows[0].bio,'QA saved bio')});
 await check('Donor cannot open campaign editor',async()=>{await visit('/campaigns/create');await page.getByText('An organizer role is required.',{exact:true}).waitFor()});
 await check('Forum composer rejects blank content',async()=>{await visit('/community/create');await page.getByRole('button',{name:'Submit for approval',exact:true}).click();await eventually(async()=>/enter between 1 and 5,000 characters/i.test(await page.locator('body').innerText()))});
 let newPost;
 await check('Submit forum story with image',async()=>{await visit('/community/create');await page.getByLabel('Post title (optional)',{exact:true}).fill('QA browser submission');await page.getByLabel('Post content (required)',{exact:true}).fill('Content from browser');await page.locator('input[type=file]').setInputFiles({name:'test.png',mimeType:'image/png',buffer:png});await page.getByRole('button',{name:'Submit for approval',exact:true}).click();await page.waitForURL('**/community');await page.getByText('QA browser submission',{exact:true}).waitFor();newPost=(await db.query("SELECT id,status FROM post WHERE title='QA browser submission'")).rows[0];assert.equal(newPost.status,'PENDING')});
 await check('Like Love Support and toggle reaction',async()=>{await visit('/community/'+p);for(const name of ['Like','Love','Show support','Supported']){await page.getByRole('button',{name,exact:true}).click();await sleep(350)}assert.equal((await db.query('SELECT count(*)::int n FROM reaction WHERE post_id=$1 AND user_id=$2',[p,donor.id])).rows[0].n,0)});
 await check('Comment persists after reload',async()=>{await visit('/community/'+p);await page.getByLabel('Comment as Donor Updated',{exact:true}).fill('QA browser comment');await page.getByRole('button',{name:'Post comment',exact:true}).click();await page.getByText('QA browser comment',{exact:true}).waitFor();await page.reload();await page.getByText('QA browser comment',{exact:true}).waitFor()});
 await check('Submit report via dialog',async()=>{await visit('/community/'+p);await page.getByRole('button',{name:'Report',exact:true}).click();await page.getByRole('button',{name:'Other',exact:true}).click();await page.getByLabel('Additional details',{exact:true}).fill('QA browser report');await page.getByRole('button',{name:'Submit report',exact:true}).click();await page.getByText('Report submitted.',{exact:true}).waitFor();assert.equal((await db.query('SELECT count(*)::int n FROM post_report WHERE post_id=$1 AND reporter_id=$2',[p,donor.id])).rows[0].n,1)});
 await check('Donation boundary below minimum',async()=>{await visit('/campaigns/'+c+'/donate');await page.locator('input[type=number]').fill('9999');assert.equal(await page.getByRole('button',{name:'Continue',exact:true}).isDisabled(),true)});
 await check('Wallet donation anonymous, history and refresh',async()=>{await page.locator('input[type=number]').fill('100000');await page.getByRole('checkbox').check();await page.getByRole('button',{name:'Continue',exact:true}).click();await page.getByRole('button',{name:'Continue',exact:true}).click();await page.getByRole('button',{name:'Confirm donation',exact:true}).click();await page.getByText('Thank you for giving!',{exact:true}).waitFor();await visit('/donations');await page.getByText('QA active campaign',{exact:true}).waitFor();assert.equal((await db.query('SELECT count(*)::int n FROM donation WHERE donor_id=$1 AND is_anonymous',[donor.id])).rows[0].n,1);await snap('desktop-donations')});
 await check('Admin login and post rejection',async()=>{await login(admin);await visit('/admin/posts/'+pp);await page.getByRole('button',{name:'Reject story',exact:false}).click();await page.getByLabel('Reason for rejection',{exact:true}).fill('QA reason');await page.getByRole('button',{name:'Confirm decision',exact:true}).click();await page.waitForURL('**/admin/posts');assert.equal((await db.query('SELECT status FROM post WHERE id=$1',[pp])).rows[0].status,'REJECTED')});
 await check('Admin approves browser submission',async()=>{assert.ok(newPost);await visit('/admin/posts/'+newPost.id);await page.getByRole('button',{name:'Confirm decision',exact:true}).click();await page.waitForURL('**/admin/posts');assert.equal((await db.query('SELECT status FROM post WHERE id=$1',[newPost.id])).rows[0].status,'PUBLISHED')});
 await check('Admin rejects campaign with reason',async()=>{await visit('/admin/campaigns/'+pending);await page.getByRole('button',{name:'Reject campaign',exact:false}).click();await page.getByLabel('Reason for rejection *',{exact:true}).fill('QA campaign reason');await page.getByRole('button',{name:'Confirm decision',exact:true}).click();await page.waitForURL('**/admin/campaigns');assert.equal((await db.query('SELECT status FROM campaign WHERE id=$1',[pending])).rows[0].status,'REJECTED')});
 await check('Admin dismiss report',async()=>{await visit('/admin/reports/'+p);await page.getByRole('button',{name:'Confirm action',exact:true}).click();await page.waitForURL('**/admin/reports');assert.equal((await db.query("SELECT count(*)::int n FROM post_report WHERE post_id=$1 AND status='OPEN'",[p])).rows[0].n,0)});
 await check('Admin changes account role',async()=>{await visit('/admin/users/'+other.id);await page.getByRole('button',{name:'Organizer',exact:true}).click();await page.getByRole('button',{name:'Save changes',exact:true}).click();await page.getByRole('button',{name:'Confirm',exact:true}).click();await page.getByText('User role updated.',{exact:true}).waitFor();assert.equal((await db.query('SELECT role_id FROM user_role WHERE user_id=$1',[other.id])).rows[0].role_id,2)});
 // full route matrix with real content, mobile and desktop. Keep pending fixture as rejected so owner/admin can still inspect.
 await check('Admin session for route matrix',()=>login(admin));
 const routes=[['/','Where changemakers come together'],['/about','Meet ImpactHub'],['/campaigns','Find your cause.'],['/campaigns/'+c,'QA active campaign'],['/campaigns/'+c+'/progress','10% funded'],['/campaigns/'+c+'/donate','Make a contribution'],['/community','Better together.'],['/community/search','Find a story.'],['/community/'+p,'QA public story'],['/community/create','New post'],['/campaigns/create','Bring your cause to life.'],['/profile','Hi, Admin.'],['/profile/edit','Edit profile'],['/my-campaigns','My campaigns'],['/donations','My donations'],['/admin/campaigns','Campaign approval'],['/admin/campaigns/'+pending,'QA pending campaign'],['/admin/posts','Post approval'],['/admin/posts/'+pp,'QA pending story'],['/admin/reports','Reported posts'],['/admin/reports/'+p,'Review report'],['/admin/users','Manage users'],['/admin/users/'+other.id,'Account detail'],['/login','Welcome back.'],['/register','Create your account'],['/payments/vnpay/return','Payment result']];
 for(const [w,h] of [[1440,900],[390,844]]){await page.setViewportSize({width:w,height:h});for(const [path,expected] of routes)await route(path,expected,String(w));if(w===390){await visit('/campaigns');await snap('mobile-campaigns');await visit('/admin/users');await snap('mobile-admin-users');await visit('/community/'+p);await snap('mobile-forum')}}
 await check('QA-08 story timestamp formatted in Vietnam timezone',async()=>{
   await visit('/community/'+p);await page.getByText('QA public story',{exact:true}).waitFor();
   const t=await page.locator('.rb-article .rb-muted').first().innerText();
   assert.match(t,/\d{1,2} [A-Z][a-z]{2} \d{4}/);assert.ok(!t.includes('T')||!t.includes('Z'));
 });
 await check('QA-09 all mobile admin destinations visible',async()=>{
   await visit('/admin/users');const nav=page.getByRole('navigation',{name:'Admin navigation'});
   const bounds=await nav.evaluate(el=>{const r=el.getBoundingClientRect();return [...el.querySelectorAll('a')].map(a=>{const b=a.getBoundingClientRect();return {text:a.textContent,visible:b.left>=r.left-1&&b.right<=r.right+1&&b.top>=r.top-1&&b.bottom<=r.bottom+1}})});
   assert.equal(bounds.length,4);assert.ok(bounds.every(x=>x.visible),JSON.stringify(bounds));await snap('mobile-admin-users-fixed');
 });
 await check('QA-09 guest footer has no admin links',async()=>{await page.context().clearCookies();await visit('/campaigns');await page.getByRole('heading',{name:'Find your cause.',exact:true}).waitFor();assert.equal(await page.locator('footer a[href^="/admin/"]').count(),0);await snap('mobile-guest-footer-fixed')});
 await check('No uncaught browser exceptions',()=>assert.deepEqual(errors,[]));
}finally{
 writeFileSync(resolve(out,'results.json'),JSON.stringify({results,errors,screens},null,2));
 console.log('RESULTS '+JSON.stringify({pass:results.filter(x=>x.status==='PASS').length,fail:results.filter(x=>x.status==='FAIL').length,errors:errors.length}));
 if(results.some(x=>x.status==='FAIL'))process.exitCode=1;
 await browser?.close();if(web)web.kill();if(server)await new Promise(r=>server.close(r));await db.close();
}
