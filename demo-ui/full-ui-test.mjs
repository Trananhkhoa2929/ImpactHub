import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright-core';
import bcrypt from '../server/node_modules/bcryptjs/index.js';

const root=fileURLToPath(new URL('.',import.meta.url));
const base='http://127.0.0.1:3017', apiBase='http://127.0.0.1:4017';
const out=join(root,'.qa-artifacts',new Date().toISOString().replace(/[:.]/g,'-'));
await mkdir(out,{recursive:true});
delete process.env.DATABASE_URL;
process.env.NODE_ENV='development';
process.env.CLIENT_ORIGIN=base;
process.env.IMPACTHUB_DATA_DIR=join(out,'database');
const {openDatabase,migrate}=await import('../server/src/db.js');
const {createApp}=await import('../server/src/app.js');
const secret='isolated-full-ui-qa-secret-never-use-in-production';
const pass='AcceptanceQA123!';
const future=new Date(Date.now()+45*86400000).toISOString().slice(0,10);
const photo=join(root,'public/photos/books.webp');
const cover='data:image/webp;base64,'+(await readFile(photo)).toString('base64');
let db,server,next,browser,active='SETUP',lastPage;
const results=[],network=[],pageErrors=[],consoleErrors=[],unexpected=[],fixtures={};
const expectedCounts=[14,9,19,24,14,12,7,14];
const query=async(sql,args=[])=> (await db.query(sql,args)).rows;
const one=async(sql,args=[])=> (await query(sql,args))[0];
const num=(v)=>Number(v);
const portReady=async(url)=>{for(let i=0;i<80;i++){try{if((await fetch(url)).ok)return}catch{}await delay(250)}throw Error('Server did not start: '+url)};
async function startApi(){db=await openDatabase();await migrate(db);server=createApp(db,secret,{rateLimitEnabled:false}).listen(4017,'127.0.0.1');await new Promise((ok,no)=>{server.once('listening',ok);server.once('error',no)});await portReady(apiBase+'/api/health')}
async function stopApi(){if(server){await new Promise(r=>server.close(r));server=null}if(db){await db.close();db=null}}
async function startUi(){next=spawn(process.execPath,[resolve(root,'node_modules/next/dist/bin/next'),'start','--hostname','127.0.0.1','--port','3017'],{cwd:root,windowsHide:true,env:{...process.env,NODE_ENV:'production',IMPACTHUB_API_URL:apiBase,IMPACTHUB_DIST_DIR:'.next-qa'},stdio:['ignore','pipe','pipe']});next.stdout.on('data',b=>process.stdout.write(b));next.stderr.on('data',b=>process.stderr.write(b));await portReady(base+'/api/health')}
async function stopUi(){if(next&&next.exitCode===null){const exit=new Promise(r=>next.once('exit',r));next.kill();await exit}next=null}
const cases=[];
function add(id,title,fn){cases.push({id,title,fn})}
const B=(p,n)=>p.getByRole('button',{name:n,exact:typeof n==='string'});
const H=(p,n)=>p.getByRole('heading',{name:n,exact:true}).first();
const T=(p,n)=>p.getByText(n,{exact:true}).first();
const F=(p,n,v)=>p.getByLabel(n,{exact:true}).fill(String(v));
const visible=async(l)=>{await l.waitFor({state:'visible',timeout:7000});assert.ok(await l.isVisible())};
const absent=async(l)=>{await l.waitFor({state:'hidden',timeout:5000});assert.equal(await l.count(),0)};
const disabled=async(l)=>{await visible(l);assert.equal(await l.isDisabled(),true)};
const click=async(p,n)=>{lastPage=p;await B(p,n).click()};
const toast=async(p,pattern)=>{await visible(p.getByRole('status').filter({hasText:pattern}).last())};
const nav=async(p,path,{offline=false}={})=>{
 lastPage=p;
 const waiter=p.waitForResponse(r=>r.url().includes('/api/bootstrap'),{timeout:10000}).catch(()=>null);
 const r=await p.goto(base+path,{waitUntil:'domcontentloaded'});assert.equal(r.status(),200);
 await waiter;await p.locator('main [aria-busy=true]').waitFor({state:'hidden',timeout:10000});
 if(!offline)await p.waitForFunction(()=>!!document.querySelector('main h1, main h2, main .page-heading'),{timeout:7000});
};
const route=async(p,path)=>{await p.waitForURL(u=>u.pathname===path,{timeout:8000});await p.locator('main [aria-busy=true]').waitFor({state:'hidden'})};
const mutate=async(p,method,path,action,code)=>{
 lastPage=p;
 const response=p.waitForResponse(r=>new URL(r.url()).pathname==='/api'+path&&r.request().method()===method,{timeout:8000});
 await action();const r=await response;assert.equal(r.status(),code,method+' '+path+' unexpected status '+r.status());
 const body=await r.json();if(code>=400)await toast(p,body.message);
 else await p.waitForFunction(()=>!document.querySelector('button:disabled[data-qa-busy]')).catch(()=>{});
 return body;
};
const roleOf=async(id)=>(await one('SELECT role FROM users WHERE id=$1',[id])).role;
const post=async(id)=>one('SELECT * FROM posts WHERE id=$1',[id]);
const camp=async(id)=>one('SELECT * FROM campaigns WHERE id=$1',[id]);
const count=async(table)=>num((await one('SELECT count(*) AS n FROM '+table)).n);
const wallet=async(id)=>num((await one('SELECT wallet_balance FROM users WHERE id=$1',[id])).wallet_balance);
const checkStatus=async(table,id,status)=>assert.equal((await one('SELECT status FROM '+table+' WHERE id=$1',[id])).status,status);
const row=(p,title)=>p.locator('tr').filter({hasText:title});
const reviewRow=(p,title)=>p.locator('.review-item').filter({hasText:title});
const detail=(p,id)=>nav(p,'/community/'+id);
const cdetail=(p,id)=>nav(p,'/campaigns/'+id);
const noOverflow=async(p)=>assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
const imageOK=async(l)=>{await visible(l);await l.evaluate(el=>{el.loading='eager'});await l.evaluate(el=>el.decode());assert.ok(await l.evaluate(el=>el.naturalWidth>0))};
async function userFixture(name,role){return (await one('INSERT INTO users(name,email,password_hash,role) VALUES($1,$2,$3,$4) RETURNING id',[name,name.toLowerCase().replaceAll(' ','-')+'@qa.test',fixtures.hash,role])).id}
async function postFixture(title,owner,status='Approved'){return (await one('INSERT INTO posts(owner_id,title,body,status,image) VALUES($1,$2,$3,$4,$5) RETURNING id',[owner,title,'Fixture story about community reading and support.',status,cover])).id}
async function campaignFixture(title,owner,status='Approved',category='Education',raised=0){return (await one('INSERT INTO campaigns(owner_id,title,summary,story,category,goal,end_date,image,status,raised) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id',[owner,title,'Fixture summary','Fixture story',category,50000000,future,cover,status,raised])).id}
async function page(width=1440,reducedMotion='no-preference'){const context=await browser.newContext({viewport:{width,height:900},reducedMotion,permissions:['clipboard-read','clipboard-write']});const p=await context.newPage();p.setDefaultTimeout(7000);p.on('pageerror',e=>pageErrors.push({case:active,url:p.url(),message:e.message}));p.on('console',m=>{if(m.type()==='error')consoleErrors.push({case:active,url:p.url(),message:m.text()})});p.on('response',r=>{if(r.url().includes('/api/'))network.push({case:active,method:r.request().method(),path:new URL(r.url()).pathname,status:r.status()});if(r.status()>=500&&!['T08.11','T08.12'].includes(active))unexpected.push({case:active,status:r.status(),url:r.url()})});return p}
async function login(p,email,password=pass,code=200){await nav(p,'/login');await F(p,'Email address',email);await F(p,'Password',password);await mutate(p,'POST','/auth/login',()=>click(p,'Log in'),code);if(code===200){await route(p,'/campaigns');await visible(H(p,'Find a cause to support.'))}else assert.ok(p.url().endsWith('/login'))}
async function register(p,over={},code=201){const v={name:'QA Registered',email:'registered@qa.test',password:pass,confirm:pass,terms:true,...over};await nav(p,'/register');await F(p,'Your name',v.name);await F(p,'Email address',v.email);await F(p,'Password',v.password);await F(p,'Confirm password',v.confirm);await p.getByRole('checkbox').setChecked(v.terms);const before=await count('users');const res=await mutate(p,'POST','/auth/register',()=>click(p,'Create account'),code);assert.equal(await count('users'),before+(code===201?1:0));if(code===201){await route(p,'/campaigns');await visible(T(p,v.name))}else assert.ok(p.url().endsWith('/register'));return res.account?.id}
async function logout(p){await nav(p,'/campaigns');await p.getByRole('button',{name:'Account menu'}).click();await mutate(p,'POST','/auth/logout',()=>p.getByRole('menuitem',{name:'Sign out'}).click(),200);await route(p,'/');await nav(p,'/profile');await visible(H(p,'Sign in to continue.'))}
async function setRole(p,id,role,code=200){await nav(p,'/admin/users/'+id);await B(p,new RegExp('^'+role)).click();await click(p,'Save changes');await mutate(p,'PATCH','/users/'+id+'/role',()=>click(p,'Confirm'),code);if(code===200){await toast(p,'Role updated.');assert.equal(await roleOf(id),role)}}
async function newPost(p,title,body,image=false,code=201){await nav(p,'/community/create');await F(p,'Post title (optional)',title);await F(p,'Post content (required)',body);if(image){await p.locator('input[type=file]').setInputFiles(photo);await imageOK(p.getByAltText('Preview of forum post image'))}const n=await count('posts');const res=await mutate(p,'POST','/posts',()=>click(p,'Send story for review'),code);assert.equal(await count('posts'),n+(code===201?1:0));if(code===201){await route(p,'/community');await visible(T(p,title));return res.post.id}}
async function editPost(p,id,body){await detail(p,id);await click(p,'More post actions');await p.getByRole('menuitem',{name:'Edit story'}).click();await F(p,'Post text',body);await mutate(p,'PATCH','/posts/'+id,()=>click(p,'Save changes'),200);await toast(p,'Story sent for review again.');await checkStatus('posts',id,'Pending');assert.equal((await post(id)).body,body)}
async function reviewPost(p,id,decision,reason='QA correction'){await nav(p,'/admin/posts/'+id);await visible(H(p,'Review this story.'));if(decision==='Rejected'){await B(p,/^Return to author/).click();await F(p,'Reason for rejection *',reason)}await mutate(p,'POST','/posts/'+id+'/review',()=>click(p,decision==='Approved'?'Approve post':'Reject post'),200);await route(p,'/admin/posts');await checkStatus('posts',id,decision)}
async function publicPost(p,id,title,expected){await nav(p,'/community');if(expected)await visible(p.locator('.forum-list').getByText(title,{exact:true}));else assert.equal(await p.locator('.forum-list').getByText(title,{exact:true}).count(),0);await detail(p,id);await visible(H(p,expected?title:'Content not found.'))}
async function campaignForm(p,v={}){await nav(p,'/campaigns/create');await F(p,'Campaign title *',v.title??'QA campaign');await F(p,'Short summary *',v.summary??'QA summary');await F(p,'Your story *',v.story??'QA story');await F(p,'Fundraising goal (VND) *',v.goal??50000000);await F(p,'End date *',v.end??future);if(v.image!==false){await p.locator('input[type=file]').setInputFiles(photo);await imageOK(p.getByAltText('Campaign cover preview'))}}
async function createCamp(p,v,state='Pending',code=201){await campaignForm(p,v);const n=await count('campaigns');const res=await mutate(p,'POST','/campaigns',()=>click(p,state==='Draft'?'Save for later':'Send for review'),code);assert.equal(await count('campaigns'),n+(code===201?1:0));if(code===201){await route(p,'/my-campaigns');await visible(row(p,v.title));await checkStatus('campaigns',res.campaign.id,state);return res.campaign.id}}
async function openEdit(p,title){await nav(p,'/my-campaigns');await click(p,'Actions for '+title);await p.getByRole('menuitem',{name:'Edit campaign'}).click();await route(p,'/campaigns/create');await visible(H(p,'Edit your fundraiser'))}
async function reviewCampaign(p,id,decision,reason='QA budget correction'){await nav(p,'/admin/campaigns/'+id);await visible(H(p,'Review this fundraiser.'));await B(p,decision==='Approved'?/^Approve campaign .+/:/^Reject campaign/).click();if(decision==='Rejected')await F(p,'Reason for rejection *',reason);await mutate(p,'POST','/campaigns/'+id+'/review',()=>click(p,decision==='Approved'?'Approve campaign':'Return to organizer'),200);await route(p,'/admin/campaigns');await checkStatus('campaigns',id,decision)}
async function publicCampaign(p,id,title,expected){await nav(p,'/campaigns');if(expected)await visible(p.locator('.campaign-grid').getByText(title,{exact:true}));else assert.equal(await p.locator('.campaign-grid').getByText(title,{exact:true}).count(),0);await cdetail(p,id);await visible(H(p,expected?title:'Content not found.'))}
async function report(p,id,code=201){await detail(p,id);await click(p,'More post actions');await p.getByRole('menuitem',{name:'Report this post'}).click();await click(p,'Misleading content');await F(p,'Additional details (optional)','QA report');await mutate(p,'POST','/posts/'+id+'/report',()=>click(p,'Submit report'),code);if(code===201)await toast(p,'Thanks for letting us know.')}
async function moderate(p,id,action){await nav(p,'/admin/reports/'+id);await visible(H(p,'Review reported post'));await B(p,action==='dismiss'?/^Keep the post/:action==='hide'?/^Hide post .+/:/^Remove post .+/).click();await mutate(p,'POST','/posts/'+id+'/moderate',()=>click(p,{dismiss:'Keep post',hide:'Hide post',remove:'Remove post'}[action]),200);await route(p,'/admin/reports')}
async function checkout(p,id){await cdetail(p,id);await click(p,'Donate now');await route(p,'/campaigns/'+id+'/donate');await visible(H(p,'How much would you like to give?'))}
async function confirmSteps(p,amount=100000,anonymous=false){await F(p,'Or enter another amount (VND)',amount);await p.getByRole('checkbox').setChecked(anonymous);await click(p,'Continue');await visible(H(p,'Your demo wallet'));await click(p,'Continue');await visible(H(p,'One last look'))}
async function donation(p,id,amount,anonymous=false,double=false){await checkout(p,id);await confirmSteps(p,amount,anonymous);const before=await count('donations');const balance=await wallet(fixtures.donor);await mutate(p,'POST','/campaigns/'+id+'/donations',async()=>{if(double){await B(p,'Confirm donation').dblclick()}else await click(p,'Confirm donation')},201);await visible(H(p,'Thank you for making a difference!'));assert.equal(await count('donations'),before+1);assert.equal(await wallet(fixtures.donor),balance-amount)}
let guest,admin,org,donor,other,reg,invalid,mobile;
let registered,mainPost,imagePost,draft,approvedDonationBefore,donationId,initialWallet;
const mainTitle='QA Lifecycle Story', cTitle='QA Lifecycle Fundraiser';
function required(v,label){if(!v){const e=Error('Missing prerequisite: '+label);e.blocked=true;throw e}return v}
const pid=()=>required(mainPost,'T03.01');
const cid=()=>required(draft,'T04.02');

