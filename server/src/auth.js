import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomUUID, randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rateLimit } from 'express-rate-limit';
import { one, audit } from './db.js';
import { HttpError, fail, text, email, password, id, choice } from './validation.js';

const COOKIE = 'impacthub_session';
const lifetime = 7 * 24 * 60 * 60;
const roleName=r=>({DONOR:'Donor',ORGANIZER:'Organizer',ADMIN:'Admin',VOLUNTEER:'Volunteer'})[r]||'Donor';
const roleExpr="COALESCE((SELECT r.name FROM user_role ur JOIN role r ON r.id=ur.role_id WHERE ur.user_id=u.id ORDER BY CASE r.name WHEN 'ADMIN' THEN 0 WHEN 'ORGANIZER' THEN 1 WHEN 'VOLUNTEER' THEN 2 ELSE 3 END LIMIT 1),'DONOR')";
const accountSQL="SELECT u.id,u.full_name AS name,u.email,u.password_hash,coalesce(u.bio,'') AS bio,"+roleExpr+" AS role,ARRAY(SELECT r.name FROM user_role ur JOIN role r ON r.id=ur.role_id WHERE ur.user_id=u.id ORDER BY r.id) AS roles FROM user_account u";
const account=async(db,where,args)=>{const u=await one(db,accountSQL+' '+where,args);return u?{...u,role:roleName(u.role)}:null;};
const publicUser = u => ({ id: u.id, name: u.name, email: u.email, role: u.role, bio: u.bio, roles:u.roles||[u.role.toUpperCase()], loggedIn: true });
const cookieOptions = () => ({ httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' || process.env.COOKIE_SECURE === 'true', path: '/api' });
export async function getSecret() {
  if (process.env.JWT_SECRET?.length >= 32) return process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production') throw new Error('Set JWT_SECRET (at least 32 characters)');
  const dir = resolve(dirname(fileURLToPath(import.meta.url)), '..', '.data');
  await mkdir(dir, { recursive: true });
  const file = resolve(dir, 'jwt-secret');
  try { return await readFile(file, 'utf8'); } catch (err) { if (err.code !== 'ENOENT') throw err; }
  try { await writeFile(file, randomBytes(48).toString('hex'), { flag: 'wx', mode: 0o600 }); }
  catch (err) { if (err.code !== 'EEXIST') throw err; }
  return readFile(file, 'utf8');
}
export const requireUser = (req, _res, next) => { if (!req.user) return next(new HttpError(401,'Sign in to continue.')); next(); };
export const requireAdmin = (req, _res, next) => { if (!req.user) return next(Object.assign(new Error('Sign in to continue.'),{status:401})); if(req.user.role !== 'Admin') return next(Object.assign(new Error('Administrator access required.'),{status:403})); next(); };
export const requireOrganizer = (req, _res, next) => { if(!req.user) return next(Object.assign(new Error('Sign in to continue.'),{status:401})); if(!['Organizer','Admin'].includes(req.user.role)) return next(Object.assign(new Error('An organizer role is required. Ask an administrator to assign it.'),{status:403})); next(); };

export function sessionMiddleware(db, secret, tokenService) {
  return async (req, _res, next) => {
    req.user=null;
    const header=req.get('authorization')||'';
    if(header){
      const match=/^Bearer ([^ ]+)$/i.exec(header);
      if(!match||!tokenService)return next();
      let verified;
      try{verified=await tokenService.verify(match[1]);}catch{return next();}
      req.user=await account(db,'WHERE u.id=$1',[verified.userId]);
      if(req.user)req.sessionId=verified.sessionId;
      return next();
    }
    const token=req.cookies?.[COOKIE];
    if(token){
      let claims;
      try{claims=jwt.verify(token,secret,{algorithms:['HS256'],issuer:'impacthub',audience:'impacthub-web'});}catch{return next();}
      if(typeof claims==='object'&&/^[0-9a-f-]{36}$/i.test(claims.sub||'')&&/^[0-9a-f-]{36}$/i.test(claims.jti||'')){
        req.user=await account(db,'JOIN sessions s ON s.user_id=u.id WHERE s.id=$1 AND u.id=$2 AND s.expires_at>now()',[claims.jti,claims.sub]);
        if(req.user)req.sessionId=claims.jti;
      }
    }
    next();
  };
}
async function issue(db, secret, res, user) {
  const session = randomUUID();
  await db.query("INSERT INTO sessions(id,user_id,expires_at) VALUES ($1,$2,now()+interval '7 days')", [session,user.id]);
  const token = jwt.sign({}, secret, { algorithm:'HS256', subject:String(user.id), jwtid:session, expiresIn:lifetime, issuer:'impacthub', audience:'impacthub-web' });
  res.cookie(COOKIE, token, { ...cookieOptions(), maxAge: lifetime * 1000 });
  return session;
}
export function authRoutes(db, secret, { rateLimitEnabled = true, tokenService } = {}) {
  const r = Router();
  const limiter = rateLimit({windowMs:15*60*1000,limit:30,standardHeaders:'draft-8',legacyHeaders:false,message:{message:'Too many attempts. Try again later.'}});
  if(rateLimitEnabled) r.use(['/register','/login'], limiter);
  r.post('/register', async (req,res) => {
    const b = req.body || {};
    const name = text(b.name,'Name',100);
    const mail = email(b.email);
    const pass = password(b.password);
    if (pass !== b.confirmPassword || b.terms !== true) fail(400,'Confirm your password and accept the terms.');
    const hash = await bcrypt.hash(pass,12);
    let user;
    try {
      user = await db.transaction(async tx => {
        const u = await one(tx,'INSERT INTO user_account(full_name,email,password_hash) VALUES ($1,$2,$3) RETURNING id',[name,mail,hash]);
        await tx.query('INSERT INTO user_role(user_id,role_id) VALUES ($1,1)',[u.id]);
        await audit(tx,u.id,'register','user',u.id);
        return account(tx,'WHERE u.id=$1',[u.id]);
      });
    } catch (err) { if(err.code === '23505') fail(409,'An account already uses this email.'); throw err; }
    await issue(db,secret,res,user);
    res.status(201).json({account:publicUser(user)});
  });
  // Perform a bcrypt comparison for unknown accounts as well.
  const dummy = bcrypt.hashSync('not-a-real-password-123',12);
  r.post('/login', async (req,res) => {
    const b = req.body || {}, mail = email(b.email);
    if(typeof b.password !== 'string' || Buffer.byteLength(b.password)>72 || !b.password) fail(401,'The email or password is incorrect.');
    const user = await account(db,'WHERE lower(u.email)=$1',[mail]);
    const ok = await bcrypt.compare(b.password,user?.password_hash || dummy);
    if(!user || !ok) fail(401,'The email or password is incorrect.');
    if(req.sessionId) await db.query('DELETE FROM sessions WHERE id=$1',[req.sessionId]);
    const sessionId=await issue(db,secret,res,user);
    res.json({account:publicUser(user), ...(tokenService?{token:await tokenService.issue(user,sessionId),user:{id:user.id,fullName:user.name,email:user.email,roles:(await db.query('SELECT r.name FROM user_role ur JOIN role r ON r.id=ur.role_id WHERE ur.user_id=$1',[user.id])).rows.map(x=>x.name)}}:{})});
  });
  r.post('/logout', async(req,res) => {
    if(req.sessionId) await db.query('DELETE FROM sessions WHERE id=$1',[req.sessionId]);
    res.clearCookie(COOKIE,cookieOptions()).json({ok:true});
  });
  r.get('/me', (req,res) => res.json({account:req.user ? publicUser(req.user) : null}));
  r.patch('/me', requireUser, async(req,res) => {
    const b=req.body||{};
    const name=text(b.name,'Name',100), mail=email(b.email), bio=text(b.bio,'Bio',1000,false);
    try {
      await db.query('UPDATE user_account SET full_name=$1,email=$2,bio=$3,updated_at=now() WHERE id=$4',[name,mail,bio,req.user.id]);
      const user=await account(db,'WHERE u.id=$1',[req.user.id]);
      res.json({account:publicUser(user)});
    } catch(err){if(err.code==='23505')fail(409,'An account already uses this email.');throw err;}
  });
  return r;
}
export function userRoutes(db) {
  const r=Router();
  r.use(requireAdmin);
  r.get('/',async(_req,res)=>res.json({members:(await db.query(accountSQL+' ORDER BY u.id')).rows.map(u=>({id:u.id,name:u.name,email:u.email,role:roleName(u.role)}))}));
  r.patch('/:id/role',async(req,res)=>{
    const target=id(req.params.id), role=choice(req.body?.role,['Donor','Organizer','Admin','Volunteer'],'role');
    if(target===req.user.id) fail(403,'You cannot change your own administrator role.');
    const user=await db.transaction(async tx=>{
      const u=await one(tx,'SELECT id FROM user_account WHERE id=$1 FOR UPDATE',[target]);
      if(!u)fail(404,'Account not found.');
      await tx.query('DELETE FROM user_role WHERE user_id=$1',[target]);
      await tx.query('INSERT INTO user_role(user_id,role_id) SELECT $1,id FROM role WHERE name=$2',[target,role.toUpperCase()]);
      await audit(tx,req.user.id,'assign_role','user',target,{role});
      const updated=await account(tx,'WHERE u.id=$1',[target]);
      return {id:updated.id,name:updated.name,email:updated.email,role:updated.role};
    });
    res.json({member:user});
  });
  return r;
}
export {publicUser};
