import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomUUID, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rateLimit } from 'express-rate-limit';
import { one, audit } from './db.js';
import { HttpError, fail, text, email, password, id, choice } from './validation.js';
import { createGoogleOAuthClient } from './google-auth.js';

const COOKIE = 'impacthub_session';
const GOOGLE_STATE_COOKIE = 'impacthub_google_state';
const lifetime = 2 * 60 * 60;
const roleName = (r) =>
  ({ DONOR: 'Donor', ORGANIZER: 'Organizer', ADMIN: 'Admin', VOLUNTEER: 'Volunteer' })[r] || 'Donor';
const roleExpr =
  "COALESCE((SELECT r.name FROM user_role ur JOIN role r ON r.id=ur.role_id WHERE ur.user_id=u.id ORDER BY CASE r.name WHEN 'ADMIN' THEN 0 WHEN 'ORGANIZER' THEN 1 WHEN 'VOLUNTEER' THEN 2 ELSE 3 END LIMIT 1),'DONOR')";
const accountSQL =
  "SELECT u.id,u.full_name AS name,u.email,u.password_hash,coalesce(u.bio,'') AS bio," +
  roleExpr +
  ' AS role,ARRAY(SELECT r.name FROM user_role ur JOIN role r ON r.id=ur.role_id WHERE ur.user_id=u.id ORDER BY r.id) AS roles FROM user_account u';
