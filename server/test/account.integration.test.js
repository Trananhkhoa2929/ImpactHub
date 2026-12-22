import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import express from 'express';
import cookieParser from 'cookie-parser';
import { openDatabase, migrate } from '../src/db.js';
import { authRoutes, userRoutes, sessionMiddleware, requireUser, requireAdmin } from '../src/auth.js';
import { TokenService } from '../src/services/TokenService.js';

const secret = 'disposable-account-integration-test-secret';
const pass = 'ImpactTest12';
const info = (over = {}) => ({ name: 'Test Account', email: randomUUID() + '@impacthub.test', password: pass, confirmPassword: pass, terms: true, ...over });
const rolesOf = async (db, id) => (await db.query('SELECT r.name FROM user_role u JOIN role r ON r.id=u.role_id WHERE u.user_id=$1 ORDER BY r.name',[id])).rows.map(r=>r.name);
const snapshot = async (db, id) => (await db.query('SELECT full_name,email,bio FROM user_account WHERE id=$1',[id])).rows[0];
test('PA5 F01 Account API (isolated PGlite, real authentication and role routes)', async t => {
  const db = await openDatabase({ memory: true });
  await migrate(db);
  let fault = null;
  const guarded = {
    query: async (sql, args) => {
      if (fault && sql.startsWith(fault)) throw Error('Injected test write failure');
      return db.query(sql,args);
    },
    transaction: fn => db.transaction(tx => fn({ query: async (sql,args) => {
      if (fault && sql.startsWith(fault)) throw Error('Injected test transaction failure');
      return tx.query(sql,args);
    }})),
  };
  const tokens = new TokenService({ secret, expiresIn: '2h', db:guarded });
  const app = express();
  app.use(express.json(), cookieParser(), sessionMiddleware(guarded,secret,tokens));
  app.use('/auth',authRoutes(guarded,secret,{tokenService:tokens,rateLimitEnabled:false}));
  app.use('/rate-limit-auth',authRoutes(guarded,secret,{tokenService:tokens}));
  app.use('/users',userRoutes(guarded));
  app.get('/protected',requireUser,(req,res)=>res.json({id:req.user.id}));
  app.get('/admin-only',requireAdmin,(_req,res)=>res.json({ok:true}));
  app.use((err,_req,res,_next)=>res.status(err.status || 500).json({message:err.status ? err.message : 'Something went wrong. Your data was not changed.'}));
  const srv=app.listen(0,'127.0.0.1'); await new Promise(resolve=>srv.once('listening',resolve));
  t.after(async()=>{await new Promise(resolve=>srv.close(resolve));await db.close()});
  const base='http://127.0.0.1:'+srv.address().port;
  async function call(method,path,body,identity={},expected=200) {
    const res=await fetch(base+path,{method,headers:{...(body===undefined?{}:{'Content-Type':'application/json'}),...(identity.cookie?{Cookie:identity.cookie}:{}),...(identity.token?{Authorization:'Bearer '+identity.token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
    const data=await res.json();
    assert.equal(res.status,expected,method+' '+path+' '+JSON.stringify(data));
    return {data,cookie:res.headers.get('set-cookie')?.split(';')[0],token:data.token,headers:res.headers};
  }
  async function register(b=info()) { const r=await call('POST','/auth/register',b,{},201); return {...r,id:r.data.account.id,email:b.email,password:b.password}; }
  async function login(u) { return call('POST','/auth/login',{email:u.email,password:u.password}); }
  const count = async email => Number((await db.query('SELECT count(*) AS n FROM user_account WHERE lower(email)=lower($1)',[email])).rows[0].n);
  const walletCount = async () => Number((await db.query('SELECT count(*) AS n FROM wallet')).rows[0].n);
  const donor=await register(), other=await register(), admin=await register(), admin2=await register();
  await db.query('DELETE FROM user_role WHERE user_id=$1 AND role_id=2',[donor.id]);
  await db.query("INSERT INTO user_role(user_id,role_id) SELECT $1,id FROM role WHERE name='ADMIN'",[admin.id]);
  const sub=(id,name,fn)=>t.test(id+' '+name,fn);
  await sub('TC-F01-01','valid registration creates one account, default roles and one wallet',async()=>{
    const before=await walletCount(); const b=info({email:'NEW-'+randomUUID()+'@impacthub.test'});const u=await register(b);
    assert.equal(await count(b.email),1);assert.equal(u.data.account.email,b.email.toLowerCase());
    assert.deepEqual(await rolesOf(db,u.id),['DONOR','ORGANIZER']);
    const w=(await db.query('SELECT balance FROM wallet WHERE user_id=$1',[u.id])).rows;
    assert.equal(w.length,1);assert.equal(Number(w[0].balance),2500000);assert.equal(await walletCount(),before+1);
    const web=info({startSession:false,terms:false});const response=await call('POST','/auth/register',web,{},201);assert.equal(response.cookie,undefined);assert.equal(await count(web.email),1);
  });
  await sub('TC-F01-02','each required field missing, no account or wallet',async()=>{
    for(const key of ['name','email','password','confirmPassword','terms']) {const b=info();const mail=b.email;delete b[key];const before=await walletCount();await call('POST','/auth/register',b,{},400);assert.equal(await count(mail),0);assert.equal(await walletCount(),before);}
  });
  await sub('TC-F01-03','malformed email rejected',async()=>{
    for(const email of ['invalid','a@','@example.test','a b@example.test']) {await call('POST','/auth/register',info({email}),{},400);assert.equal(await count(email),0);}
  });
  await sub('TC-F01-04','7/8/9 character password boundary',async()=>{
    for(const [p,expected] of [['Abc1234',400],['Abc12345',201],['Abc123456',201]]) {const b=info({password:p,confirmPassword:p});await call('POST','/auth/register',b,{},expected);assert.equal(await count(b.email),expected===201?1:0);}
  });
  await sub('TC-F01-05','password numeric digit boundary',async()=>{
    for(const [p,expected] of [['abcdefgh',400],['abcdefg1',201]]) {const b=info({password:p,confirmPassword:p});await call('POST','/auth/register',b,{},expected);assert.equal(await count(b.email),expected===201?1:0);}
  });
  await sub('TC-F01-06','duplicate email including case variant',async()=>{
    const before=await walletCount();for(const email of [donor.email,donor.email.toUpperCase()])await call('POST','/auth/register',info({email}),{},409);assert.equal(await count(donor.email),1);assert.equal(await walletCount(),before);
  });
  await sub('TC-F01-07','registration rolls back if audit fails after account and wallet insert',async()=>{
    const b=info(), before=await walletCount();fault='INSERT INTO audit_events';try{await call('POST','/auth/register',b,{},500);}finally{fault=null;}assert.equal(await count(b.email),0);assert.equal(await walletCount(),before);
  });
  await sub('TC-F01-08','correct login returns signed bearer and cookie permits protected route',async()=>{
    const s=await login(donor);assert.equal(s.data.account.id,donor.id);assert.equal(jwt.decode(s.token).exp-jwt.decode(s.token).iat,7200);
    const cookieJwt=jwt.decode(s.cookie.split('=')[1]);assert.equal(cookieJwt.exp-cookieJwt.iat,7200);
    assert.equal((await call('GET','/protected',undefined,{token:s.token})).data.id,donor.id);
    assert.equal((await call('GET','/protected',undefined,{cookie:s.cookie})).data.id,donor.id);
  });
  await sub('TC-F01-09','missing credentials denied without cookie',async()=>{
    for(const b of [{email:donor.email},{password:pass},{email:'',password:''}]){const r=await fetch(base+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});assert.ok([400,401].includes(r.status));assert.equal(r.headers.get('set-cookie'),null);}
  });
  await sub('TC-F01-10','wrong password and unknown email do not authenticate',async()=>{
    for(const b of [{email:donor.email,password:'WrongPassword1'},{email:randomUUID()+'@impacthub.test',password:pass}]){const s=await call('POST','/auth/login',b,{},401);assert.equal(s.cookie,undefined);assert.equal(s.data.message,'The email or password is incorrect.');}
  });
  await sub('TC-F01-12','donor denied admin-only route, admin allowed',async()=>{await call('GET','/admin-only',undefined,donor,403);await call('GET','/admin-only',undefined,admin);});
  await sub('TC-F01-13','owner saves own name and bio; persisted after read',async()=>{
    const body={name:'Updated owner',email:donor.email,bio:'Updated bio'};
    await call('PATCH','/auth/me',body,donor);const s=await snapshot(db,donor.id);assert.equal(s.full_name,body.name);assert.equal(s.bio,body.bio);
    assert.equal((await call('GET','/auth/me',undefined,donor)).data.account.bio,body.bio);
  });
  await sub('TC-F01-14','guest cannot read private profile or modify it',async()=>{assert.equal((await call('GET','/auth/me')).data.account,null);await call('PATCH','/auth/me',{name:'guest',email:donor.email,bio:''},{},401);});
  await sub('TC-F01-15','foreign user id in request cannot change another account',async()=>{
    const before=await snapshot(db,other.id);await call('PATCH','/auth/me',{id:other.id,userId:other.id,name:'Owner only',email:donor.email,bio:'Own edit'},donor);
    assert.deepEqual(await snapshot(db,other.id),before);assert.equal((await snapshot(db,donor.id)).full_name,'Owner only');
  });
  await sub('TC-F01-17','invalid profile details rejected and original preserved',async()=>{
    const before=await snapshot(db,donor.id);for(const changes of [{name:''},{email:'bad'},{name:'x'.repeat(101)},{email:other.email}]){
      await call('PATCH','/auth/me',{name:before.full_name,email:before.email,bio:before.bio,...changes},donor,changes.email===other.email?409:400);assert.deepEqual(await snapshot(db,donor.id),before);
    }
  });
  await sub('TC-F01-18','failed profile update preserves data',async()=>{
    const before=await snapshot(db,donor.id);fault='UPDATE user_account SET full_name';try{await call('PATCH','/auth/me',{name:'No write',email:donor.email,bio:'No write'},donor,500);}finally{fault=null;}assert.deepEqual(await snapshot(db,donor.id),before);
  });
  await sub('TC-F01-19','role change affects pre-existing session on next request',async()=>{
    const prior=await login(donor);await call('GET','/users',undefined,{token:prior.token},403);
    await call('PATCH','/users/'+donor.id+'/role',{roles:['DONOR','ADMIN']},admin);
    await call('GET','/users',undefined,{token:prior.token});
    await call('PATCH','/users/'+donor.id+'/role',{roles:['DONOR']},admin);await call('GET','/users',undefined,{token:prior.token},403);
  });
  await sub('TC-F01-20','guest cannot list users or assign roles',async()=>{await call('GET','/users',undefined,{},401);await call('PATCH','/users/'+donor.id+'/role',{roles:['ADMIN']},{},401);});
  await sub('TC-F01-21','non-admin cannot list users or assign roles',async()=>{await call('GET','/users',undefined,donor,403);await call('PATCH','/users/'+other.id+'/role',{roles:['ADMIN']},donor,403);assert.equal((await rolesOf(db,other.id)).includes('ADMIN'),false);});
  await sub('TC-F01-22','unknown valid account ID rejected',()=>call('PATCH','/users/'+randomUUID()+'/role',{roles:['DONOR']},admin,404));
  await sub('TC-F01-23','admin views list and role data without changes',async()=>{
    const before=await rolesOf(db,other.id);const r=await call('GET','/users',undefined,admin);assert.deepEqual(r.data.members.find(x=>x.id===other.id).roles.sort(),before);assert.deepEqual(await rolesOf(db,other.id),before);
  });
  await sub('TC-F01-24','failure after role deletion rolls transaction back',async()=>{
    const before=await rolesOf(db,other.id);fault='INSERT INTO user_role';try{await call('PATCH','/users/'+other.id+'/role',{roles:['VOLUNTEER']},admin,500);}finally{fault=null;}assert.deepEqual(await rolesOf(db,other.id),before);
  });
  await sub('TC-F01-25','valid bearer before expiry, denied at and after 2h boundary',async()=>{
    const s=await login(donor);const claims=jwt.decode(s.token);const now=Math.floor(Date.now()/1000);
    // Sign disposable tokens with the same test issuer and real existing session.
    for(const [delta,expected] of [[30,200],[0,401],[-1,401]]) {
      const token=jwt.sign({sub:donor.id,sid:claims.sid,iat:now+delta-7200},secret,{algorithm:'HS256',expiresIn:'2h',issuer:'impacthub',audience:'impacthub-api'});
      await call('GET','/protected',undefined,{token},expected);
    }
  });
  await sub('TC-F01-26','stored bcrypt hash has cost 12 and matches password',async()=>{
    const row=(await db.query('SELECT password_hash FROM user_account WHERE id=$1',[donor.id])).rows[0];assert.ok(bcrypt.getRounds(row.password_hash)>=12);assert.equal(await bcrypt.compare(pass,row.password_hash),true);assert.notEqual(row.password_hash,pass);
  });
  await sub('TC-F01-27','mismatched or missing confirmation does not register',async()=>{
    for(const confirmPassword of ['', 'Mismatch123']){const b=info({confirmPassword});await call('POST','/auth/register',b,{},400);assert.equal(await count(b.email),0);}
  });
  await sub('TC-F01-28','full name length 0/1/99/100/101 and whitespace',async()=>{
    for(const [name,expected] of [['',400],['   ',400],['x',201],['x'.repeat(99),201],['x'.repeat(100),201],['x'.repeat(101),400]]){const b=info({name});await call('POST','/auth/register',b,{},expected);assert.equal(await count(b.email),expected===201?1:0);}
  });
  await sub('TC-F01-29','bio 0/1/499/500 accepted; 501 refused and data preserved',async()=>{
    for(const n of [0,1,499,500,501]){const before=await snapshot(db,donor.id),bio='x'.repeat(n);await call('PATCH','/auth/me',{name:'Owner only',email:donor.email,bio},donor,n>500?400:200);assert.equal((await snapshot(db,donor.id)).bio,n>500?before.bio:bio);}
  });
  await sub('TC-F01-30','empty role list remains unchanged',async()=>{const before=await rolesOf(db,other.id);await call('PATCH','/users/'+other.id+'/role',{roles:[]},admin,400);assert.deepEqual(await rolesOf(db,other.id),before);});
  await sub('TC-F01-31','last administrator cannot be removed',async()=>{const before=await rolesOf(db,admin.id);await call('PATCH','/users/'+admin.id+'/role',{roles:['DONOR']},admin,403);assert.deepEqual(await rolesOf(db,admin.id),before);});
  await sub('TC-F01-32','missing, invalid and tampered JWT rejected',async()=>{await call('GET','/protected',undefined,{},401);await call('GET','/protected',undefined,{token:'bad'},401);const s=await login(donor);await call('GET','/protected',undefined,{token:s.token+'x'},401);});
  await sub('TC-F01-33','logout revokes original bearer and cookie',async()=>{const s=await login(donor);await call('POST','/auth/logout',{},s);await call('GET','/protected',undefined,{token:s.token},401);await call('GET','/protected',undefined,{cookie:s.cookie},401);});
  await sub('TC-F01-34','unsupported role rejected and unchanged',async()=>{const before=await rolesOf(db,other.id);await call('PATCH','/users/'+other.id+'/role',{roles:['SUPERADMIN']},admin,400);assert.deepEqual(await rolesOf(db,other.id),before);});
  await sub('TC-F01-35','remove Admin when another administrator remains',async()=>{
    await call('PATCH','/users/'+admin2.id+'/role',{roles:['DONOR','ADMIN']},admin);
    await call('PATCH','/users/'+admin2.id+'/role',{roles:['DONOR']},admin);assert.deepEqual(await rolesOf(db,admin2.id),['DONOR']);await call('GET','/users',undefined,admin);
  });
  await t.test('F01 production-default auth throttle rejects the 31st request',async()=>{
    for(let i=0;i<31;i++){
      const response=await fetch(base+'/rate-limit-auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
      if(i<30)assert.ok([400,401].includes(response.status));else assert.equal(response.status,429);
      assert.equal(response.headers.get('set-cookie'),null);
    }
  });
});
