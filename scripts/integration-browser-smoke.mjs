import {chromium} from '../demo-ui/node_modules/playwright-core/index.mjs';
import {openDatabase,migrate} from '../server/src/db.js';
import {VnpayAdapter} from '../server/src/modules/donation/vnpay.adapter.js';
import {sandboxConfig} from '../server/src/modules/donation/sandbox.config.js';
import {createModules} from '../server/src/container.js';
import {createApp} from '../server/src/app.js';
import {spawn} from 'node:child_process';
import {resolve} from 'node:path';
import {existsSync} from 'node:fs';
import assert from 'node:assert/strict';
const db=await openDatabase({memory:true});let server,web,browser;
const origin='http://127.0.0.1:33101';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function eventually(fn,limit=20000){const end=Date.now()+limit;let last;while(Date.now()<end){try{const x=await fn();if(x)return x}catch(e){last=e}await sleep(300)}throw last||new Error('Timed out')}
try{
 await migrate(db);
 const modules=await createModules({pool:db,sandboxGateway:new VnpayAdapter(sandboxConfig({NODE_ENV:'test',PAY_SANDBOX_HOSTED:'true',CLIENT_ORIGIN:origin,PAY_SANDBOX_VNPAY_HASH_SECRET:'ab'.repeat(32)})),imageStorage:{upload:async()=>({url:'/photos/education.webp',publicId:'browser-test'}),delete:async()=>{}}});
 server=createApp(modules).listen(3002,'127.0.0.1');await new Promise((r,j)=>{server.once('listening',r);server.once('error',j)});
 const fixture=async(name,role)=>{
  const email=name+'@browser.test',password='BrowserTest2026';
  const r=await fetch('http://127.0.0.1:3002/api/auth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name,email,password,confirmPassword:password,terms:true})});
  const b=await r.json();assert.equal(r.status,201,JSON.stringify(b));
  if(role)await db.query('INSERT INTO user_role(user_id,role_id) VALUES ($1,$2)',[b.account.id,role]);
  return {email,password,id:b.account.id};
 };
 const organizer=await fixture('Organizer',2),admin=await fixture('Admin',4),donor=await fixture('Donor');
 web=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-p','33101','-H','127.0.0.1'],{cwd:resolve('demo-ui'),env:{...process.env,IMPACTHUB_API_URL:'http://127.0.0.1:3002'},stdio:['ignore','inherit','inherit']});
 await eventually(async()=>{const r=await fetch(origin+'/api/health');return r.ok},30000);
 const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
 browser=await chromium.launch({executablePath:existsSync(edge)?edge:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const log=s=>console.log('PASS '+s);
 const visit=async(p)=>{await page.goto(origin+p,{waitUntil:'domcontentloaded'});await page.locator('main').waitFor()};
 const login=async(u)=>{await page.context().clearCookies();await visit('/login');await page.getByLabel('Email address',{exact:true}).fill(u.email);await page.getByLabel('Password',{exact:true}).fill(u.password);await page.getByRole('button',{name:'Log in',exact:true}).click();await page.waitForURL('**/campaigns');await eventually(async()=>{const r=await page.request.get(origin+'/api/auth/me');return (await r.json()).account?.id===u.id});};
 await visit('/campaigns');await page.getByRole('heading',{name:'Find your cause.',exact:true}).waitFor();log('guest campaign list');
 await login(organizer);log('cookie login through Next proxy');
 await visit('/campaigns/create');await page.getByLabel('Campaign title *',{exact:true}).fill('Browser campaign');await page.getByLabel('Short summary *',{exact:true}).fill('Integration smoke test');await page.getByRole('button',{name:'Continue',exact:false}).click();
 await page.getByLabel('Your story *',{exact:true}).fill('A browser integration campaign.');
 await page.locator('input[type=file]').setInputFiles({name:'cover.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/mZkAAAAASUVORK5CYII=','base64')});
 await page.getByRole('button',{name:'Continue',exact:false}).click();
 await page.getByLabel('Fundraising goal (VND) *',{exact:true}).fill('1000000');await page.getByLabel('End date *',{exact:true}).fill('2027-12-31');await page.getByRole('button',{name:'Send for review',exact:true}).click();
 await page.waitForURL('**/my-campaigns');await page.getByText('Browser campaign',{exact:true}).waitFor();
 const campaign=(await db.query('SELECT id,status FROM campaign WHERE title=$1',['Browser campaign'])).rows[0];assert.equal(campaign.status,'PENDING_APPROVAL');log('campaign wizard and database submission');
 await login(admin);await visit('/admin/campaigns/'+campaign.id);await page.getByRole('button',{name:'Confirm decision',exact:true}).click();await page.waitForURL('**/admin/campaigns');assert.equal((await db.query('SELECT status FROM campaign WHERE id=$1',[campaign.id])).rows[0].status,'ACTIVE');log('admin campaign approval');
 await login(donor);await visit('/campaigns/'+campaign.id+'/donate');await page.getByRole('heading',{name:'Make a contribution',exact:true}).waitFor();await page.getByRole('button',{name:'Continue',exact:true}).click();await page.getByRole('button',{name:'Pay with VNPay',exact:true}).click();await page.getByRole('button',{name:'Simulate success',exact:true}).click();await page.getByRole('heading',{name:'Thank you for giving!',exact:true}).waitFor();await visit('/donations');await page.getByText('Browser campaign',{exact:true}).waitFor();log('VNPay donation and real donation history');
 await visit('/campaigns/'+campaign.id+'/progress');await page.getByText('10% funded',{exact:true}).waitFor();log('live campaign progress');
 await visit('/admin/campaigns');await page.getByText('Administrator access required.',{exact:true}).waitFor();log('donor blocked from admin UI');
 assert.deepEqual(errors,[]);console.log('BROWSER_SMOKE=PASS');
}finally{
 await browser?.close();if(web)web.kill();if(server)await new Promise(r=>server.close(r));await db.close();
}