const account = async (db, where, args) => {
  const u = await one(db, accountSQL + ' ' + where, args);
  return u ? { ...u, role: roleName(u.role) } : null;
};
const publicUser = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  bio: u.bio,
  roles: u.roles || [u.role.toUpperCase()],
  loggedIn: true,
});
const cookieOptions = () => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production' || process.env.COOKIE_SECURE === 'true',
  path: '/api',
});
export async function getSecret() {
  if (process.env.JWT_SECRET?.length >= 32) return process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production') throw new Error('Set JWT_SECRET (at least 32 characters)');
  const dir = resolve(dirname(fileURLToPath(import.meta.url)), '..', '.data');
  await mkdir(dir, { recursive: true });
  const file = resolve(dir, 'jwt-secret');
  try {
    return await readFile(file, 'utf8');
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  try {
    await writeFile(file, randomBytes(48).toString('hex'), { flag: 'wx', mode: 0o600 });
  } catch (err) {
    if (err.code !== 'EEXIST') throw err;
  }
  return readFile(file, 'utf8');
}
export const requireUser = (req, _res, next) => {
  if (!req.user) return next(new HttpError(401, 'Sign in to continue.'));
  next();
};
export const requireAdmin = (req, _res, next) => {
  if (!req.user) return next(Object.assign(new Error('Sign in to continue.'), { status: 401 }));
  if (req.user.role !== 'Admin')
    return next(Object.assign(new Error('Administrator access required.'), { status: 403 }));
  next();
};
export const requireOrganizer = (req, _res, next) => {
  if (!req.user) return next(Object.assign(new Error('Sign in to continue.'), { status: 401 }));
  if (!req.user.roles.includes('ORGANIZER'))
    return next(
      Object.assign(new Error('An organizer role is required. Ask an administrator to assign it.'), { status: 403 }),
    );
  next();
};

export function sessionMiddleware(db, secret, tokenService) {
  return async (req, _res, next) => {
    req.user = null;
    const header = req.get('authorization') || '';
    if (header) {
      const match = /^Bearer ([^ ]+)$/i.exec(header);
      if (!match || !tokenService) return next();
      let verified;
      try {
        verified = await tokenService.verify(match[1]);
      } catch {
        return next();
      }
      req.user = await account(db, 'WHERE u.id=$1', [verified.userId]);
      if (req.user) req.sessionId = verified.sessionId;
      return next();
    }
    const token = req.cookies?.[COOKIE];
    if (token) {
      let claims;
      try {
        claims = jwt.verify(token, secret, { algorithms: ['HS256'], issuer: 'impacthub', audience: 'impacthub-web' });
      } catch {
        return next();
      }
      if (
        typeof claims === 'object' &&
        /^[0-9a-f-]{36}$/i.test(claims.sub || '') &&
        /^[0-9a-f-]{36}$/i.test(claims.jti || '')
      ) {
        req.user = await account(
          db,
          'JOIN sessions s ON s.user_id=u.id WHERE s.id=$1 AND u.id=$2 AND s.expires_at>now()',
          [claims.jti, claims.sub],
        );
        if (req.user) req.sessionId = claims.jti;
      }
    }
    next();
  };
}
async function issue(db, secret, res, user) {
  const session = randomUUID();
  await db.query("INSERT INTO sessions(id,user_id,expires_at) VALUES ($1,$2,now()+interval '2 hours')", [
    session,
    user.id,
  ]);
  const token = jwt.sign({}, secret, {
    algorithm: 'HS256',
    subject: String(user.id),
    jwtid: session,
    expiresIn: lifetime,
    issuer: 'impacthub',
    audience: 'impacthub-web',
  });
  res.cookie(COOKIE, token, { ...cookieOptions(), maxAge: lifetime * 1000 });
  return session;
}
export function authRoutes(
  db,
  secret,
  { rateLimitEnabled = true, tokenService, googleClient = createGoogleOAuthClient() } = {},
) {
  const r = Router();
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Too many attempts. Try again later.' },
  });
  if (rateLimitEnabled) r.use(['/register', '/login'], limiter);
  const safeNext = (value) =>
    typeof value === 'string' &&
    value.startsWith('/') &&
    !value.startsWith('//') &&
    !value.startsWith('/\\') &&
    !/[\\\r\n]/.test(value)
      ? value
      : '/campaigns';
  // Keep the page the user wanted, so that another attempt on the login page still returns to it.
  const googleFail = (res, message, destination = '/login', next = '/campaigns') =>
    res.redirect(
      destination +
        '?googleError=' +
        encodeURIComponent(message) +
        (destination === '/login' && next !== '/campaigns' ? '&next=' + encodeURIComponent(next) : ''),
    );
  const googleStateCookieOptions = () => ({
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' || process.env.COOKIE_SECURE === 'true',
    path: '/api/auth/google',
  });
  const tokensMatch = (a, b) => {
    if (typeof a !== 'string' || typeof b !== 'string' || !a || a.length !== b.length) return false;
    return timingSafeEqual(Buffer.from(a), Buffer.from(b));
  };
  r.post('/register', async (req, res) => {
    const b = req.body || {};
    const name = text(b.name, 'Name', 100);
    const mail = email(b.email);
    const pass = password(b.password);
    if (pass !== b.confirmPassword) fail(400, 'Confirm your password.');
    // PA4 web registration does not require demo terms; retain the legacy API contract for existing clients.
    if (b.startSession !== false && b.terms !== true) fail(400, 'Accept the demo terms.');
    const hash = await bcrypt.hash(pass, 12);
    let user;
    try {
      user = await db.transaction(async (tx) => {
        const u = await one(
          tx,
          'INSERT INTO user_account(full_name,email,password_hash) VALUES ($1,$2,$3) RETURNING id',
          [name, mail, hash],
        );
        await tx.query('INSERT INTO user_role(user_id,role_id) VALUES ($1,1),($1,2)', [u.id]);
        await audit(tx, u.id, 'register', 'user', u.id);
        return account(tx, 'WHERE u.id=$1', [u.id]);
      });
    } catch (err) {
      if (err.code === '23505') fail(409, 'This email is already registered. Log in or use another email.');
      throw err;
    }
    // PA4 web registration requires explicit login; preserve existing API fixture clients.
    if (b.startSession !== false) await issue(db, secret, res, user);
    res.status(201).json({ account: publicUser(user) });
  });
  // Perform a bcrypt comparison for unknown accounts as well.
  const dummy = bcrypt.hashSync('not-a-real-password-123', 12);
  r.post('/login', async (req, res) => {
    const b = req.body || {};
    if (typeof b.email !== 'string' || !b.email.trim()) fail(400, 'Enter your email address.');
    if (typeof b.password !== 'string' || !b.password) fail(400, 'Enter your password.');
    const mail = email(b.email);
    if (Buffer.byteLength(b.password) > 72) fail(401, 'The email or password is incorrect.');
    const user = await account(db, 'WHERE lower(u.email)=$1', [mail]);
    const ok = await bcrypt.compare(b.password, user?.password_hash || dummy);
    if (!user || !user.password_hash || !ok) fail(401, 'The email or password is incorrect.');
    if (req.sessionId) await db.query('DELETE FROM sessions WHERE id=$1', [req.sessionId]);
    const sessionId = await issue(db, secret, res, user);
    res.json({
      account: publicUser(user),
      ...(tokenService
        ? {
            token: await tokenService.issue(user, sessionId),
            user: {
              id: user.id,
              fullName: user.name,
              email: user.email,
              roles: (
                await db.query('SELECT r.name FROM user_role ur JOIN role r ON r.id=ur.role_id WHERE ur.user_id=$1', [
                  user.id,
                ])
              ).rows.map((x) => x.name),
            },
          }
        : {}),
    });
  });
  r.get('/google/status', (_req, res) => {
    res.json({ enabled: googleClient.isEnabled() });
  });
  r.get('/google/link', requireUser, (req, res) => {
    if (!googleClient.isEnabled()) return googleFail(res, 'Google sign-in is temporarily unavailable.', '/profile');
    const state = randomBytes(24).toString('hex');
    const payload = JSON.stringify({ state, next: '/profile', linkUserId: req.user.id });
    res.cookie(GOOGLE_STATE_COOKIE, payload, { ...googleStateCookieOptions(), maxAge: 10 * 60 * 1000 });
    return res.redirect(googleClient.getAuthorizationUrl({ state, redirectUri: googleClient.resolveRedirectUri(req) }));
  });
  r.get('/google', (req, res) => {
    const nextPath = safeNext(req.query.next);
    if (!googleClient.isEnabled()) {
      return googleFail(res, 'Google sign-in is temporarily unavailable.', '/login', nextPath);
    }
    const state = randomBytes(24).toString('hex');
    const payload = JSON.stringify({ state, next: nextPath });
    res.cookie(GOOGLE_STATE_COOKIE, payload, { ...googleStateCookieOptions(), maxAge: 10 * 60 * 1000 });
    const redirectUri = googleClient.resolveRedirectUri(req);
    return res.redirect(googleClient.getAuthorizationUrl({ state, redirectUri }));
  });
  r.get('/google/callback', async (req, res) => {
    const rawCookie = req.cookies?.[GOOGLE_STATE_COOKIE];
    res.clearCookie(GOOGLE_STATE_COOKIE, googleStateCookieOptions());
    let savedState = '';
    let nextPath = '/campaigns';
    let linkUserId = null;
    try {
      const parsed = JSON.parse(rawCookie || '{}');
      savedState = typeof parsed.state === 'string' ? parsed.state : '';
      nextPath = safeNext(parsed.next);
      linkUserId = typeof parsed.linkUserId === 'string' ? parsed.linkUserId : null;
    } catch {
      savedState = '';
    }
    const returnedState = typeof req.query.state === 'string' ? req.query.state : '';
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const validState = tokensMatch(savedState, returnedState);
    const destination = linkUserId && req.user?.id === linkUserId ? '/profile' : '/login';
    const failGoogle = (message) => googleFail(res, message, destination, nextPath);
    if (!googleClient.isEnabled()) return failGoogle('Google sign-in is temporarily unavailable.');
    if (req.query.error) return failGoogle('Google sign-in was cancelled.');
    if (linkUserId && req.user?.id !== linkUserId) return failGoogle('Your session has expired. Please sign in again.');
    if (!code || !validState) {
      return failGoogle('Invalid or expired Google sign-in session. Please try again.');
    }
    try {
      const redirectUri = googleClient.resolveRedirectUri(req);
      const profile = await googleClient.verifyCode({ code, redirectUri });
      const sub = typeof profile.sub === 'string' ? profile.sub.trim() : '';
      if (!sub || !profile.emailVerified) {
        return failGoogle('Your Google email address must be verified before signing in.');
      }
      const mail = email(profile.email);
      const fallbackName = mail.split('@')[0] || 'ImpactHub User';
      const displayName = (
        typeof profile.name === 'string' && profile.name.trim() ? profile.name.trim() : fallbackName
      ).slice(0, 100);

      const user = await db.transaction(async (tx) => {
        const bySub = await account(tx, 'WHERE u.google_sub=$1', [sub]);
        if (bySub) {
          if (linkUserId && bySub.id !== linkUserId)
            fail(409, 'This Google account is already linked to another ImpactHub account.');
          await audit(tx, bySub.id, 'login_google', 'user', bySub.id);
          return bySub;
        }
        const byEmail = await one(tx, 'SELECT id, google_sub FROM user_account WHERE lower(email)=$1 FOR UPDATE', [
          mail,
        ]);
        if (byEmail) {
          if (byEmail.google_sub && byEmail.google_sub !== sub) {
            fail(409, 'This email is already linked to a different Google account.');
          }
          // Linking requires an authenticated user who started the dedicated link flow.
          if (!linkUserId || !req.user || req.user.id !== byEmail.id || linkUserId !== byEmail.id) {
            fail(
              409,
              'An account with this email already exists. Sign in with your password first, then connect Google from your account.',
            );
          }
          await tx.query('UPDATE user_account SET google_sub=$1, updated_at=now() WHERE id=$2', [sub, byEmail.id]);
          await audit(tx, byEmail.id, 'link_google', 'user', byEmail.id);
          return account(tx, 'WHERE u.id=$1', [byEmail.id]);
        }
        if (linkUserId) fail(409, 'The Google account email must match your ImpactHub account email to link it.');
        const inserted = await one(
          tx,
          'INSERT INTO user_account(full_name,email,password_hash,google_sub) VALUES ($1,$2,NULL,$3) RETURNING id',
          [displayName, mail, sub],
        );
        await tx.query('INSERT INTO user_role(user_id,role_id) VALUES ($1,1),($1,2)', [inserted.id]);
        await audit(tx, inserted.id, 'register_google', 'user', inserted.id);
        return account(tx, 'WHERE u.id=$1', [inserted.id]);
      });

      if (req.sessionId) await db.query('DELETE FROM sessions WHERE id=$1', [req.sessionId]);
      await issue(db, secret, res, user);
      return res.redirect(nextPath);
    } catch (error) {
      const msg = error instanceof HttpError ? error.message : 'Google sign-in failed. Please try again.';
      return failGoogle(msg);
    }
  });
  r.post('/logout', async (req, res) => {
    if (req.sessionId) await db.query('DELETE FROM sessions WHERE id=$1', [req.sessionId]);
    res.clearCookie(COOKIE, cookieOptions()).json({ ok: true });
  });
  r.get('/me', (req, res) => res.json({ account: req.user ? publicUser(req.user) : null }));
  r.get('/google/linked', requireUser, async (req, res) => {
    const linked = await one(db, 'SELECT google_sub IS NOT NULL AS linked FROM user_account WHERE id=$1', [
      req.user.id,
    ]);
    res.json({ linked: Boolean(linked?.linked) });
  });
  r.patch('/me', requireUser, async (req, res) => {
    const b = req.body || {};
    const name = text(b.name, 'Name', 100),
      mail = email(b.email),
      bio = text(b.bio, 'Bio', 500, false);
    try {
      await db.query('UPDATE user_account SET full_name=$1,email=$2,bio=$3,updated_at=now() WHERE id=$4', [
        name,
        mail,
        bio,
        req.user.id,
      ]);
      const user = await account(db, 'WHERE u.id=$1', [req.user.id]);
      res.json({ account: publicUser(user) });
    } catch (err) {
      if (err.code === '23505') fail(409, 'An account already uses this email.');
      throw err;
    }
  });
  return r;
}
export function userRoutes(db) {
  const r = Router();
  r.use(requireAdmin);
  r.get('/', async (_req, res) =>
    res.json({
      members: (await db.query(accountSQL + ' ORDER BY u.id')).rows.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: roleName(u.role),
        roles: u.roles,
      })),
    }),
  );
  r.patch('/:id/role', async (req, res) => {
    const target = id(req.params.id);
    const raw = req.body?.roles ?? [req.body?.role];
    if (!Array.isArray(raw) || !raw.length) fail(400, 'At least one role is required.');
    const roles = [
      ...new Set(
        raw.map((role) =>
          choice(
            role,
            ['Donor', 'Organizer', 'Admin', 'Volunteer', 'DONOR', 'ORGANIZER', 'ADMIN', 'VOLUNTEER'],
            'role',
          ).toUpperCase(),
        ),
      ),
    ];
    const user = await db.transaction(async (tx) => {
      await tx.query("SELECT id FROM role WHERE name='ADMIN' FOR UPDATE");
      const u = await one(tx, 'SELECT id FROM user_account WHERE id=$1 FOR UPDATE', [target]);
      if (!u) fail(404, 'Account not found.');
      const current = await account(tx, 'WHERE u.id=$1', [target]);
      if (current.roles.includes('ADMIN') && !roles.includes('ADMIN')) {
        const count = await one(
          tx,
          "SELECT count(*) AS n FROM user_role ur JOIN role r ON r.id=ur.role_id WHERE r.name='ADMIN'",
          [],
        );
        if (Number(count.n) <= 1)
          fail(403, 'This is the last administrator. Give the Admin role to another account first.');
      }
      await tx.query('DELETE FROM user_role WHERE user_id=$1', [target]);
      await tx.query('INSERT INTO user_role(user_id,role_id) SELECT $1,id FROM role WHERE name=ANY($2::text[])', [
        target,
        roles,
      ]);
      await audit(tx, req.user.id, 'assign_role', 'user', target, { roles });
      const updated = await account(tx, 'WHERE u.id=$1', [target]);
      return { id: updated.id, name: updated.name, email: updated.email, role: updated.role, roles: updated.roles };
    });
    res.json({ member: user });
  });
  return r;
}
export { publicUser };