add('T01.01','Register valid account',async()=>{registered=await register(reg);assert.equal(await roleOf(registered),'Donor')});
add('T01.02','Duplicate email',()=>register(invalid,{email:'registered@qa.test'},409));
add('T01.03','Case insensitive email',()=>register(invalid,{email:'REGISTERED@QA.TEST'},409));
add('T01.04','Invalid email',()=>register(invalid,{email:'abc123'},400));
add('T01.05','Blank name',()=>register(invalid,{name:'',email:'blank@qa.test'},400));
add('T01.06','Short password',()=>register(invalid,{email:'short@qa.test',password:'Abc123',confirm:'Abc123'},400));
add('T01.07','Password no digit',()=>register(invalid,{email:'nodigit@qa.test',password:'Abcdefgh',confirm:'Abcdefgh'},400));
add('T01.08','Mismatched password',()=>register(invalid,{email:'mismatch@qa.test',confirm:'Different123!'},400));
add('T01.09','Terms unchecked',()=>register(invalid,{email:'terms@qa.test',terms:false},400));
add('T01.10','Login valid',()=>login(reg,'registered@qa.test'));
add('T01.11','Wrong password',()=>login(invalid,'registered@qa.test','BadPass123!',401));
add('T01.12','Unknown email',()=>login(invalid,'missing@qa.test',pass,401));
add('T01.13','Session reload',async()=>{await nav(reg,'/profile');await visible(H(reg,'QA Registered'));await reg.reload();await visible(H(reg,'QA Registered'))});
add('T01.14','Logout and revoked session',async()=>{const cookies=await reg.context().cookies();const token=cookies.find(c=>c.name==='impacthub_session');assert.ok(token);await logout(reg);const r=await fetch(apiBase+'/api/auth/me',{headers:{Cookie:token.name+'='+token.value}});assert.equal((await r.json()).account,null)});
add('T02.01','New account default Donor',async()=>{await login(reg,'registered@qa.test');await nav(reg,'/profile');await visible(reg.locator('.profile-role').getByText('Donor',{exact:true}));assert.equal(await roleOf(required(registered,'T01.01')),'Donor')});
add('T02.02','Guest admin guard',async()=>{await nav(guest,'/admin/posts');await visible(H(guest,'Sign in to continue.'))});
add('T02.03','Donor admin guard',async()=>{await nav(donor,'/admin/campaigns');await visible(H(donor,'This area is restricted.'))});
add('T02.04','Donor campaign guard',async()=>{await nav(donor,'/campaigns/create');await visible(H(donor,'This area is restricted.'))});
add('T02.05','Admin users list',async()=>{await nav(admin,'/admin/users');await visible(H(admin,'Manage community access'));await visible(row(admin,'registered@qa.test'))});
add('T02.06','Assign Organizer',()=>setRole(admin,required(registered,'registration'),'Organizer'));
add('T02.07','Organizer permissions updated',async()=>{await nav(reg,'/campaigns/create');await visible(H(reg,'Tell us about your cause'))});
add('T02.08','Revoke Organizer',async()=>{await setRole(admin,registered,'Donor');await nav(reg,'/campaigns/create');await visible(H(reg,'This area is restricted.'))});
add('T02.09','Admin self-role denied',async()=>{await setRole(admin,fixtures.admin,'Donor',403);assert.equal(await roleOf(fixtures.admin),'Admin')});

