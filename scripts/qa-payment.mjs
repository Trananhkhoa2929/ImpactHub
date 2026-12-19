
import {chromium} from '../demo-ui/node_modules/playwright-core/index.mjs';
import {openDatabase,migrate} from '../server/src/db.js';
import {createModules} from '../server/src/container.js';
import {createApp} from '../server/src/app.js';
import {VnpayAdapter} from '../server/src/modules/donation/vnpay.adapter.js';
import {buildServer} from '../server/node_modules/pay-sandbox/dist/index.js';
import {spawn} from 'node:child_process';
import {resolve} from 'node:path';
import {existsSync,writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const db=await openDatabase({memory:true});
let server,web,browser,emulator;
mkdirSync('.integration-local/qa/browser',{recursive:true});
const origin='http://127.0.0.1:33101',base='http://127.0.0.1:3002/api',results=[];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function check(name,fn){try{await fn();results.push({name,status:'PASS'});console.log('PASS '+name)}catch(e){results.push({name,status:'FAIL',error:e.message});console.log('FAIL '+name+': '+e.message)}}
async function wait(fn,n=150){for(let i=0;i<n;i++){try{if(await fn())return}catch{}await sleep(200)}throw Error('Timed out')}
try{
 await migrate(db);
 emulator=await buildServer({config:{host:'127.0.0.1',port:0,providers:{vnpay:{tmnCode:'TESTONLY',hashSecret:'test-only-secret',ipnUrl:base+'/donations/sandbox/ipn',ipnMethod:'GET',defaultReturnUrl:origin+'/payments/vnpay/return'}}}});
 const gatewayBase=await emulator.app.listen({host:'127.0.0.1',port:0});
 const gateway=new VnpayAdapter({baseUrl:gatewayBase,tmnCode:'TESTONLY',hashSecret:'test-only-secret',returnUrl:origin+'/payments/vnpay/return'});
 const modules=await createModules({pool:db,sandboxGateway:gateway,imageStorage:{upload:async()=>({url:'/photos/education.webp',publicId:'qa'}),delete:async()=>{}}});
 server=createApp(modules).listen(3002,'127.0.0.1');await new Promise((r,j)=>{server.once('listening',r);server.once('error',j)});
 async function reg(name){const email=name+'@qa.test',password='BrowserTest2026';const r=await fetch(base+'/auth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name,email,password,confirmPassword:password,terms:true})});assert.equal(r.status,201);const b=await r.json();return {id:b.account.id,email,password}}
 const org=await reg('Organizer'),donor=await reg('Donor');
 await db.query('INSERT INTO user_role(user_id,role_id) VALUES ($1,2)',[org.id]);
 const c=(await db.query("INSERT INTO campaign(organizer_id,title,summary,story,cover_image_url,cover_public_id,goal_amount,deadline,status,category) VALUES ($1,'QA payment campaign','Summary','Story','/photos/education.webp','seed/education',1000000,'2027-12-31','ACTIVE','Education') RETURNING id",[org.id])).rows[0].id;
 web=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-p','33101','-H','127.0.0.1'],{cwd:resolve('demo-ui'),stdio:['ignore','ignore','inherit']});
 await wait(async()=>(await fetch(origin+'/api/health')).ok);
 const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
 browser=await chromium.launch({executablePath:existsSync(edge)?edge:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const page=await browser.newPage();page.setDefaultTimeout(7000);
 await page.goto(origin+'/login');await page.getByLabel('Email address',{exact:true}).fill(donor.email);await page.locator('input[type=password]').first().fill(donor.password);await page.getByRole('button',{name:'Log in',exact:true}).click();await page.waitForURL('**/campaigns');
 await page.goto(origin+'/campaigns/'+c+'/donate');
 let id;
 await check('Browser opens actual VNPay simulator',async()=>{await page.getByRole('button',{name:'VNPay sandbox',exact:true}).click();await page.getByRole('button',{name:'Continue',exact:true}).click();await page.getByRole('button',{name:'Continue',exact:true}).click();await page.getByRole('button',{name:"Open payment simulator",exact:true}).click();await page.waitForURL(u=>u.origin===gatewayBase);id=await page.evaluate(()=>new URL(location.href).searchParams.get('vnp_TxnRef'));if(!id)id=(await db.query('SELECT id FROM sandbox_payment_session')).rows[0].id.replaceAll('-','');assert.equal(id.length,32)});
 if(id){
  await check('Simulator signed settlement visible on return page',async()=>{const r=await fetch(gatewayBase+'/__sandbox/providers/vnpay/orders/'+id+'/webhook',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({status:'00'})});assert.equal(r.status,200);await page.goto(origin+'/payments/vnpay/return?vnp_TxnRef='+id);await page.getByText('Sandbox contribution recorded.',{exact:true}).waitFor();await page.waitForTimeout(500);await page.screenshot({path:'.integration-local/qa/browser/payment-success.png',animations:'disabled'});const x=(await db.query('SELECT amount_raised FROM campaign WHERE id=$1',[c])).rows[0];assert.equal(Number(x.amount_raised),100000)});
  await check('Reload successful payment result preserves verification',async()=>{await page.reload();await page.getByText('Sandbox contribution recorded.',{exact:true}).waitFor({timeout:7000})});
 }
 await check('Missing reference does not leave permanent loading',async()=>{await page.evaluate(()=>sessionStorage.removeItem('impacthub-sandbox-id'));await page.goto(origin+'/payments/vnpay/return');await page.getByText('Payment result',{exact:true}).waitFor();await page.getByText('Missing or invalid payment reference. Return to your donation history.',{exact:true}).waitFor();assert.equal(await page.getByText('Waiting for verified payment status...', {exact:true}).count(),0)});
}finally{
 writeFileSync('.integration-local/qa/payment-browser.json',JSON.stringify(results,null,2));console.log('PAYMENT_RESULTS '+JSON.stringify(results));if(results.some(x=>x.status==='FAIL')||results.length!==4)process.exitCode=1;await browser?.close();web?.kill();if(server)await new Promise(r=>server.close(r));await emulator?.app.close();await db.close();
}
