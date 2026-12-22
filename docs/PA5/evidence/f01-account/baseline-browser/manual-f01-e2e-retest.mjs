import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { mkdir, writeFile, appendFile } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..','..');
const web=resolve(root,'demo-ui');
const out=resolve(process.argv[2]||resolve(root,'docs/PA5/evidence/f01-manual'));
const WEB='http://127.0.0.1:34201', API='http://127.0.0.1:34202';
const secret='isolated-pa4-browser-manual-fixture-secret-2026';
Object.assign(process.env,{NODE_ENV:'test',PORT:'34202',CLIENT_ORIGIN:WEB,PUBLIC_API_URL:API,JWT_SECRET:secret,CLOUDINARY_URL:'',GOOGLE_CLIENT_ID:'',GOOGLE_CLIENT_SECRET:''});
delete process.env.DATABASE_URL;
const {openDatabase,migrate}=await import('../../server/src/db.js');
const {createModules}=await import('../../server/src/container.js');
const {createApp}=await import('../../server/src/app.js');
const {default:bcrypt}=await import('../../server/node_modules/bcryptjs/index.js');
const {default:jwt}=await import('../../server/node_modules/jsonwebtoken/index.js');
await mkdir(resolve(out,'screenshots'),{recursive:true});
const results=[];const observed=[];const pass='ManualPa4Test2026';
let db,donor,other,admin,activeApp,fault=null,server,browser,next;
let headingMode='headed Edge', currentCase='';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function startApi(){
 server=createServer((req,res)=>{
  if(!activeApp){res.statusCode=503;res.end('test fixture initializing');return}
  activeApp(req,res);
 }).listen(34202,'127.0.0.1');server.keepAliveTimeout=65000;server.headersTimeout=66000;
 await new Promise((r,j)=>{server.once('listening',r);server.once('error',j)});
}
const row=async(sql,args)=>(await db.query(sql,args)).rows[0];
const account=async(email)=>row('SELECT id,full_name,email,bio,password_hash FROM user_account WHERE lower(email)=lower($1)',[email]);
const roles=async(id)=>(await db.query('SELECT r.name FROM user_role u JOIN role r ON r.id=u.role_id WHERE user_id=$1 ORDER BY r.name',[id])).rows.map(x=>x.name);
const wallet=async(id)=>row('SELECT balance FROM wallet WHERE user_id=$1',[id]);
const walletCount=async()=>Number((await row('SELECT count(*) n FROM wallet')).n);
const userCount=async()=>Number((await row('SELECT count(*) n FROM user_account')).n);
let seedHash=await bcrypt.hash(pass,12);
async function seed(label,rs=['DONOR','ORGANIZER']){
 const email=label.toLowerCase().replace(/[^a-z0-9]/g,'')+'-'+randomUUID().slice(0,8)+'@impacthub.test';
 const u=await row('INSERT INTO user_account(full_name,email,password_hash) VALUES ($1,$2,$3) RETURNING id,full_name,email',[label,email,seedHash]);
 for(const r of rs)await db.query('INSERT INTO user_role(user_id,role_id) SELECT $1,id FROM role WHERE name=$2',[u.id,r]);return u;
}
async function resetCase(){
 fault=null;activeApp=null;
 if(db){await delay(150);await db.close();}
 db=await openDatabase({memory:true});await migrate(db);
 const local=db;
 const guard={kind:local.kind,query:async(sql,args)=>{if(fault&&sql.startsWith(fault))throw Error('Injected test write failure');return local.query(sql,args)},transaction:fn=>local.transaction(tx=>fn({...tx,query:async(sql,args)=>{if(fault&&sql.startsWith(fault))throw Error('Injected test transaction failure');return tx.query(sql,args)}}))};
 donor=await seed('Donor One',['DONOR']);other=await seed('Donor Two',['DONOR','ORGANIZER']);admin=await seed('Administrator',['ADMIN','DONOR']);
 const modules=await createModules({pool:guard,imageStorage:{upload:async()=>({url:'/photos/education.webp',publicId:'e2e-fixture'}),delete:async()=>{}}});
 activeApp=createApp(modules);
}
const snap=async(id)=>row('SELECT full_name,email,bio FROM user_account WHERE id=$1',[id]);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
class CaseFail extends Error{}
function check(ok,actual){observed.push(actual);if(!ok)throw new CaseFail(actual);}
const pathname=p=>new URL(p.url()).pathname;
const notice=async p=>((await p.getByRole('status').allTextContents()).join(' ').trim()).slice(0,240);
async function goto(p,path,locator){await p.goto(WEB+path,{waitUntil:'domcontentloaded'});if(locator)await locator().waitFor({state:'visible',timeout:12000});}
async function api(p,method,path,data,headers={}){const r=await p.request.fetch(WEB+path,{method,...(data===undefined?{}:{data}),headers});let b;try{b=await r.json()}catch{b={message:(await r.text()).slice(0,140)}};return {status:r.status(),body:b,headers:r.headers()};}
async function direct(method,path,body,headers={}){const r=await fetch(API+path,{method,headers:{...headers,...(body===undefined?{}:{'content-type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});return {status:r.status,body:await r.json()};}
async function clickObserve(p,button,path,method='POST'){
 const invalid=await p.locator('input:invalid,textarea:invalid').evaluateAll(xs=>xs.map(x=>x.validationMessage).filter(Boolean)).catch(()=>[]);
 let response=null;
 const handler=r=>{if(new URL(r.url()).pathname===path&&r.request().method()===method)response=r};
 p.on('response',handler);
 await button.click();
 try{
  if(invalid.length){await delay(300);return {status:'native-validation',message:invalid.join('; ')};}
  let msg='';
  for(let i=0;i<44;i++){
   if(response){let body={};try{body=await response.json()}catch{};await delay(250);return {status:response.status(),message:body.message||await notice(p),body};}
   msg=await p.locator('.rb-toast').allTextContents().then(x=>x.join(' ').trim()).catch(()=>'');
   if(msg){await delay(100);if(!response)return {status:'client/no-request',message:msg};}
   await delay(120);
  }
  return {status:'client/no-request',message:msg||'(no validation feedback)'};
 }finally{p.off('response',handler)}
}
const registerFields=async(p,values)=>{
 await goto(p,'/register',()=>p.getByRole('heading',{name:'Create your account'}));
 const b={name:'Manual New',email:randomUUID()+'@impacthub.test',password:pass,confirmPassword:pass,terms:true,...values};
 await p.getByLabel('Your name',{exact:true}).fill(b.name);
 await p.getByLabel('Email address',{exact:true}).fill(b.email);
 await p.getByLabel(/^Password/).fill(b.password);
 await p.getByLabel('Confirm password',{exact:true}).fill(b.confirmPassword);
 await p.getByRole('checkbox').setChecked(b.terms);
 return b;
};
async function registerUi(p,vals={},expectOk=false,after){
 const before=await walletCount(),users=await userCount();const b=await registerFields(p,vals);
 const response=await clickObserve(p,p.getByRole('button',{name:'Create account',exact:true}),'/api/auth/register');
 const u=await account(b.email),afterCount=await walletCount(),afterUsers=await userCount();
 const detail='Register result='+response.status+'; message='+response.message+'; accounts delta='+(afterUsers-users)+'; wallets delta='+(afterCount-before)+'; URL='+pathname(p);
 if(expectOk){check(response.status===201&&u&&afterUsers===users+1&&afterCount===before+1,detail);if(after)await after(b,u,response);}
 else{check((typeof response.status==='number'?response.status>=400:response.message!=='(no validation feedback)')&&afterUsers===users&&afterCount===before,detail);}
 return {b,u,response};
}
async function doLogin(p,u,pwd=pass,stay=false){
 if(!stay)await goto(p,'/login',()=>p.getByRole('heading',{name:'Welcome back.'}));
 await p.getByLabel('Email address',{exact:true}).fill(u.email);
 await p.getByLabel('Password',{exact:true}).fill(pwd);
 return clickObserve(p,p.getByRole('button',{name:'Log in',exact:true}),'/api/auth/login');
}
async function login(p,u){const r=await doLogin(p,u);if(r.status!==200)throw Error('Fixture login failed '+r.status+' '+r.message);await p.getByRole('button',{name:'Account menu'}).waitFor({state:'visible',timeout:10000});return r;}
async function loginBad(p,fields){
 const r=await doLogin(p,{email:fields.email},fields.password);
 const m=await api(p,'GET','/api/auth/me');
 check((typeof r.status==='number'?[400,401].includes(r.status):r.message!=='(no validation feedback)')&&m.body.account===null,'Login rejected: '+r.status+'; '+r.message+'; session='+Boolean(m.body.account));
}
async function edit(p,u){await login(p,u);await goto(p,'/profile/edit',()=>p.getByRole('heading',{name:'Edit profile'}));}
async function editFields(p,changes){if('name'in changes)await p.getByLabel('Full name',{exact:true}).fill(changes.name);if('email'in changes)await p.getByLabel('Email',{exact:true}).fill(changes.email);if('bio'in changes)await p.getByRole('textbox',{name:'Short bio',exact:true}).fill(changes.bio);}
async function saveProfile(p,changes){await editFields(p,changes);return clickObserve(p,p.getByRole('button',{name:'Save changes',exact:true}),'/api/auth/me','PATCH');}
async function profileReject(p,changes){await edit(p,donor);const before=await snap(donor.id);const r=await saveProfile(p,changes);const a=await snap(donor.id);check((typeof r.status==='number'?r.status>=400:r.message!=='(no validation feedback)')&&same(before,a),'Profile result='+r.status+'; '+r.message+'; unchanged='+same(before,a)+'; URL='+pathname(p));}
async function detail(p,u,who=admin){await login(p,who);await goto(p,'/admin/users',()=>p.getByLabel('Search by name or email'));await p.getByLabel('Search by name or email').fill(u.email);await p.getByRole('row').filter({hasText:u.email}).getByRole('link',{name:'Manage',exact:true}).click();await p.getByRole('heading',{name:'Account detail'}).waitFor({timeout:10000});}
async function setRole(p,name,wanted){const b=p.getByRole('button',{name,exact:true});const current=(await b.getAttribute('aria-pressed'))==='true';if(current!==wanted)await b.click();}
async function confirmRole(p,target){await p.getByRole('button',{name:'Save changes',exact:true}).click();await p.getByRole('heading',{name:'Confirm role change'}).waitFor();return clickObserve(p,p.getByRole('button',{name:'Confirm',exact:true}),'/api/users/'+target.id+'/role','PATCH');}
async function openGate(p,path,text){await goto(p,path,()=>p.getByText(text,{exact:true}));}

await mkdir(resolve(out,'traces'),{recursive:true});
async function shot(p,label){
 const safe=String(label).replace(/[^a-zA-Z0-9-]/g,'_');
 const name='screenshots/'+currentCase+'-'+safe+'.png';
 await p.screenshot({path:resolve(out,name),fullPage:true,timeout:8000});return name;
}
async function run(id,method,step,expected,fn){
 if(process.env.PA4_ONLY&&!process.env.PA4_ONLY.split(',').includes(id))return;
 currentCase='TC-F01-'+id;
 await resetCase();
 const ctx=await browser.newContext({viewport:{width:1440,height:900},baseURL:WEB});
 await ctx.tracing.start({screenshots:true,snapshots:true,sources:false});
 const p=await ctx.newPage();p.setDefaultTimeout(10000);observed.length=0;let status='Pass',error='';
 const start=Date.now();console.log('START',currentCase,step);
 try{await fn(p,ctx);if(!observed.length)throw Error('No assertion recorded');}
 catch(e){status=e instanceof CaseFail?'Fail':'Blocked';error=String(e.message||e).slice(0,500);if(!observed.includes(error))observed.push(error);}
 let evidence=[];try{evidence.push(await shot(p,'final'))}catch(e){evidence.push('Screenshot unavailable: '+String(e.message).slice(0,140))}
 const trace='traces/'+currentCase+'.zip';await ctx.tracing.stop({path:resolve(out,trace)}).catch(e=>console.error('TRACE',e.message));
 const rec={id:currentCase,method,step,expected,actual:observed.join(' | '),status,evidence:evidence.join('; '),trace,url:p.url(),durationMs:Date.now()-start};
 results.push(rec);await appendFile(resolve(out,'results.jsonl'),JSON.stringify(rec)+'\n');console.log(currentCase,status,rec.actual.slice(0,400));fault=null;await ctx.close();
}
const R=(id,step,expected,fn,method='Browser UI + verification')=>run(id,method,step,expected,fn);
async function main(){
 await startApi();
 // A fresh fixture backs every parent test. No app edits and no shared DB.
 await resetCase();
 const nextLog=createWriteStream(resolve(out,'next.log'),{flags:'w'});
 next=spawn(process.execPath,['node_modules/next/dist/bin/next','dev','--hostname','127.0.0.1','--port','34201'],{cwd:web,env:{...process.env,IMPACTHUB_API_URL:API,IMPACTHUB_NEXT_DIST_DIR:'.next-manual-f01'},windowsHide:true,stdio:['ignore','pipe','pipe']});next.stdout.pipe(nextLog);next.stderr.pipe(nextLog);
 for(let i=0;i<90;i++){try{const r=await fetch(WEB+'/login');if(r.ok)break;}catch{}if(i===89)throw Error('Next did not become ready');await delay(1000)}
 try{browser=await chromium.launch({channel:'msedge',headless:false,slowMo:35});}
 catch(e){headingMode='headless Edge (headed unavailable: '+String(e.message).slice(0,140)+')';console.log('HEADED FALLBACK',headingMode);browser=await chromium.launch({channel:'msedge',headless:true,slowMo:35});}
 console.log('BROWSER',headingMode);
 async function regSub(p,ctx,label,values,valid,field=null){
  await ctx.clearCookies();const n=await userCount(),w=await walletCount();const b=await registerFields(p,values);
  await shot(p,label+'-before');
  const res=await clickObserve(p,p.getByRole('button',{name:'Create account',exact:true}),'/api/auth/register');
  let fe=true,detail='';
  if(field){const fact=await p.getByLabel(field,{exact:typeof field==='string'}).evaluate(e=>({native:!e.validity.valid&&!!e.validationMessage,aria:e.getAttribute('aria-invalid'),desc:e.getAttribute('aria-errormessage'),error:!!e.closest('label')?.querySelector('[role="alert"],[data-error],.error,.rb-error')}));
  fe=fact.native||fact.aria==='true'||!!fact.desc||fact.error;detail=fe?'field error':'general notice only';}
  const dn=(await userCount())-n,dw=(await walletCount())-w;
  const accepted=res.status===201&&dn===1&&dw===1, refused=(typeof res.status==='number'?res.status>=400:res.message!=='(no validation feedback)')&&dn===0&&dw===0;
  observed.push(label+': '+res.status+(detail?'; '+detail:'')+'; accounts/wallets delta='+dn+'/'+dw);
  await shot(p,label+'-after');return valid?accepted:refused&&fe;
 }
 async function regGroup(id,step,exp,inputs){await R(id,step,exp,async(p,ctx)=>{let ok=true;for(const [label,values,valid,field] of inputs){let a=await regSub(p,ctx,label,values,valid,field);ok=ok&&a;}check(ok,ok?'All input partitions matched.':'One or more expected field/partition outcomes did not match.')});}
 await R('01','Register with PA4 data then verify redirect, roles and wallet.','Account created; Login shown; Donor + Organizer; wallet 2,500,000.',async(p,ctx)=>{
  const data={name:'Test Donor',email:'new01@impacthub.test',password:'Impact123',confirmPassword:'Impact123',terms:false};
  await registerFields(p,data);await shot(p,'before');const r=await clickObserve(p,p.getByRole('button',{name:'Create account',exact:true}),'/api/auth/register');
  await delay(400);const path=pathname(p),u=await account(data.email),m=await api(p,'GET','/api/auth/me');await shot(p,'PA4-submit');
  let ok=r.status===201&&path==='/login'&&m.body.account===null&&u&&same(await roles(u.id),['DONOR','ORGANIZER'])&&Number((await wallet(u.id)).balance)===2500000;
  observed.push('PA4 data without extra terms: HTTP '+r.status+'; URL='+path+'; session='+Boolean(m.body.account));
  if(r.status!==201){await p.getByRole('checkbox').check();const second=await clickObserve(p,p.getByRole('button',{name:'Create account',exact:true}),'/api/auth/register');await delay(500);const a=await account(data.email);observed.push('With extra terms: HTTP '+second.status+'; URL='+pathname(p)+'; roles='+(a?await roles(a.id):[])+'; wallet='+(a?Number((await wallet(a.id)).balance):0));await shot(p,'extra-terms-submit');}
  check(ok,'PA4 registration '+(ok?'matched':'did not match')+' expected Login redirect/terms requirement.');
 });
 await regGroup('02','Leave each required registration field empty; submit.','Field validation; no new account.',[
  ['empty-name',{name:''},false,'Your name'],['empty-email',{email:''},false,'Email address'],['empty-password',{password:''},false,/^Password/],['empty-confirm',{confirmPassword:''},false,'Confirm password']]);
 await regGroup('03','Enter malformed email values; submit.','Email field error; no account.',[
  ['no-at',{email:'invalid'},false,'Email address'],['no-domain',{email:'a@'},false,'Email address'],['no-local',{email:'@example.test'},false,'Email address'],['space',{email:'a b@example.test'},false,'Email address']]);
 await regGroup('04','Enter 7-, 8-, 9-character passwords with digit.','Reject 7 with field error; accept 8/9.',[
  ['7',{password:'Abc1234',confirmPassword:'Abc1234'},false,/^Password/],['8',{password:'Abc12345',confirmPassword:'Abc12345'},true],['9',{password:'Abc123456',confirmPassword:'Abc123456'},true]]);
 await regGroup('05','Enter passwords with 0 or 1 digit.','Reject no digit with field error; accept one digit.',[
  ['0-digit',{password:'abcdefgh',confirmPassword:'abcdefgh'},false,/^Password/],['1-digit',{password:'abcdefg1',confirmPassword:'abcdefg1'},true]]);
 await R('06','Register duplicate address and uppercase variant.','Duplicate refused; no extra account/wallet.',async(p,ctx)=>{let ok=true;for(const [label,email] of [['existing',donor.email],['uppercase',donor.email.toUpperCase()]]){const n=await userCount(),w=await walletCount();await ctx.clearCookies();await registerFields(p,{email});const r=await clickObserve(p,p.getByRole('button',{name:'Create account',exact:true}),'/api/auth/register');const a=r.status===409&&n===await userCount()&&w===await walletCount();observed.push(label+': '+r.status+'; no duplicate='+a);await shot(p,label);ok=ok&&a;}check(ok,'Duplicate email rule '+(ok?'matched':'not matched'));});
 await R('07','Fill valid registration form; simulate transaction write failure; click Create account.','Error; form retained; no account or wallet created.',async p=>{const n=await userCount(),w=await walletCount(),b=await registerFields(p,{});fault='INSERT INTO audit_events';const r=await clickObserve(p,p.getByRole('button',{name:'Create account',exact:true}),'/api/auth/register');fault=null;
 const kept=(await p.getByLabel('Your name',{exact:true}).inputValue())===b.name&&(await p.getByLabel('Email address',{exact:true}).inputValue())===b.email&&(await p.getByLabel(/^Password/).inputValue())===b.password&&(await p.getByLabel('Confirm password',{exact:true}).inputValue())===b.confirmPassword;check(r.status===500&&n===await userCount()&&w===await walletCount()&&kept,'HTTP '+r.status+'; form retained='+kept+'; new account/wallet='+((await userCount())-n)+'/'+((await walletCount())-w));});
 await R('26','Register through form; inspect stored hash.','Non-plaintext bcrypt hash, cost >=12.',async p=>{const {b,u}=await registerUi(p,{},true);const rounds=bcrypt.getRounds(u.password_hash),matches=await bcrypt.compare(b.password,u.password_hash);check(rounds>=12&&matches&&u.password_hash!==b.password,'bcrypt rounds='+rounds+'; match='+matches+'; plaintext stored='+(u.password_hash===b.password));});
 await regGroup('27','Enter empty and mismatched confirmation.','Confirmation field error; no account.',[
  ['empty',{confirmPassword:''},false,'Confirm password'],['mismatch',{confirmPassword:'OtherPassword9'},false,'Confirm password']]);
 await regGroup('28','Enter name 0, 1, 99, 100, 101 characters and whitespace.','Accept 1–100 nonblank; reject others with field error.',[
  ['0',{name:''},false,'Your name'],['1',{name:'x'},true],['99',{name:'x'.repeat(99)},true],['100',{name:'x'.repeat(100)},true],['101',{name:'x'.repeat(101)},false,'Your name'],['spaces',{name:'   '},false,'Your name']]);
 // UC-02
 await R('08','Login Donor-only; open My donations.','Signed bearer JWT 2h; My donations opens.',async p=>{const r=await login(p,donor);let claims;try{claims=jwt.verify(r.body.token,secret,{algorithms:['HS256'],issuer:'impacthub',audience:'impacthub-api'})}catch{};await shot(p,'login-success');await goto(p,'/donations',()=>p.getByRole('heading',{name:'My donations',exact:true}));check(claims?.sub===donor.id&&claims.exp-claims.iat===7200&&pathname(p)==='/donations','JWT verified='+Boolean(claims)+'; TTL='+(claims?claims.exp-claims.iat:'n/a')+'; My donations opens');});
 await R('09','Leave email, password or both blank; click Log in.','Request missing information; no session.',async(p,ctx)=>{let ok=true;for(const [label,email,pwd] of [['blank-email','',pass],['blank-password',donor.email,''],['both-blank','','']]){await ctx.clearCookies();const r=await doLogin(p,{email},pwd);const m=await api(p,'GET','/api/auth/me');const missing=/required|missing|enter|provide|empty|fill|invalid \(max 254/i.test(r.message);observed.push(label+': '+r.status+'; '+r.message+'; session='+Boolean(m.body.account));await shot(p,label);ok=ok&&missing&&m.body.account===null;}check(ok,ok?'Missing information requested.':'At least one missing field was not requested.');});
 await R('10','Try incorrect password and unknown email.','Reject with error; no session.',async(p,ctx)=>{let ok=true;for(const [label,email,pwd] of [['bad-password',donor.email,'WrongPassword9'],['unknown-email','unknown@impacthub.test',pass]]){await ctx.clearCookies();const r=await doLogin(p,{email},pwd);const m=await api(p,'GET','/api/auth/me');observed.push(label+': '+r.status+'; '+r.message+'; session='+Boolean(m.body.account));await shot(p,label);ok=ok&&r.status===401&&!!r.message&&m.body.account===null;}check(ok,'Invalid credentials refused='+ok);});
 await R('11','Guest opens profile; clicks Log in; enters correct credentials.','Go back to requested profile.',async p=>{await openGate(p,'/profile','Sign in to continue.');await shot(p,'guest-gate');await p.getByRole('main').getByRole('link',{name:'Log in',exact:true}).click();const r=await doLogin(p,donor,pass,true);await p.waitForURL(u=>u.pathname!='/login',{timeout:10000}).catch(()=>{});check(r.status===200&&pathname(p)==='/profile','Login '+r.status+'; destination='+pathname(p));});
 await R('12','Login donor; open restricted user-management page.','Access denied and 403.',async p=>{await login(p,donor);await openGate(p,'/admin/users','Administrator access required.');const r=await api(p,'GET','/api/users');check(r.status===403,'Administrator access required; API '+r.status);});
 async function tokenFixture(p,ctx){const r=await login(p,admin),c=(await ctx.cookies()).find(o=>o.name==='impacthub_session');if(!c||!r.body?.token)throw Error('Cookie/bearer missing');return {c,b:r.body.token,bc:jwt.decode(r.body.token),wc:jwt.decode(c.value)};}
 async function putCookie(ctx,c,value){await ctx.clearCookies();await ctx.addCookies([{name:c.name,value,domain:c.domain,path:c.path,httpOnly:true,secure:false,sameSite:'Lax'}]);}
 await R('25','Login, inspect issued JWTs, test 1 second before/at/after 2h expiry; reopen protected page.','Both protected tokens valid before expiry, then 401 at and after 2h.',async(p,ctx)=>{
  const s=await tokenFixture(p,ctx),bt=s.bc.exp-s.bc.iat,wt=s.wc.exp-s.wc.iat;let ok=bt===7200&&wt===7200;observed.push('Bearer TTL='+bt+'s; web TTL='+wt+'s');
  await goto(p,'/admin/users',()=>p.getByLabel('Search by name or email'));await shot(p,'authenticated');
  for(const delta of [1,0,-1]){
    while(Date.now()%1000>120)await delay(35);const now=Math.floor(Date.now()/1000),iat=now+delta-7200;
    const b=jwt.sign({sub:s.bc.sub,sid:s.bc.sid,iat},secret,{algorithm:'HS256',issuer:'impacthub',audience:'impacthub-api',expiresIn:bt});
    const c=jwt.sign({iat},secret,{algorithm:'HS256',issuer:'impacthub',audience:'impacthub-web',subject:s.wc.sub,jwtid:s.wc.jti,expiresIn:wt});
    const both=await Promise.all([direct('GET','/api/users',undefined,{Authorization:'Bearer '+b}),direct('GET','/api/users',undefined,{Cookie:'impacthub_session='+c})]);
    const want=delta===1?200:401;ok=ok&&both.every(z=>z.status===want);observed.push('PA4 delta '+delta+'s bearer='+both[0].status+'; web='+both[1].status);
    if(delta<=0){await putCookie(ctx,s.c,c);await goto(p,'/admin/users');await p.locator('main').waitFor();await delay(850);const gate=await p.getByText('Sign in to continue.',{exact:true}).isVisible();const visible=await p.getByLabel('Search by name or email').isVisible();observed.push('Expired web browser: login gate='+gate+'; user list visible='+visible);await shot(p,'expires-'+delta);ok=ok&&gate;}
  }check(ok,ok?'Both tokens match 2h.':'Browser web session exceeds PA4 2h.');
 },'Browser UI + signed disposable JWT/API');
 await R('32','Open protected page with no, malformed, or tampered JWT.','Login gate; protected API 401 for each.',async(p,ctx)=>{let ok=true;const s=await tokenFixture(p,ctx);for(const [label,v] of [['missing',null],['malformed','bad'],['tampered',s.c.value+'x']]){if(v)await putCookie(ctx,s.c,v);else await ctx.clearCookies();await openGate(p,'/profile','Sign in to continue.');const token=label==='tampered'?s.b+'x':v;const r=await direct('GET','/api/users',undefined,token?{Authorization:'Bearer '+token}:{});observed.push(label+': UI login gate; API '+r.status);await shot(p,label);ok=ok&&r.status===401;}check(ok,'Invalid/missing JWT denied='+ok);},'Browser UI + disposable cookie/bearer');
 await R('33','Login, click Sign out, reopen profile, replay old tokens.','Guest gate; prior tokens revoked.',async(p,ctx)=>{const s=await tokenFixture(p,ctx);await p.waitForURL(WEB+'/campaigns');await p.waitForLoadState('networkidle',{timeout:5000}).catch(()=>{});const menu=p.getByRole('button',{name:'Account menu'}),signout=p.getByRole('button',{name:'Sign out',exact:true});for(let i=0;i<3;i++){if(await signout.isVisible())break;await menu.click();try{await signout.waitFor({state:'visible',timeout:1500});break}catch{}}await signout.click();await p.getByRole('link',{name:'Log in',exact:true}).first().waitFor();await openGate(p,'/profile','Sign in to continue.');const b=await direct('GET','/api/users',undefined,{Authorization:'Bearer '+s.b}),c=await direct('GET','/api/users',undefined,{Cookie:'impacthub_session='+s.c.value});check(b.status===401&&c.status===401,'Logged out; old bearer/cookie '+b.status+'/'+c.status);});
 // UC-03
 await R('13','Edit own name and bio, Save, view updated profile.','New name and bio saved and visible.',async p=>{await edit(p,donor);await editFields(p,{name:'E2E Updated',bio:'E2E saved bio'});await shot(p,'edited-form');const r=await clickObserve(p,p.getByRole('button',{name:'Save changes',exact:true}),'/api/auth/me','PATCH');await p.waitForURL(WEB+'/profile');await p.getByRole('heading',{name:'Hi, E2E Updated.'}).waitFor();await p.getByText('About me',{exact:true}).click().catch(()=>{});const loc=p.locator('.rb-disclosure-body').filter({hasText:'E2E saved bio'});await loc.waitFor({state:'visible',timeout:10000});const a=await snap(donor.id);check(r.status===200&&a.full_name==='E2E Updated'&&a.bio==='E2E saved bio'&&await loc.isVisible(),'Save '+r.status+'; updated heading and bio visible; persisted');});
 await R('14','Guest opens and attempts to update private profile.','Login prompt; no private data; edit denied.',async p=>{await openGate(p,'/profile','Sign in to continue.');await shot(p,'view-gate');await openGate(p,'/profile/edit','Sign in to continue.');const g=await api(p,'GET','/api/auth/me'),r=await api(p,'PATCH','/api/auth/me',{name:'Guest',email:donor.email,bio:''});check(g.body.account===null&&r.status===401,'View/edit both gated; account=null; PATCH '+r.status);});
 await R('15','Login donor1; submit profile payload with donor2 ID; login donor2 and view.','Only donor1 updated; donor2 name/bio unchanged.',async(p,ctx)=>{const before=await snap(other.id);const r=await login(p,donor);const pr=await direct('PATCH','/api/auth/me',{id:other.id,userId:other.id,name:'Changed by donor1',email:donor.email,bio:'Test bio'},{Authorization:'Bearer '+r.body.token});const own=await snap(donor.id),a=await snap(other.id);await ctx.clearCookies();await login(p,other);await goto(p,'/profile',()=>p.getByRole('heading',{name:'Hi, '+before.full_name+'.'}));check(pr.status===200&&own.full_name==='Changed by donor1'&&own.bio==='Test bio'&&same(before,a),'Donor1 update '+pr.status+'; donor2 unchanged and profile visible');},'Browser UI + authenticated API/DB ownership check');
 await R('16','Edit profile name/bio; click Cancel; inspect profile.','Previous values unchanged.',async p=>{const before=await snap(donor.id);await edit(p,donor);await editFields(p,{name:'Cancel name',bio:'Cancel bio'});await shot(p,'draft');await p.getByRole('link',{name:'Cancel',exact:true}).click();await p.waitForURL(WEB+'/profile');await p.getByRole('heading',{name:'Hi, '+before.full_name+'.'}).waitFor();check(same(before,await snap(donor.id)),'Cancel returned to original profile; persisted data unchanged');});
 await R('17','Try blank/101-character name, malformed/duplicate email; Save.','Show validation error, preserve profile.',async(p,ctx)=>{let ok=true;for(const [label,change] of [['blank-name',{name:''}],['malformed-email',{email:'bad'}],['long-name',{name:'x'.repeat(101)}],['duplicate-email',{email:other.email}]]){await ctx.clearCookies();await edit(p,donor);const before=await snap(donor.id);const r=await saveProfile(p,change);const unchanged=same(before,await snap(donor.id));const denied=typeof r.status==='number'?r.status>=400:r.message!=='(no validation feedback)';observed.push(label+': '+r.status+'; '+r.message+'; unchanged='+unchanged);await shot(p,label);ok=ok&&denied&&unchanged;}check(ok,ok?'All invalid profile edits refused with feedback.':'One or more profile edits did not match.');});
 await R('18','Edit profile; simulate database save failure; click Save.','Error; old data unchanged.',async p=>{await edit(p,donor);const before=await snap(donor.id);fault='UPDATE user_account SET full_name';const r=await saveProfile(p,{name:'Fail name',bio:'Fail bio'});fault=null;check(r.status===500&&same(before,await snap(donor.id)),'Save '+r.status+'; original profile unchanged='+same(before,await snap(donor.id)));});
 await R('29','Edit bio 0, 1, 499, 500, 501 chars; save each.','Up to 500 saved; 501 refused and old bio kept.',async(p,ctx)=>{let ok=true;for(const n of [0,1,499,500,501]){await ctx.clearCookies();await edit(p,donor);const before=await snap(donor.id),v='x'.repeat(n);const r=await saveProfile(p,{bio:v});const a=await snap(donor.id);const pass=n<=500?r.status===200&&a.bio===v:(typeof r.status==='number'?r.status>=400:r.message!=='(no validation feedback)')&&a.bio===before.bio;observed.push(n+' chars: '+r.status+'; persisted='+a.bio.length+'; expected met='+pass);await shot(p,'bio-'+n);ok=ok&&pass;}check(ok,ok?'Bio boundary matches':'501-character bio was not refused.');});
 // UC-15
 await R('19','Admin grants/removes Organizer through UI; Donor reopens My campaigns using existing JWT.','Same JWT gets 200 after grant, 403 after revocation.',async(p,ctx)=>{
  const dc=await browser.newContext({baseURL:WEB,viewport:{width:1440,height:900}});await dc.tracing.start({screenshots:true,snapshots:true,sources:false});try{
   const dp=await dc.newPage();const authLogin=await login(dp,donor),headers={Authorization:'Bearer '+authLogin.body.token};
   const before=await direct('GET','/api/my/campaigns',undefined,headers);await openGate(dp,'/my-campaigns','An organizer role is required.');await shot(dp,'donor-before');
   await detail(p,donor);await setRole(p,'Organizer',true);await shot(p,'grant-form');const add=await confirmRole(p,donor);const granted=await direct('GET','/api/my/campaigns',undefined,headers);
   await goto(dp,'/my-campaigns',()=>dp.getByRole('heading',{name:'My campaigns',exact:true}));await shot(dp,'donor-granted');
   await goto(p,'/admin/users/'+donor.id,()=>p.getByRole('heading',{name:'Account detail'}));await setRole(p,'Organizer',false);await shot(p,'revoke-form');const del=await confirmRole(p,donor);const revoked=await direct('GET','/api/my/campaigns',undefined,headers);
   await openGate(dp,'/my-campaigns','An organizer role is required.');await shot(dp,'donor-revoked');
   check(before.status===403&&add.status===200&&granted.status===200&&del.status===200&&revoked.status===403&&same(await roles(donor.id),['DONOR']),'Same original JWT: '+[before.status,granted.status,revoked.status].join(' -> ')+'; UI gate -> My campaigns -> gate; final Donor only');
  }finally{await dc.tracing.stop({path:resolve(out,'traces/TC-F01-19-donor.zip')}).catch(()=>{});await dc.close();}
 });
 await R('20','Guest opens User management then attempts role write.','Require login, 401; unchanged.',async p=>{await openGate(p,'/admin/users','Sign in to continue.');const before=await roles(other.id),g=await api(p,'GET','/api/users'),r=await api(p,'PATCH','/api/users/'+other.id+'/role',{roles:['ADMIN']});check(g.status===401&&r.status===401&&same(before,await roles(other.id)),'Guest gate; GET/PATCH '+g.status+'/'+r.status+'; roles unchanged');});
 await R('21','Donor opens User management and attempts role change.','403; roles unchanged.',async p=>{await login(p,donor);await openGate(p,'/admin/users','Administrator access required.');const before=await roles(other.id),g=await api(p,'GET','/api/users'),r=await api(p,'PATCH','/api/users/'+other.id+'/role',{roles:['ADMIN']});check(g.status===403&&r.status===403&&same(before,await roles(other.id)),'Admin denial; GET/PATCH '+g.status+'/'+r.status+'; unchanged');});
 await R('22','Admin opens a missing account detail and requests role update.','Missing-account error; 404.',async p=>{await login(p,admin);const missing=randomUUID();await goto(p,'/admin/users/'+missing);await delay(900);const text=(await p.getByRole('main').innerText()).slice(0,180);const r=await api(p,'PATCH','/api/users/'+missing+'/role',{roles:['DONOR']});check(r.status===404,'Missing account API '+r.status+'; UI='+text+'; error='+r.body.message);});
 await R('23','Admin searches and opens another account; click Cancel.','View roles, no role mutation.',async p=>{const before=await roles(other.id);await detail(p,other);await shot(p,'view-account');await p.getByRole('link',{name:'Cancel',exact:true}).click();await p.waitForURL(WEB+'/admin/users');check(same(before,await roles(other.id)),'Cancel returns to user list; role set unchanged');});
 await R('24','Admin edits roles; simulate save fault; confirm.','Show error; rollback original roles.',async p=>{const before=await roles(other.id);await detail(p,other);await setRole(p,'Volunteer',true);await shot(p,'role-draft');fault='INSERT INTO user_role';const r=await confirmRole(p,other);fault=null;check(r.status===500&&same(before,await roles(other.id)),'Save '+r.status+'; original role set restored='+same(before,await roles(other.id)));});
 await R('30','Admin deselects every role; attempt save.','Empty role set refused; prior roles retained.',async p=>{const before=await roles(other.id);await detail(p,other);for(const role of ['Donor','Organizer','Admin','Volunteer'])await setRole(p,role,false);const disabled=await p.getByRole('button',{name:'Save changes',exact:true}).isDisabled();await shot(p,'all-deselected');const r=await api(p,'PATCH','/api/users/'+other.id+'/role',{roles:[]});check(disabled&&r.status===400&&same(before,await roles(other.id)),'Save disabled='+disabled+'; API '+r.status+'; roles unchanged');});
 await R('31','Sole admin attempts removing own Admin role.','Refuse; last Admin retained.',async p=>{const before=await roles(admin.id);await detail(p,admin);await setRole(p,'Admin',false);await shot(p,'remove-last-admin');const r=await confirmRole(p,admin);check(r.status===403&&same(before,await roles(admin.id)),'Role change '+r.status+'; last Admin retained');});
 await R('34','Admin opens detail; try unsupported role value against role endpoint.','Reject unsupported role; assigned roles unchanged.',async p=>{const before=await roles(other.id);await detail(p,other);const supported=await p.getByRole('button',{name:'SUPERADMIN',exact:true}).count();const r=await api(p,'PATCH','/api/users/'+other.id+'/role',{roles:['SUPERADMIN']});check(supported===0&&r.status===400&&same(before,await roles(other.id)),'Unsupported role not offered; API '+r.status+'; roles unchanged');},'Browser UI + API invalid enum');
 await R('35','With two administrators, remove Admin from second account.','Target loses Admin; other admin remains authorized.',async p=>{const second=await seed('Second Administrator',['DONOR','ADMIN']);await detail(p,second);await setRole(p,'Admin',false);await shot(p,'remove-second');const r=await confirmRole(p,second),rs=await roles(second.id),g=await api(p,'GET','/api/users');check(r.status===200&&same(rs,['DONOR'])&&g.status===200,'Role save '+r.status+'; target '+rs+'; remaining admin GET '+g.status);});
}
try{await main()}catch(e){console.error('RUNNER BLOCKER',e);process.exitCode=1}
finally{if(browser)await browser.close().catch(()=>{});if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}if(db)await db.close();if(next)next.kill();
 await writeFile(resolve(out,'results.json'),JSON.stringify({target:root,base:'1bbb7d54efb9d04cfcaaeac5108134f7a6950742',environment:'E1 real browser, independent disposable PGlite fixture per parent',browser:headingMode,total:results.length,counts:results.reduce((m,r)=>(m[r.status]=(m[r.status]||0)+1,m),{}),results},null,2));
 console.log('FINAL',results.length,results.reduce((m,r)=>(m[r.status]=(m[r.status]||0)+1,m),{}));if(results.length!==(process.env.PA4_ONLY?process.env.PA4_ONLY.split(',').length:35))process.exitCode=1;}