add('T03.01','Submit post',async()=>{mainPost=await newPost(donor,mainTitle,'Original QA story');await checkStatus('posts',mainPost,'Pending')});
add('T03.02','Empty post rejected',()=>newPost(donor,'Empty QA','',false,400));
add('T03.03','Valid image persists',async()=>{imagePost=await newPost(donor,'QA Image Story','Photo attachment',true);await detail(donor,imagePost);await imageOK(donor.getByAltText('Photo attached to this community story'));assert.equal((await post(imagePost)).image,cover)});
add('T03.04','Reject invalid upload',async()=>{await nav(donor,'/community/create');const upload=donor.locator('input[type=file]');await upload.setInputFiles({name:'bad.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg/>')});await toast(donor,'Choose a PNG, JPEG or WebP image.');await upload.setInputFiles({name:'big.png',mimeType:'image/png',buffer:Buffer.alloc(2000001)});await toast(donor,'Please select an image smaller than 2 MB.');assert.equal(await donor.getByAltText('Preview of forum post image').count(),0)});
add('T03.05','Owner sees pending',async()=>{await nav(donor,'/community');await visible(reviewRow(donor,mainTitle).getByText('Pending',{exact:true}))});
add('T03.06','Guest feed excludes pending',async()=>{await nav(guest,'/community');assert.equal(await guest.getByText(mainTitle,{exact:true}).count(),0)});
add('T03.07','Direct private post guard',async()=>{await detail(guest,pid());await visible(H(guest,'Content not found.'))});
add('T03.08','Admin post queue',async()=>{await nav(admin,'/admin/posts');await visible(reviewRow(admin,mainTitle))});
add('T03.09','Admin review detail including photo',async()=>{await nav(admin,'/admin/posts');await reviewRow(admin,'QA Image Story').getByRole('button',{name:'Review',exact:true}).click();await visible(admin.locator('.review-sheet'));await visible(admin.locator('.review-sheet').getByText('Photo attachment',{exact:true}));await imageOK(admin.locator('.review-sheet').getByAltText('Submitted image'));await visible(admin.locator('.review-sheet').getByText(/By QA Donor.*Pending/));await click(admin,'Close review sheet')});
add('T03.10','Reject requires reason',async()=>{await nav(admin,'/admin/posts/'+pid());await B(admin,/^Return to author/).click();await disabled(B(admin,'Reject post'));await checkStatus('posts',pid(),'Pending')});
add('T03.11','Reject post',()=>reviewPost(admin,pid(),'Rejected','Explain the context'));
add('T03.12','Author sees reason',async()=>{await detail(donor,pid());await visible(T(donor,'Explain the context'));await visible(T(donor,'Rejected'))});
add('T03.13','Edit rejected post',()=>editPost(donor,pid(),'Revised QA story'));
add('T03.14','Approve post',()=>reviewPost(admin,pid(),'Approved'));
add('T03.15','Public approved post',()=>publicPost(guest,pid(),mainTitle,true));
add('T03.16','Duplicate review blocked',async()=>{await nav(admin,'/admin/posts/'+pid());await visible(T(admin,'This story is no longer awaiting a decision.'));assert.equal(await B(admin,'Approve post').count(),0)});
add('T03.17','Edit published post returns pending',async()=>{await editPost(donor,pid(),'Edited public QA story');await publicPost(guest,pid(),mainTitle,false)});
add('T03.18','Admin cannot review own post',async()=>{const id=await newPost(admin,'QA Admin own post','Admin story');await nav(admin,'/admin/posts/'+id);await visible(T(admin,'You cannot review your own story.'));assert.equal(await B(admin,'Approve post').count(),0)});
add('T03.19','Owner deletes post',async()=>{await detail(donor,pid());await click(donor,'More post actions');await donor.getByRole('menuitem',{name:'Delete story'}).click();await mutate(donor,'DELETE','/posts/'+pid(),()=>click(donor,'Delete post'),200);await route(donor,'/community');await checkStatus('posts',pid(),'Deleted');await detail(donor,pid());await visible(H(donor,'Content not found.'))});

