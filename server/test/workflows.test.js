import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import bcrypt from 'bcryptjs';
import { openDatabase, migrate, one } from '../src/db.js';
import { createApp } from '../src/app.js';

const secret='test-only-signing-secret-never-used-in-production';
const credentials={password:'Testpass123!',confirmPassword:'Testpass123!',terms:true};
const cover='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aCioAAAAASUVORK5CYII=';
const future=new Date(Date.now()+30*86400000).toISOString().slice(0,10);
const payload={title:'Books for the school',summary:'Buy new books',story:'Help the reading club buy books.',category:'Education',goal:1000000,endDate:future,image:cover,status:'Pending'};
async function listen(db,options={rateLimitEnabled:false}) {
 const server=createApp(db,secret,options).listen(0,'127.0.0.1');
 await new Promise(r=>server.once('listening',r));
 const base='http://127.0.0.1:'+server.address().port+'/api';
 const request=async(method,path,body,cookie,expected,extra={})=>{
   const response=await fetch(base+path,{method,headers:{'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{}),...extra},...(body===undefined?{}:{body:JSON.stringify(body)})});
   const json=await response.json();
   assert.equal(response.status,expected,method+' '+path+': '+JSON.stringify(json).slice(0,250));
   return {json,cookie:response.headers.get('set-cookie')?.split(';')[0],headers:response.headers,status:response.status};
 };
 return {request,close:()=>new Promise(r=>server.close(r))};
}

test('Account, moderation, campaign and wallet API acceptance',async t=>{
 const db=await openDatabase({memory:true});
 await migrate(db);
 const {request:q,close}=await listen(db);
 let admin,owner,donor,other,postId,campaignId,reportPostId;
 const register=(name,extra={})=>q('POST','/auth/register',{name,email:name.toLowerCase()+'@example.test',...credentials,...extra},null,201);
 const step=(name,fn)=>t.test(name,fn);
 try {
 await step('01 health includes database connection',async()=>{assert.equal((await q('GET','/health',undefined,null,200)).json.status,'ok')});
 await step('02 migrations re-run safely',async()=>{await migrate(db);assert.equal(Number((await one(db,'SELECT count(*) AS n FROM schema_migrations')).n),2)});
 await step('03 guest bootstrap has no account or private data',async()=>{const b=(await q('GET','/bootstrap',undefined,null,200)).json;assert.equal(b.account,null);assert.deepEqual(b.members,[]);assert.deepEqual(b.donations,[])});
 await step('04 invalid registration email rejected',()=>q('POST','/auth/register',{name:'A',email:'bad',...credentials},null,400));
 await step('05 blank name rejected',()=>q('POST','/auth/register',{name:' ',email:'a@example.test',...credentials},null,400));
 await step('06 weak password rejected',()=>q('POST','/auth/register',{name:'A',email:'a@example.test',...credentials,password:'weak'},null,400));
 await step('07 mismatching confirmation rejected',()=>q('POST','/auth/register',{name:'A',email:'a@example.test',...credentials,confirmPassword:'different123'},null,400));
 await step('08 terms required',()=>q('POST','/auth/register',{name:'A',email:'a@example.test',...credentials,terms:false},null,400));
 await step('09 valid registration and HttpOnly session; cannot spoof role',async()=>{owner=await register('Owner',{email:'OWNER@EXAMPLE.TEST',role:'Admin'});assert.equal(owner.json.account.role,'Donor');assert.equal(owner.json.account.email,'owner@example.test');assert.match(owner.headers.get('set-cookie'),/HttpOnly/i);assert.match(owner.headers.get('set-cookie'),/SameSite=Lax/i);assert.ok(!('password_hash' in owner.json.account))});
 await step('10 duplicate email case-insensitive',()=>q('POST','/auth/register',{name:'Other',email:'owner@example.test',...credentials},null,409));
 await step('11 password stored as bcrypt hash',async()=>{const u=await one(db,'SELECT password_hash FROM users WHERE id=$1',[owner.json.account.id]);assert.notEqual(u.password_hash,credentials.password);assert.ok(await bcrypt.compare(credentials.password,u.password_hash))});
 await step('12 wrong password rejected',()=>q('POST','/auth/login',{email:'owner@example.test',password:'wrongpass123'},null,401));
 await step('13 unknown account rejected',()=>q('POST','/auth/login',{email:'unknown@example.test',password:credentials.password},null,401));
 await step('14 login with real password',async()=>{owner=await q('POST','/auth/login',{email:'OWNER@example.test',password:credentials.password},owner.cookie,200)});
 await step('15 identity from session; forged cookie ignored',async()=>{assert.equal((await q('GET','/auth/me',undefined,owner.cookie,200)).json.account.id,owner.json.account.id);assert.equal((await q('GET','/auth/me',undefined,'impacthub_session=forged',200)).json.account,null)});
 await step('16 cross-origin mutation rejected',()=>q('POST','/auth/logout',{},owner.cookie,403,{Origin:'https://untrusted.example'}));
 await step('17 admin-only endpoint blocks non-admin',()=>q('GET','/users',undefined,owner.cookie,403));
 await step('18 guest cannot access admin',()=>q('GET','/users',undefined,null,401));
 await step('19 profile updates persist; role injection ignored',async()=>{const r=await q('PATCH','/auth/me',{name:'Owner updated',email:'owner@example.test',bio:'Reading club',role:'Admin'},owner.cookie,200);assert.equal(r.json.account.role,'Donor');assert.equal(r.json.account.bio,'Reading club')});
 await step('20 create isolated admin and other accounts',async()=>{admin=await register('Admin');donor=await register('Donor');other=await register('Other');await db.query("UPDATE users SET role='Admin' WHERE id=$1",[admin.json.account.id])});
 await step('21 admin assigns Organizer role; account role resolved from DB',async()=>{await q('PATCH','/users/'+owner.json.account.id+'/role',{role:'Organizer'},admin.cookie,200);assert.equal((await q('GET','/auth/me',undefined,owner.cookie,200)).json.account.role,'Organizer')});
 await step('22 invalid role and self-role change blocked',async()=>{await q('PATCH','/users/'+owner.json.account.id+'/role',{role:'Root'},admin.cookie,400);await q('PATCH','/users/'+admin.json.account.id+'/role',{role:'Donor'},admin.cookie,403)});
 await step('23 guest cannot submit post',()=>q('POST','/posts',{title:'Story',body:'Hello'},null,401));
 await step('24 blank and oversized post rejected',async()=>{await q('POST','/posts',{body:' '},owner.cookie,400);await q('POST','/posts',{body:'x'.repeat(5001)},owner.cookie,400)});
 await step('25 invalid image rejected',()=>q('POST','/posts',{body:'Hello',image:'data:image/svg+xml;base64,PHN2Zz4='},owner.cookie,400));
 await step('26 submit story pending; server ignores spoofed status and author',async()=>{const p=(await q('POST','/posts',{title:'First story',body:'Pending content',status:'Approved',ownerId:donor.json.account.id},owner.cookie,201)).json.post;postId=p.id;assert.equal(p.status,'Pending');assert.equal(p.ownerId,owner.json.account.id)});
 await step('27 pending story invisible to public and other users',async()=>{await q('GET','/posts/'+postId,undefined,null,404);await q('GET','/posts/'+postId,undefined,donor.cookie,404);assert.ok(!(await q('GET','/posts',undefined,null,200)).json.posts.some(p=>p.id===postId))});
 await step('28 pending story visible to owner and admin',async()=>{await q('GET','/posts/'+postId,undefined,owner.cookie,200);assert.ok((await q('GET','/posts',undefined,admin.cookie,200)).json.posts.some(p=>p.id===postId))});
 await step('29 ordinary user cannot approve; non-owner cannot edit',async()=>{await q('POST','/posts/'+postId+'/review',{decision:'Approved'},donor.cookie,403);await q('PATCH','/posts/'+postId,{body:'stolen'},donor.cookie,403)});
 await step('30 reject requires reason; invalid decision rejected',async()=>{await q('POST','/posts/'+postId+'/review',{decision:'Rejected'},admin.cookie,400);await q('POST','/posts/'+postId+'/review',{decision:'Hidden'},admin.cookie,400)});
 await step('31 admin rejects and owner sees reason',async()=>{const p=(await q('POST','/posts/'+postId+'/review',{decision:'Rejected',reason:'Add context'},admin.cookie,200)).json.post;assert.equal(p.status,'Rejected');assert.equal((await q('GET','/posts/'+postId,undefined,owner.cookie,200)).json.post.reviewReason,'Add context')});
 await step('32 rejected post remains private; owner can resubmit',async()=>{await q('GET','/posts/'+postId,undefined,null,404);assert.equal((await q('PATCH','/posts/'+postId,{body:'Updated context'},owner.cookie,200)).json.post.status,'Pending')});
 await step('33 approve post; public visibility and private review reason',async()=>{await q('POST','/posts/'+postId+'/review',{decision:'Approved',reason:'Reviewed'},admin.cookie,200);const p=(await q('GET','/posts/'+postId,undefined,null,200)).json.post;assert.equal(p.body,'Updated context');assert.equal(p.reviewReason,undefined)});
 await step('34 duplicate approval conflicts',()=>q('POST','/posts/'+postId+'/review',{decision:'Approved'},admin.cookie,409));
 await step('35 reaction idempotent and comment persists',async()=>{await q('POST','/posts/'+postId+'/reaction',{liked:true},donor.cookie,200);const p=(await q('POST','/posts/'+postId+'/reaction',{liked:true},donor.cookie,200)).json.post;assert.equal(p.reactions,1);assert.equal((await q('POST','/posts/'+postId+'/comments',{body:'Good story'},donor.cookie,201)).json.post.comments.length,1)});
 await step('36 editing published post returns to pending',async()=>{await q('PATCH','/posts/'+postId,{body:'Revised again'},owner.cookie,200);await q('GET','/posts/'+postId,undefined,null,404);await q('POST','/posts/'+postId+'/review',{decision:'Approved'},admin.cookie,200)});
 await step('37 report self rejected, report allowed and duplicate blocked',async()=>{await q('POST','/posts/'+postId+'/report',{reason:'Other'},owner.cookie,400);await q('POST','/posts/'+postId+'/report',{reason:'Other',details:'Please check'},donor.cookie,201);await q('POST','/posts/'+postId+'/report',{reason:'Other'},donor.cookie,409)});
 await step('38 report moderation role and dismiss',async()=>{await q('POST','/posts/'+postId+'/moderate',{action:'dismiss'},donor.cookie,403);await q('POST','/posts/'+postId+'/moderate',{action:'dismiss'},admin.cookie,200);await q('GET','/posts/'+postId,undefined,null,200)});
 await step('39 second report can hide post',async()=>{await q('POST','/posts/'+postId+'/report',{reason:'Harassment'},other.cookie,201);await q('POST','/posts/'+postId+'/moderate',{action:'hide'},admin.cookie,200);await q('GET','/posts/'+postId,undefined,null,404)});
 await step('40 owner delete removes post and unauthorized delete blocked',async()=>{await q('DELETE','/posts/'+postId,{},other.cookie,403);await q('DELETE','/posts/'+postId,{},owner.cookie,200);await q('GET','/posts/'+postId,undefined,owner.cookie,404)});
 await step('41 admin cannot approve own post',async()=>{reportPostId=(await q('POST','/posts',{body:'Admin authored'},admin.cookie,201)).json.post.id;await q('POST','/posts/'+reportPostId+'/review',{decision:'Approved'},admin.cookie,403)});
 await step('42 guest and Donor cannot create campaign',async()=>{await q('POST','/campaigns',payload,null,401);await q('POST','/campaigns',payload,donor.cookie,403)});
 await step('43 campaign required fields and validation',async()=>{for(const b of [{title:' '},{summary:''},{story:''},{goal:9999},{goal:10000.5},{goal:1000000000001},{category:'Other'},{endDate:'2020-01-01'},{image:null},{status:'Approved'}])await q('POST','/campaigns',{...payload,...b},owner.cookie,400)});
 await step('44 draft can omit summary, date, cover; remains private',async()=>{const c=(await q('POST','/campaigns',{...payload,summary:'',endDate:'',image:null,status:'Draft'},owner.cookie,201)).json.campaign;campaignId=c.id;assert.equal(c.status,'Draft');await q('GET','/campaigns/'+campaignId,undefined,null,404)});
 await step('45 non-owner edit and non-admin review forbidden',async()=>{await q('PATCH','/campaigns/'+campaignId,payload,donor.cookie,403);await q('POST','/campaigns/'+campaignId+'/review',{decision:'Approved'},owner.cookie,403)});
 await step('46 draft submitted for review; duplicate editing blocked',async()=>{const c=(await q('PATCH','/campaigns/'+campaignId,payload,owner.cookie,200)).json.campaign;assert.equal(c.status,'Pending');await q('PATCH','/campaigns/'+campaignId,payload,owner.cookie,409)});
 await step('47 pending campaign not public, cannot receive funds',async()=>{await q('GET','/campaigns/'+campaignId,undefined,null,404);await q('POST','/campaigns/'+campaignId+'/donations',{amount:10000,anonymous:false,requestId:randomUUID()},donor.cookie,409)});
 await step('48 campaign rejection needs reason',()=>q('POST','/campaigns/'+campaignId+'/review',{decision:'Rejected'},admin.cookie,400));
 await step('49 reject and resubmit campaign',async()=>{await q('POST','/campaigns/'+campaignId+'/review',{decision:'Rejected',reason:'Add detail'},admin.cookie,200);const c=(await q('GET','/campaigns/'+campaignId,undefined,owner.cookie,200)).json.campaign;assert.equal(c.reviewReason,'Add detail');await q('PATCH','/campaigns/'+campaignId,payload,owner.cookie,200)});
 await step('50 approve campaign then visible publicly',async()=>{await q('POST','/campaigns/'+campaignId+'/review',{decision:'Approved'},admin.cookie,200);assert.equal((await q('GET','/campaigns/'+campaignId,undefined,null,200)).json.campaign.status,'Approved')});
 await step('51 duplicate review and approved-content edits blocked',async()=>{await q('POST','/campaigns/'+campaignId+'/review',{decision:'Approved'},admin.cookie,409);await q('PATCH','/campaigns/'+campaignId,payload,owner.cookie,409)});
 await step('52 contribution validation and balance insufficient',async()=>{await q('POST','/campaigns/'+campaignId+'/donations',{amount:9999,anonymous:false,requestId:randomUUID()},donor.cookie,400);await q('POST','/campaigns/'+campaignId+'/donations',{amount:3000000,anonymous:false,requestId:randomUUID()},donor.cookie,400)});
 await step('53 wallet and campaign totals atomic; idempotent replay',async()=>{const b={amount:100000,anonymous:true,requestId:randomUUID(),message:'Good luck'};const first=await q('POST','/campaigns/'+campaignId+'/donations',b,donor.cookie,201);const replay=await q('POST','/campaigns/'+campaignId+'/donations',b,donor.cookie,200);assert.equal(first.json.balance,2400000);assert.equal(replay.json.donation.id,first.json.donation.id);assert.equal(replay.json.balance,2400000);await q('POST','/campaigns/'+campaignId+'/donations',{...b,amount:200000},donor.cookie,409);const c=(await q('GET','/campaigns/'+campaignId,undefined,null,200)).json.campaign;assert.equal(c.raised,100000);assert.equal(c.donors,1)});
 await step('54 private donation history and non-owner close forbidden',async()=>{assert.equal((await q('GET','/bootstrap',undefined,donor.cookie,200)).json.donations.length,1);assert.equal((await q('GET','/bootstrap',undefined,other.cookie,200)).json.donations.length,0);await q('POST','/campaigns/'+campaignId+'/close',{},donor.cookie,403)});
 await step('55 close campaign disables public contributions',async()=>{await q('POST','/campaigns/'+campaignId+'/close',{},owner.cookie,200);await q('GET','/campaigns/'+campaignId,undefined,null,404);await q('POST','/campaigns/'+campaignId+'/donations',{amount:10000,anonymous:false,requestId:randomUUID()},donor.cookie,409);await q('POST','/campaigns/'+campaignId+'/close',{},owner.cookie,409)});
 await step('56 audit trail records actual reviewer and entity IDs',async()=>{const events=(await db.query("SELECT * FROM audit_events WHERE action='review_approved' AND actor_id=$1",[admin.json.account.id])).rows;assert.ok(events.some(e=>e.entity_type==='post'&&e.entity_id===postId));assert.ok(events.some(e=>e.entity_type==='campaign'&&e.entity_id===campaignId))});
 await step('57 logout revokes token; session expiry enforced',async()=>{await q('POST','/auth/logout',{},owner.cookie,200);assert.equal((await q('GET','/auth/me',undefined,owner.cookie,200)).json.account,null);await db.query("UPDATE sessions SET expires_at=now()-interval '1 day' WHERE user_id=$1",[donor.json.account.id]);assert.equal((await q('GET','/auth/me',undefined,donor.cookie,200)).json.account,null)});
 } finally {await close();await db.close()}
});

test('Persistence through database close and reopen',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'impacthub-db-'));
 const prior=process.env.IMPACTHUB_DATA_DIR;
 const priorUrl=process.env.DATABASE_URL;
 process.env.IMPACTHUB_DATA_DIR=directory;
 delete process.env.DATABASE_URL;
 let db,server;
 try {
  db=await openDatabase();await migrate(db);server=await listen(db);
  const user=await server.request('POST','/auth/register',{name:'Persistent',email:'persistent@example.test',...credentials},null,201);
  const p=(await server.request('POST','/posts',{body:'Survives restart'},user.cookie,201)).json.post;
  await server.close();server=null;await db.close();db=null;
  db=await openDatabase();await migrate(db);server=await listen(db);
  assert.equal((await server.request('GET','/auth/me',undefined,user.cookie,200)).json.account.email,'persistent@example.test');
  assert.equal((await server.request('GET','/posts/'+p.id,undefined,user.cookie,200)).json.post.status,'Pending');
  assert.equal((await server.request('GET','/posts/'+p.id,undefined,null,404)).status,404);
 } finally {
  await server?.close();await db?.close();
  if(prior===undefined)delete process.env.IMPACTHUB_DATA_DIR;else process.env.IMPACTHUB_DATA_DIR=prior;
  if(priorUrl===undefined)delete process.env.DATABASE_URL;else process.env.DATABASE_URL=priorUrl;
  await rm(directory,{recursive:true,force:true,maxRetries:3,retryDelay:200});
 }
});
