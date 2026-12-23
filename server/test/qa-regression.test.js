import {readdir} from 'node:fs/promises';
import {openDatabase,migrate} from '../src/db.js';
import {createModules} from '../src/container.js';
import {createApp} from '../src/app.js';
import {createImageStorage} from '../src/adapters/ImageStorage.js';
import {VnpayAdapter} from '../src/modules/donation/vnpay.adapter.js';
import {sandboxConfig} from '../src/modules/donation/sandbox.config.js';
import {randomUUID} from 'node:crypto';
import {test} from 'node:test';
import assert from 'node:assert/strict';
test('QA regression and boundary conditions',async t=>{
const db=await openDatabase({memory:true}); let server;const uploaded=[];const storage=await createImageStorage({cloudinaryUrl:'',publicApiUrl:'http://127.0.0.1:3002'});
const check=(name,fn)=>t.test(name,fn);
try{
 await migrate(db); await migrate(db);
 const modules=await createModules({pool:db,sandboxGateway:new VnpayAdapter(sandboxConfig({PAY_SANDBOX_HOSTED:'true',CLIENT_ORIGIN:'https://qa.example.test',PAY_SANDBOX_VNPAY_HASH_SECRET:'ab'.repeat(32)})),imageStorage:{upload:async file=>{const item=await storage.upload(file);uploaded.push(item.publicId);return item},delete:id=>storage.delete(id)}});
 server=createApp(modules).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 const base='http://127.0.0.1:'+server.address().port+'/api';
 async function call(method,path,user,body,extra={}) {
  const response=await fetch(base+path,{method,headers:{...(user?.cookie?{Cookie:user.cookie}:{}),...(body!==undefined&&!(body instanceof FormData)?{'Content-Type':'application/json'}:{}),...extra},...(body!==undefined?{body:body instanceof FormData?body:JSON.stringify(body)}:{})});
  const raw=await response.text();let data;try{data=JSON.parse(raw)}catch{data=raw}
  return {status:response.status,data,cookie:response.headers.get('set-cookie')?.split(';')[0],headers:response.headers};
 }
 const expect=async(m,p,u,b,status,extra)=>{const x=await call(m,p,u,b,extra);assert.equal(x.status,status,m+' '+p+' '+JSON.stringify(x.data));return x};
 const register=async(name,role)=>{const email=name+'@qa.local';const x=await expect('POST','/auth/register',null,{name,email,password:'QaTest2026',confirmPassword:'QaTest2026',terms:true},201);const u={id:x.data.account.id,email,cookie:x.cookie};if(role)await db.query('INSERT INTO user_role(user_id,role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',[u.id,role]);return u};
 const admin=await register('Admin',4),org=await register('Organizer',2),donor=await register('Donor'),other=await register('Other');
 const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/mZkAAAAASUVORK5CYII=';
 const data={title:'QA campaign',summary:'Summary',story:'QA story',goal:1000000,endDate:'2027-12-31',category:'Environment',image:png,status:'Pending'};
 const c=(await expect('POST','/web/campaigns',org,data,201)).data.id;
 await expect('POST','/web/campaigns/'+c+'/review',admin,{decision:'Approved'},200);
 let post=(await expect('POST','/web/posts',org,{title:'QA post',body:'Original body',image:png},201)).data.id;
 const boot=async u=>(await expect('GET','/web/bootstrap',u,undefined,200)).data;
 await check('Migrations applied idempotently',async()=>{
  const expected=(await readdir(new URL('../../database/migrations/',import.meta.url))).filter(name=>/^\d+.*\.sql$/.test(name)).sort();
  const applied=(await db.query('SELECT name FROM schema_migrations ORDER BY name')).rows.map(row=>row.name);
  assert.deepEqual(applied,expected);
 });
 await check('Registration malformed email',()=>expect('POST','/auth/register',null,{name:'X',email:'nope',password:'QaTest2026',confirmPassword:'QaTest2026',terms:true},400));
 await check('Registration weak password',()=>expect('POST','/auth/register',null,{name:'X',email:'x@qa.local',password:'123',confirmPassword:'123',terms:true},400));
 await check('Registration password mismatch',()=>expect('POST','/auth/register',null,{name:'X',email:'x@qa.local',password:'QaTest2026',confirmPassword:'BadPass2026',terms:true},400));
 await check('Registration terms required',()=>expect('POST','/auth/register',null,{name:'X',email:'x@qa.local',password:'QaTest2026',confirmPassword:'QaTest2026',terms:false},400));
 await check('Case-insensitive duplicate email',()=>expect('POST','/auth/register',null,{name:'X',email:donor.email.toUpperCase(),password:'QaTest2026',confirmPassword:'QaTest2026',terms:true},409));
 await check('Cookie is HttpOnly and SameSite=Lax',async()=>{const x=await expect('POST','/auth/login',null,{email:donor.email,password:'QaTest2026'},200);assert.match(x.headers.get('set-cookie'),/HttpOnly/i);assert.match(x.headers.get('set-cookie'),/SameSite=Lax/i)});
 await check('Guest profile edit denied',()=>expect('PATCH','/auth/me',null,{name:'X',email:'x@qa.local',bio:''},401));
 await check('Donor role escalation denied',()=>expect('PATCH','/users/'+donor.id+'/role',donor,{role:'Admin'},403));
 await check('Admin self role change denied',()=>expect('PATCH','/users/'+admin.id+'/role',admin,{role:'Donor'},403));
 await check('Cross-origin mutation denied',()=>expect('POST','/web/posts',donor,{body:'Test'},403,{Origin:'https://qa.invalid'}));
 await check('Tampered cookie denied',()=>expect('PATCH','/auth/me',{cookie:donor.cookie+'x'},{name:'Bad',email:donor.email,bio:''},401));
 await check('Duplicate profile email denied',()=>expect('PATCH','/auth/me',donor,{name:'Donor',email:other.email,bio:''},409));
 await check('Title-only campaign draft accepted',()=>expect('POST','/web/campaigns',org,{title:'Title only',status:'Draft',category:'Education',summary:'',story:'',goal:null,endDate:''},201));
 await check('Campaign draft with goal 0 denied',()=>expect('POST','/web/campaigns',org,{title:'Zero goal',status:'Draft',goal:0},400));
 await check('Campaign WebP cover denied',()=>expect('POST','/web/campaigns',org,{...data,image:'data:image/webp;base64,'+Buffer.from('RIFF0000WEBPVP8 ').toString('base64')},400));
 const jpg=size=>{const b=Buffer.alloc(size);b.set([255,216,255]);return'data:image/jpeg;base64,'+b.toString('base64');};
 await check('Campaign cover of exactly 2 MiB accepted',()=>expect('POST','/web/campaigns',org,{...data,status:'Draft',image:jpg(2*1024*1024)},201));
 await check('Campaign cover above 2 MiB denied',()=>expect('POST','/web/campaigns',org,{...data,status:'Draft',image:jpg(2*1024*1024+1)},400));
 await check('Every invalid field of a submission is reported at once with the PA3 messages (TC-F03-03, 07, 17)',async()=>{
  const x=await expect('POST','/web/campaigns',org,{title:' ',summary:'',story:'  ',goal:0,endDate:'',status:'Pending'},400);
  assert.deepEqual(x.data.fields,{title:'Enter a title of up to 150 characters.',summary:'Write a summary of up to 200 characters.',story:'Tell donors what the campaign is for.',goalAmount:'Enter a goal greater than 0 VND.',deadline:'Choose an end date after today.',cover:'Choose a PNG or JPG cover image.'});
  assert.equal(x.data.message,'Some campaign information is missing or invalid. Correct the fields below.');
 });
 await check('An invalid draft reports only its invalid fields (TC-F03-04)',async()=>{
  const x=await expect('POST','/web/campaigns',org,{title:'x'.repeat(151),summary:'x'.repeat(201),goal:1.5,status:'Draft'},400);
  assert.deepEqual(Object.keys(x.data.fields).sort(),['goalAmount','summary','title']);
 });
 await check('A draft may keep an end date that has passed; it cannot be submitted (PA4 Table 3.1.3)',async()=>{
  const past={...data,endDate:'2020-01-01'},c=await expect('POST','/web/campaigns',org,{...past,status:'Draft'},201);
  const x=await expect('PATCH','/web/campaigns/'+c.data.id,org,{...past,expectedStatus:'DRAFT'},400);
  assert.deepEqual(x.data.fields,{deadline:'Choose an end date after today.'});
 });
 await check('Goal above the form limit denied at the field',async()=>{const x=await expect('POST','/web/campaigns',org,{...data,goal:1000000000001},400);assert.ok(x.data.fields.goalAmount)});
 await check('Campaign text with a NUL character returns 400 not 500',()=>expect('POST','/web/campaigns',org,{...data,story:'a\u0000b'},400));
 await check('Missing cover is named in the error',async()=>{const x=await expect('POST','/web/campaigns',org,{...data,image:undefined},400);assert.equal(x.data.fields.cover,'Choose a PNG or JPG cover image.')});
 await check('Rejected campaign needs an edit before resubmission',async()=>{
  const id=(await expect('POST','/web/campaigns',org,data,201)).data.id;
  await expect('POST','/web/campaigns/'+id+'/review',admin,{decision:'Rejected',reason:'Add a budget.'},200);
  const own=async()=>(await boot(org)).campaigns.find(x=>x.id===id),same={...data,image:(await own()).image,expectedStatus:'REJECTED'};
  await expect('PATCH','/web/campaigns/'+id,org,same,409);
  await expect('PATCH','/web/campaigns/'+id,org,{...same,status:'Draft'},200);
  assert.equal((await own()).status,'Rejected');assert.equal((await own()).reviewReason,'Add a budget.');
  await expect('PATCH','/web/campaigns/'+id,org,{...same,story:'Story with a budget'},200);
  assert.equal((await own()).status,'Pending');
 });
 await check('Missing optional draft category accepted',()=>expect('POST','/web/campaigns',org,{title:'Minimal',status:'Draft'},201));
 await check('Invalid campaign image type returns 400 not 500',()=>expect('POST','/web/campaigns',org,{...data,image:123},400));
 await check('Campaign invalid date denied',()=>expect('POST','/web/campaigns',org,{...data,endDate:'2027-02-30'},400));
 await check('Campaign past deadline denied',()=>expect('POST','/web/campaigns',org,{...data,endDate:'2020-01-01'},400));
 await check('Campaign unauthorized edit denied',()=>expect('PATCH','/web/campaigns/'+c,donor,{...data,expectedStatus:'ACTIVE'},403));
 await check('Campaign stale state conflict',()=>expect('PATCH','/web/campaigns/'+c,org,{...data,expectedStatus:'DRAFT'},409));
 await check('Campaign wrong-state reapproval rejected',()=>expect('POST','/web/campaigns/'+c+'/review',admin,{decision:'Approved'},409));
 await check('Actual stored image served by API',async()=>{const item=(await boot()).campaigns.find(x=>x.id===c);const url=new URL(item.image);const r=await fetch(base.replace('/api','')+url.pathname);assert.equal(r.status,200);assert.match(r.headers.get('content-type'),/image\/png/);assert.ok((await r.arrayBuffer()).byteLength>0)});
 await check('Forum empty content denied',()=>expect('POST','/web/posts',org,{body:' '},400));
 await check('Forum overlong content denied',()=>expect('POST','/web/posts',org,{body:'x'.repeat(5001)},400));
 await check('Native forum GET list',async()=>{const x=await expect('GET','/posts',null,undefined,200);assert.ok(x.data.items.some(p=>p.id===post))});
 await check('Native forum search requires authentication',()=>expect('GET','/posts?q=QA',null,undefined,401));
 await check('Native forum search authenticated',async()=>{const x=await expect('GET','/posts?q=QA',donor,undefined,200);assert.ok(x.data.items.some(p=>p.id===post))});
 await check('Native forum pagination invalid',()=>expect('GET','/posts?page=0',donor,undefined,400));
 await check('Native forum post detail',()=>expect('GET','/posts/'+post,null,undefined,200));
 await check('Native forum multipart image upload',async()=>{const f=new FormData();f.append('title','Native upload');f.append('content','Native content');f.append('image',new Blob([Buffer.from(png.split(',')[1],'base64')],{type:'image/png'}),'test.png');const x=await expect('POST','/posts',org,f,201);assert.equal(x.data.status,'PUBLISHED')});
 await check('Forum rejects own report',()=>expect('POST','/web/posts/'+post+'/report',org,{reason:'Other'},403));
 await check('Forum rejects invalid reaction',()=>expect('PUT','/web/posts/'+post+'/reaction',donor,{type:'ANGRY'},400));
 await check('Forum rejects overlong comment',()=>expect('POST','/web/posts/'+post+'/comments',donor,{body:'x'.repeat(1001)},400));
 await check('Forum native comment and reaction',async()=>{await expect('POST','/posts/'+post+'/comments',donor,{content:'Native comment'},201);await expect('PUT','/posts/'+post+'/reaction',donor,{type:'LIKE'},200);await expect('PUT','/posts/'+post+'/reaction',donor,{type:null},200)});
 await check('Forum native report and admin detail',async()=>{await expect('POST','/posts/'+post+'/reports',donor,{reason:'QA native report'},201);const list=await expect('GET','/admin/reports',admin,undefined,200);assert.ok(list.data.some(p=>p.id===post));await expect('GET','/admin/reports/'+post,admin,undefined,200)});
 await check('Forum report remains actionable after author edits',async()=>{await expect('PATCH','/web/posts/'+post,org,{body:'Edited after report'},200);assert.equal((await boot(admin)).posts.find(x=>x.id===post).openReport,true);await expect('GET','/admin/reports/'+post,admin,undefined,200);await expect('POST','/web/posts/'+post+'/moderate',admin,{action:'dismiss'},200);assert.equal((await boot(admin)).posts.find(x=>x.id===post).openReport,false);assert.equal((await boot(admin)).posts.find(x=>x.id===post).status,'Approved')});
 await check('Forum edited post stays public',async()=>{assert.equal((await boot()).posts.some(p=>p.id===post),true);assert.equal((await expect('GET','/posts/'+post,other,undefined,200)).data.content,'Edited after report')});
 await check('Forum has no approval step',()=>expect('POST','/web/posts/'+post+'/review',admin,{decision:'Approved'},404));
 await check('Forum author deletion and public absence',async()=>{await expect('POST','/posts/'+post+'/reports',other,{reason:'Reported before deletion'},201);await expect('DELETE','/web/posts/'+post,org,undefined,200);assert.equal((await boot()).posts.some(p=>p.id===post),false)});
 await check('Open reports of a deleted post stay in the queue until an administrator opens it (TC-F04-18)',async()=>{
  const queued=async()=>(await boot(admin)).posts.find(p=>p.id===post);
  assert.equal((await queued()).openReport,true);assert.equal((await queued()).status,'Deleted');
  assert.equal((await boot(org)).posts.some(p=>p.id===post),false);assert.equal((await boot(donor)).posts.some(p=>p.id===post),false);
  await expect('GET','/admin/reports/'+post,admin,undefined,404);
  assert.equal(await queued(),undefined);assert.deepEqual((await expect('GET','/admin/reports',admin,undefined,200)).data.filter(p=>p.id===post),[]);
 });
 await check('Donation guest denied',()=>expect('POST','/campaigns/'+c+'/sandbox-payments',null,{donationId:randomUUID(),amount:'10000'},401));
 await check('Donation invalid amount denied',()=>expect('POST','/campaigns/'+c+'/sandbox-payments',donor,{donationId:randomUUID(),amount:'9999'},400));
 await check('Donation supports amount above former starting credit',()=>expect('POST','/campaigns/'+c+'/sandbox-payments',donor,{donationId:randomUUID(),amount:'2500001'},201));
 await check('Donation record cannot be read by another user',async()=>{const d=(await expect('POST','/campaigns/'+c+'/sandbox-payments',donor,{donationId:randomUUID(),amount:'10000'},201)).data;await expect('POST','/donations/sandbox/'+d.id+'/simulate',donor,{outcome:'success'},200);await expect('GET','/donations/'+d.id,other,undefined,404)});
 await check('A goal of 0 gets the PA3 message, a goal below the amount raised its own message, both at the field (TC-F03-21)',async()=>{
  const goal=async value=>(await expect('PATCH','/web/campaigns/'+c,org,{...data,goal:value,expectedStatus:'ACTIVE'},400)).data.fields;
  assert.deepEqual(await goal(0),{goalAmount:'Enter a goal greater than 0 VND.'});
  assert.deepEqual(await goal(9999),{goalAmount:'Goal cannot be lower than the amount already raised.'});
 });
 await check('Campaign close blocks further donations',async()=>{await expect('POST','/web/campaigns/'+c+'/close',org,{expectedStatus:'ACTIVE'},200);await expect('POST','/campaigns/'+c+'/sandbox-payments',donor,{donationId:randomUUID(),amount:'10000'},409)});
 await check('Cookie logout invalidates session',async()=>{await expect('POST','/auth/logout',donor,{},200);assert.equal((await boot(donor)).account,null)});
 await check('Bearer-only logout revokes matching cookie and bearer',async()=>{
   const x=await expect('POST','/auth/login',null,{email:other.email,password:'QaTest2026'},200);
   const headers={Authorization:'Bearer '+x.data.token};
   await expect('GET','/donations',null,undefined,200,headers);
   await expect('POST','/auth/logout',null,{},200,headers);
   await expect('GET','/donations',null,undefined,401,headers);
   assert.equal((await boot({cookie:x.cookie})).account,null);
 });
 await check('Bearer issued during login invalid after logout',async()=>{const x=await expect('POST','/auth/login',null,{email:other.email,password:'QaTest2026'},200);await expect('POST','/auth/logout',{cookie:x.cookie},{},200);await expect('GET','/donations',null,undefined,401,{Authorization:'Bearer '+x.data.token})});
}finally{
if(server)await new Promise(r=>server.close(r));for(const id of uploaded)await storage.delete(id);await db.close();
}
});