add('T04.01','Organizer create form',async()=>{await nav(org,'/campaigns/create');await visible(H(org,'Tell us about your cause'));await visible(org.getByLabel('Campaign title *',{exact:true}))});
add('T04.02','Save draft',async()=>{draft=await createCamp(org,{title:cTitle,summary:'',end:'',image:false},'Draft');await visible(row(org,cTitle).getByText('Draft',{exact:true}))});
add('T04.03','Draft private',()=>publicCampaign(guest,cid(),cTitle,false));
add('T04.04','Blank campaign title',()=>createCamp(org,{title:'',image:false},'Draft',400));
add('T04.05','Missing summary and story',async()=>{await createCamp(org,{title:'No summary',summary:''},'Pending',400);await createCamp(org,{title:'No story',story:''},'Pending',400)});
add('T04.06','Invalid goals',async()=>{for(const goal of [9999,-10000,10000.5])await createCamp(org,{title:'Invalid goal',goal},'Pending',400)});
add('T04.07','Past date',()=>createCamp(org,{title:'Past date',end:'2020-01-01'},'Pending',400));
add('T04.08','Missing campaign cover',()=>createCamp(org,{title:'No image',image:false},'Pending',400));
add('T04.09','Cover preview',async()=>{await campaignForm(org,{title:'Preview test'});await imageOK(org.getByAltText('Campaign cover preview'))});
add('T04.10','Draft fields restored',async()=>{await openEdit(org,cTitle);assert.equal(await org.getByLabel('Campaign title *',{exact:true}).inputValue(),cTitle);assert.equal(await org.getByLabel('Your story *',{exact:true}).inputValue(),'QA story');assert.equal(await org.getByLabel('Fundraising goal (VND) *',{exact:true}).inputValue(),'50000000')});
add('T04.11','Submit draft for review',async()=>{await openEdit(org,cTitle);await F(org,'Short summary *','QA summary');await F(org,'End date *',future);await org.locator('input[type=file]').setInputFiles(photo);await imageOK(org.getByAltText('Campaign cover preview'));await mutate(org,'PATCH','/campaigns/'+cid(),()=>click(org,'Send for review'),200);await route(org,'/my-campaigns');await checkStatus('campaigns',cid(),'Pending')});
add('T04.12','Pending campaign private',()=>publicCampaign(guest,cid(),cTitle,false));
add('T04.13','Admin review campaign details',async()=>{await nav(admin,'/admin/campaigns');await reviewRow(admin,cTitle).getByRole('button',{name:/Review/}).click();const sheet=admin.locator('.review-sheet');await visible(sheet);await visible(sheet.getByText(cTitle,{exact:true}));await visible(sheet.getByText('QA story',{exact:true}));await visible(sheet.getByText('QA summary',{exact:true}));await visible(sheet.getByText('Status: Pending',{exact:true}));await click(admin,'Close review sheet')});
add('T04.14','Reject campaign without reason',async()=>{await nav(admin,'/admin/campaigns/'+cid());await B(admin,/^Reject campaign/).click();await mutate(admin,'POST','/campaigns/'+cid()+'/review',()=>click(admin,'Return to organizer'),400);await checkStatus('campaigns',cid(),'Pending')});
add('T04.15','Reject campaign with reason',()=>reviewCampaign(admin,cid(),'Rejected','QA budget correction'));
add('T04.16','Owner sees rejection reason',async()=>{await nav(org,'/my-campaigns');await visible(row(org,cTitle).getByText('QA budget correction',{exact:true}))});
add('T04.17','Correct and resubmit',async()=>{await openEdit(org,cTitle);await F(org,'Your story *','Revised campaign story');await mutate(org,'PATCH','/campaigns/'+cid(),()=>click(org,'Send for review'),200);await route(org,'/my-campaigns');await checkStatus('campaigns',cid(),'Pending')});
add('T04.18','Approve campaign',()=>reviewCampaign(admin,cid(),'Approved'));
add('T04.19','Campaign becomes public',()=>publicCampaign(guest,cid(),cTitle,true));
add('T04.20','Public detail accurate',async()=>{await cdetail(guest,cid());await visible(H(guest,cTitle));await visible(T(guest,'Approved by administrator'));await visible(T(guest,'QA Organizer'));await imageOK(guest.locator('.detail-cover img'));assert.match(await guest.locator('.funding-panel-goal').innerText(),/50[.,]000[.,]000/);assert.equal(await guest.getByRole('progressbar').getAttribute('aria-valuenow'),'0')});
add('T04.21','Duplicate campaign review disabled',async()=>{await nav(admin,'/admin/campaigns/'+cid());await disabled(B(admin,'Approve campaign'))});
add('T04.22','Cannot edit approved campaign',async()=>{await nav(org,'/my-campaigns');await click(org,'Actions for '+cTitle);assert.equal(await org.getByRole('menuitem',{name:'Edit campaign'}).count(),0);await org.keyboard.press('Escape')});
add('T04.23','Close campaign',async()=>{await nav(org,'/my-campaigns');await click(org,'Actions for '+cTitle);await org.getByRole('menuitem',{name:'Close campaign'}).click();await mutate(org,'POST','/campaigns/'+cid()+'/close',()=>click(org,'Close campaign'),200);await visible(row(org,cTitle).getByText('Closed',{exact:true}));await checkStatus('campaigns',cid(),'Closed')});
add('T04.24','Closed campaign private and cannot donate',async()=>{await publicCampaign(guest,cid(),cTitle,false);await nav(donor,'/campaigns/'+cid()+'/donate');await visible(H(donor,'Content not found.'))});

add('T05.01','Community only approved',async()=>{await nav(guest,'/community');const shown=await guest.locator('.forum-list .post-card h3').allTextContents();const approved=(await query("SELECT title FROM posts WHERE status='Approved'")).map(r=>r.title);assert.deepEqual([...shown].sort(),approved.sort())});
add('T05.02','Post search title, author and body',async()=>{await nav(guest,'/community');const input=guest.getByLabel('Search community stories');for(const q of ['QA Public Reading','QA Organizer','community reading']){await input.fill(q);await visible(guest.locator('.forum-list').getByText('QA Public Reading',{exact:true}));assert.ok(await guest.locator('.forum-list .post-card').count()>0)}});
add('T05.03','Community empty search reset',async()=>{await nav(guest,'/community');await guest.getByLabel('Search community stories').fill('not-found-qa-xyz');await visible(H(guest,"We couldn't find that story."));await click(guest,'Clear search');await visible(guest.locator('.forum-list').getByText('QA Public Reading',{exact:true}))});
add('T05.04','Reaction adds support',async()=>{await detail(donor,fixtures.publicPost);await mutate(donor,'POST','/posts/'+fixtures.publicPost+'/reaction',()=>click(donor,'Show support'),200);await visible(B(donor,'Supported'));assert.equal(await B(donor,'Supported').getAttribute('aria-pressed'),'true');assert.equal(num((await one('SELECT count(*) AS n FROM post_reactions WHERE post_id=$1',[fixtures.publicPost])).n),1)});
add('T05.05','Remove reaction',async()=>{await mutate(donor,'POST','/posts/'+fixtures.publicPost+'/reaction',()=>click(donor,'Supported'),200);await visible(B(donor,'Show support'));assert.equal(num((await one('SELECT count(*) AS n FROM post_reactions WHERE post_id=$1',[fixtures.publicPost])).n),0)});
add('T05.06','Comment',async()=>{await detail(donor,fixtures.publicPost);await donor.getByPlaceholder('What would you like to share?').fill('QA comment persisted');await mutate(donor,'POST','/posts/'+fixtures.publicPost+'/comments',()=>click(donor,'Post comment'),201);await visible(T(donor,'QA comment persisted'));assert.equal((await one('SELECT user_id FROM post_comments WHERE body=$1',['QA comment persisted'])).user_id,fixtures.donor)});
add('T05.07','Comment reload',async()=>{await detail(donor,fixtures.publicPost);await visible(T(donor,'QA comment persisted'))});
add('T05.08','Share clipboard link works',async()=>{await detail(donor,fixtures.publicPost);await click(donor,'Share');const url=await donor.locator('.share-url').innerText();await click(donor,'Copy link');await toast(donor,'Link copied to clipboard.');assert.equal(await donor.evaluate(()=>navigator.clipboard.readText()),url);await guest.goto(url);await visible(H(guest,'QA Public Reading'))});
add('T05.09','Report post',async()=>{await report(donor,fixtures.publicPost);assert.equal(num((await one('SELECT count(*) AS n FROM post_reports WHERE post_id=$1',[fixtures.publicPost])).n),1)});
add('T05.10','Duplicate report blocked',async()=>{await report(donor,fixtures.publicPost,409);assert.equal(num((await one('SELECT count(*) AS n FROM post_reports WHERE post_id=$1',[fixtures.publicPost])).n),1)});
add('T05.11','Admin report queue',async()=>{await nav(admin,'/admin/reports');const r=row(admin,'QA Public Reading');await visible(r);assert.match(await r.innerText(),/Misleading content/);await visible(r.getByRole('button',{name:'Review',exact:true}))});
add('T05.12','Dismiss report keeps published',async()=>{await moderate(admin,fixtures.publicPost,'dismiss');await publicPost(guest,fixtures.publicPost,'QA Public Reading',true);assert.equal((await one('SELECT status FROM post_reports WHERE post_id=$1',[fixtures.publicPost])).status,'Dismissed')});
add('T05.13','Hide reported story',async()=>{await report(other,fixtures.publicPost);await moderate(admin,fixtures.publicPost,'hide');await checkStatus('posts',fixtures.publicPost,'Hidden');await publicPost(guest,fixtures.publicPost,'QA Public Reading',false)});
add('T05.14','Remove other reported story',async()=>{await report(donor,fixtures.removePost);await moderate(admin,fixtures.removePost,'remove');await checkStatus('posts',fixtures.removePost,'Deleted');await publicPost(guest,fixtures.removePost,'QA Remove Story',false)});

add('T06.01','Guest donation requires login',async()=>{await cdetail(guest,fixtures.fund);await click(guest,'Donate now');await visible(guest.locator('.global-dialog'));await visible(guest.locator('.global-dialog').getByRole('button',{name:'Log in',exact:true}));await click(guest,'Close dialog')});
add('T06.02','Select preset amount',async()=>{await checkout(donor,fixtures.fund);await B(donor,/^100[.,]000/).click();assert.equal(await donor.getByLabel('Or enter another amount (VND)',{exact:true}).inputValue(),'100000');assert.equal(await B(donor,/^100[.,]000/).getAttribute('aria-pressed'),'true')});
add('T06.03','Below minimum',async()=>{await checkout(donor,fixtures.fund);await F(donor,'Or enter another amount (VND)',5000);await disabled(B(donor,'Continue'))});
add('T06.04','Insufficient wallet',async()=>{await checkout(donor,fixtures.fund);await F(donor,'Or enter another amount (VND)',3000000);await click(donor,'Continue');await visible(H(donor,'Your demo wallet'));await visible(donor.locator('.alert'));await disabled(B(donor,'Continue'))});
add('T06.05','Valid donation checkout',async()=>{initialWallet=await wallet(fixtures.donor);approvedDonationBefore=num((await camp(fixtures.fund)).raised);await donation(donor,fixtures.fund,100000);donationId=(await one('SELECT id FROM donations WHERE user_id=$1 ORDER BY id DESC LIMIT 1',[fixtures.donor])).id});
add('T06.06','Wallet deducted correctly',async()=>{assert.equal(await wallet(fixtures.donor),required(initialWallet,'T06.05')-100000);await visible(donor.locator('.sticky .summary-line').filter({hasText:'Remaining wallet balance'}).getByText(/2[.,]400[.,]000/))});
add('T06.07','Progress increments',async()=>{await nav(donor,'/campaigns/'+fixtures.fund+'/progress');await visible(H(donor,'Where your support goes.'));assert.equal(num((await camp(fixtures.fund)).raised),approvedDonationBefore+100000);await visible(donor.locator('.stats .panel').filter({hasText:'Raised so far'}).locator('.metric').getByText(/100[.,]000/))});
add('T06.08','Donation history entry',async()=>{await nav(donor,'/donations');const r=row(donor,'QA Fund for Donations');await visible(r);assert.match(await r.innerText(),/100[.,]000/);assert.ok((await one('SELECT created_at FROM donations WHERE id=$1',[required(donationId,'T06.05')])).created_at)});
add('T06.09','Anonymous donation',async()=>{await donation(donor,fixtures.fund,50000,true);assert.equal((await one('SELECT anonymous FROM donations WHERE user_id=$1 ORDER BY id DESC LIMIT 1',[fixtures.donor])).anonymous,true);await nav(donor,'/campaigns/'+fixtures.fund+'/progress');await visible(T(donor,'Anonymous contribution'))});
add('T06.10','Reload does not duplicate',async()=>{await nav(donor,'/donations');const n=await count('donations');const rows=await donor.locator('tbody tr').count();await donor.reload();await visible(H(donor,'My donations'));assert.equal(await donor.locator('tbody tr').count(),rows);assert.equal(await count('donations'),n)});
add('T06.11','Rapid confirm double click',()=>donation(donor,fixtures.fund,100000,false,true));
add('T06.12','Closed campaign donation denied',async()=>{await nav(donor,'/campaigns/'+fixtures.closed+'/donate');await visible(H(donor,'Content not found.'));assert.equal(await B(donor,'Confirm donation').count(),0)});

add('T07.01','Profile matches session',async()=>{await nav(donor,'/profile');await visible(H(donor,'QA Donor'));await visible(T(donor,'qa-donor@qa.test'))});
add('T07.02','Edit name and bio',async()=>{await nav(donor,'/profile/edit');await F(donor,'Full name','QA Donor Updated');await F(donor,'Short bio','QA profile bio');await mutate(donor,'PATCH','/auth/me',()=>click(donor,'Save changes'),200);await route(donor,'/profile');await visible(H(donor,'QA Donor Updated'));await visible(T(donor,'QA profile bio'))});
add('T07.03','Duplicate profile email rejected',async()=>{await nav(donor,'/profile/edit');await F(donor,'Email','qa-organizer@qa.test');await mutate(donor,'PATCH','/auth/me',()=>click(donor,'Save changes'),409);assert.equal((await one('SELECT email FROM users WHERE id=$1',[fixtures.donor])).email,'qa-donor@qa.test')});
add('T07.04','Profile reload',async()=>{await nav(donor,'/profile');await donor.reload();await visible(H(donor,'QA Donor Updated'));await visible(T(donor,'QA profile bio'))});
add('T07.05','Logout and login retain data',async()=>{await logout(donor);await login(donor,'qa-donor@qa.test');await nav(donor,'/profile');await visible(H(donor,'QA Donor Updated'));await nav(donor,'/donations');await visible(row(donor,'QA Fund for Donations').first());assert.equal(await row(donor,'QA Fund for Donations').count(),3);await nav(org,'/my-campaigns');await visible(row(org,cTitle));await nav(donor,'/community');await visible(reviewRow(donor,'QA Image Story'))});
add('T07.06','Other donor isolated history',async()=>{await nav(other,'/donations');await visible(H(other,'Your first contribution starts here.'));assert.equal(await other.locator('tbody tr').count(),0)});
add('T07.07','Full restart persists database and session',async()=>{const before={users:await count('users'),posts:await count('posts'),campaigns:await count('campaigns'),audit:await count('audit_events'),donations:await count('donations')};await stopUi();await stopApi();await startApi();await startUi();for(const [table,n] of Object.entries(before))assert.equal(await count(table==='audit'?'audit_events':table),n);await nav(donor,'/profile');await visible(H(donor,'QA Donor Updated'));await nav(org,'/my-campaigns');await visible(row(org,cTitle).getByText('Closed',{exact:true}));await nav(admin,'/admin/posts');await visible(reviewRow(admin,'QA Image Story'))});

add('T08.01','Home visual integrity',async()=>{await nav(guest,'/');await visible(guest.locator('main h1'));await imageOK(guest.locator('.hero-art img').first());await visible(guest.locator('.campaign-card').first());await noOverflow(guest);await guest.screenshot({path:join(out,'home.png'),fullPage:true})});
add('T08.02','Hero carousel',async()=>{await nav(guest,'/');const label=await guest.locator('.hero-caption strong').innerText();await click(guest,'Next slide');await guest.waitForFunction(old=>document.querySelector('.hero-caption strong')?.textContent!==old,label);await click(guest,'Previous slide');await visible(guest.locator('.hero-caption').getByText(label,{exact:true}))});
add('T08.03','Campaign category and sorting',async()=>{await nav(guest,'/campaigns');await click(guest,'Education');assert.ok(await guest.locator('.campaign-card').count()>0);assert.ok((await guest.locator('.category-kicker').allTextContents()).every(x=>x==='Education'));await click(guest,'All');await guest.locator('.sort-select').selectOption('Most funded');const amounts=await guest.locator('.campaign-card .amounts strong').allTextContents();const values=amounts.map(x=>Number(x.replace(/\D/g,'')));assert.deepEqual(values,[...values].sort((a,b)=>b-a))});
add('T08.04','Campaign empty search',async()=>{await nav(guest,'/campaigns');await guest.getByPlaceholder('Search by cause or organizer').fill('not-existing-qa');await visible(H(guest,'Nothing quite matches yet.'));await click(guest,'See all campaigns');await visible(guest.locator('.campaign-card').first())});
add('T08.05','FAQ opens and closes',async()=>{await nav(guest,'/');const f=guest.locator('.faq-item').first();await f.locator('summary').click();assert.equal(await f.evaluate(e=>e.open),true);await f.locator('summary').click();assert.equal(await f.evaluate(e=>e.open),false)});
add('T08.06','Desktop review drawer',async()=>{await nav(admin,'/admin/posts');await reviewRow(admin,'QA Image Story').getByRole('button',{name:'Review',exact:true}).click();const s=admin.locator('.review-sheet');await visible(s);await delay(450);const b=await s.boundingBox();assert.ok(b.x>600&&b.width<700);assert.ok(Math.abs(b.x+b.width-1440)<3);await admin.screenshot({path:join(out,'desktop-drawer.png')});await click(admin,'Close review sheet');await route(admin,'/admin/posts')});
add('T08.07','Mobile bottom sheet',async()=>{await nav(mobile,'/admin/posts');await reviewRow(mobile,'QA Image Story').getByRole('button',{name:'Review',exact:true}).click();const s=mobile.locator('.review-sheet');await visible(s);await delay(450);const b=await s.boundingBox();assert.ok(b.x>=-1&&b.x+b.width<=391&&b.y>=0);assert.ok(await s.evaluate(e=>e.scrollWidth<=e.clientWidth+1));await mobile.screenshot({path:join(out,'mobile-sheet.png')});await click(mobile,'Close review sheet')});
add('T08.08','Mobile nav 360 and 390',async()=>{for(const width of [360,390]){await mobile.setViewportSize({width,height:844});await nav(mobile,'/campaigns');const bottom=mobile.getByRole('navigation',{name:'Mobile navigation'});await visible(bottom);const b=await bottom.boundingBox();assert.ok(b.y+b.height<=845);await bottom.getByRole('button',{name:'Community',exact:true}).click();await route(mobile,'/community');await noOverflow(mobile)}});
add('T08.09','Mobile tables',async()=>{const mobileDonor=await page(390);try{await login(mobileDonor,'qa-donor@qa.test');for(const [p,path,expected] of [[mobile,'/admin/users','qa-donor@qa.test'],[mobileDonor,'/donations','QA Fund for Donations']]){for(const width of [360,390]){await p.setViewportSize({width,height:844});await nav(p,path);await visible(row(p,expected).first());await noOverflow(p);assert.ok(await p.locator('.table-wrap').evaluate(e=>e.scrollWidth<=e.clientWidth+1));assert.ok(await p.locator('tbody tr').evaluateAll(rows=>rows.every(r=>r.getBoundingClientRect().right<=innerWidth+1&&r.scrollWidth<=r.clientWidth+1)));await p.screenshot({path:join(out,'table-'+path.split('/').pop()+'-'+width+'.png')})}}}finally{await mobileDonor.context().close()}});
add('T08.10','Workspace no footer',async()=>{for(const path of ['/profile','/admin/users']){await nav(admin,path);assert.equal(await admin.locator('.site-footer').count(),0)}});
add('T08.11','Real API outage shows error',async()=>{await stopApi();await nav(guest,'/campaigns',{offline:true});await visible(H(guest,'We could not connect.'));await visible(B(guest,'Try again'))});
add('T08.12','API recovery without reload',async()=>{await startApi();await click(guest,'Try again');await visible(H(guest,'Find a cause to support.'));await visible(guest.locator('.campaign-card').first())});
add('T08.13','Browser errors review',async()=>{assert.deepEqual(pageErrors,[]);assert.deepEqual(unexpected,[]);const residual=consoleErrors.filter(e=>!/^Failed to load resource: the server responded with a status of (400|401|403|404|409|500|502|503)/.test(e.message)&&!(['T08.11','T08.12'].includes(e.case)&&/ERR_|Failed to fetch/i.test(e.message)));assert.deepEqual(residual,[])});
add('T08.14','Reduced motion respected',async()=>{const p=await page(390,'reduce');await nav(p,'/');assert.ok(await p.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches));await visible(p.locator('.hero-art'));assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).scrollBehavior),'auto');const anim=await p.locator('.campaign-card .cover img').first().evaluate(e=>getComputedStyle(e).transitionDuration);assert.equal(anim,'0s');await p.context().close()});

async function writeReport(){
 const counts=Object.fromEntries(['PASS','FAIL','BLOCKED','NOT RUN'].map(s=>[s,results.filter(r=>r.status===s).length]));
 const summary={total:cases.length,counts,results,network,pageErrors,consoleErrors,unexpected,environment:{base,apiBase,database:'isolated persistent PGlite',browser:'Chromium',headless:process.env.QA_HEADED!=='1'}};
 await writeFile(join(out,'results.json'),JSON.stringify(summary,null,2));
 await writeFile(join(out,'results.md'),['# ImpactHub full UI acceptance','',JSON.stringify(counts),'','| Case | Result | Evidence |','|---|---|---|',...results.map(r=>'| '+r.id+' '+r.title+' | '+r.status+' | '+String(r.error||r.durationMs+' ms').replaceAll('|','/').replace(/\s+/g,' ').slice(0,500)+' |')].join('\n'));
 console.log('REPORT '+out+' '+JSON.stringify(counts));
}
try{
 assert.equal(cases.length,113);for(let i=0;i<8;i++)assert.equal(cases.filter(c=>c.id.startsWith('T0'+(i+1)+'.')).length,expectedCounts[i]);
 assert.equal(new Set(cases.map(c=>c.id)).size,113);
 // Never use the live API or its database. A unique directory is created for each run.
 for(const url of [base,apiBase]){let occupied=false;try{await fetch(url,{signal:AbortSignal.timeout(800)});occupied=true}catch{}assert.equal(occupied,false,'QA port already in use: '+url)}
 await startApi();fixtures.hash=await bcrypt.hash(pass,12);
 fixtures.admin=await userFixture('QA Admin','Admin');fixtures.org=await userFixture('QA Organizer','Organizer');fixtures.donor=await userFixture('QA Donor','Donor');fixtures.other=await userFixture('QA Other','Donor');
 fixtures.publicPost=await postFixture('QA Public Reading',fixtures.org);fixtures.removePost=await postFixture('QA Remove Story',fixtures.org);await postFixture('QA Private Story',fixtures.org,'Pending');
 fixtures.fund=await campaignFixture('QA Fund for Donations',fixtures.org);fixtures.closed=await campaignFixture('QA Closed Campaign',fixtures.org,'Closed');await campaignFixture('QA Water Campaign',fixtures.org,'Approved','Environment',50000);
 await startUi();const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';assert.ok(existsSync(chrome));
 browser=await chromium.launch({headless:process.env.QA_HEADED!=='1',executablePath:chrome});
 guest=await page();admin=await page();org=await page();donor=await page();other=await page();reg=await page();invalid=await page();mobile=await page(390);
 await login(admin,'qa-admin@qa.test');await login(org,'qa-organizer@qa.test');await login(donor,'qa-donor@qa.test');await login(other,'qa-other@qa.test');await login(mobile,'qa-admin@qa.test');
 for(const c of cases){
  active=c.id;lastPage=null;const start=Date.now();let status='PASS',error='';
  try{await c.fn()}catch(e){status=e.blocked?'BLOCKED':'FAIL';error=e.stack||String(e);if(lastPage)await lastPage.screenshot({path:join(out,c.id+'-failure.png'),fullPage:false}).catch(()=>{});console.error(c.id+' '+status+' '+String(e.message).slice(0,700))}
  results.push({id:c.id,title:c.title,status,durationMs:Date.now()-start,error});console.log(c.id+' '+status+' '+c.title);
  await writeFile(join(out,'progress.json'),JSON.stringify(results,null,2));
 }
}catch(e){console.error('SUITE SETUP/INFRASTRUCTURE ERROR',e);for(const c of cases)if(!results.some(r=>r.id===c.id))results.push({id:c.id,title:c.title,status:'NOT RUN',error:String(e.message)})}
finally{await writeReport();await browser?.close();await stopUi();await stopApi();if(results.some(r=>r.status!=='PASS'))process.exitCode=1}
