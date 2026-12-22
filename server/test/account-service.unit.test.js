import assert from 'node:assert/strict';
import { test } from 'node:test';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { AuthService } from '../src/services/AuthService.js';
import { PasswordHasher } from '../src/services/PasswordHasher.js';
import { TokenService } from '../src/services/TokenService.js';
import { AuthMiddleware } from '../src/middleware/AuthMiddleware.js';
import { email, password, text, choice } from '../src/validation.js';

const uid = '11111111-1111-4111-8111-111111111111';
const sid = '22222222-2222-4222-8222-222222222222';
const secret = 'account-unit-test-secret-only-not-production';
const user = { id: uid, fullName: 'Test Account', email: 'a@impacthub.test', passwordHash: 'hash' };
const status = expected => error => error.status === expected;
function fixture(overrides = {}) {
  const calls = [];
  const service = new AuthService({
    userRepository: {
      findByEmail: async value => { calls.push(['email', value]); return user; },
      findRoles: async id => { calls.push(['roles', id]); return ['DONOR']; },
      ...overrides.userRepository,
    },
    passwordHasher: { matches: async (plain, hash) => { calls.push(['matches', plain, hash]); return true; }, ...overrides.passwordHasher },
    tokenService: { issue: async value => { calls.push(['issue', value.id]); return 'test-token'; } },
  });
  return { service, calls };
}
test('UC-01 TC-F01-03 email is normalized and malformed values are rejected', () => {
  assert.equal(email('  Test@ImpactHub.Test  '), 'test@impacthub.test');
  for (const value of ['', 'invalid', 'x@', '@test.com', 'a b@test.com', null]) assert.throws(() => email(value), status(400));
});
test('UC-01 TC-F01-04 password length boundary 7/8/9', () => {
  assert.throws(() => password('Abc1234'), status(400));
  assert.equal(password('Abc12345'), 'Abc12345');
  assert.equal(password('Abc123456'), 'Abc123456');
});
test('UC-01 TC-F01-05 digit and bcrypt byte limit', () => {
  assert.throws(() => password('abcdefgh'), status(400));
  assert.equal(password('abcdefg1'), 'abcdefg1');
  assert.throws(() => password('a'.repeat(72) + '1'), status(400));
  assert.throws(() => password(null), status(400));
});
test('UC-01 TC-F01-28 name length and whitespace boundaries', () => {
  for (const n of [1, 99, 100]) assert.equal(text('x'.repeat(n), 'Name', 100).length, n);
  for (const value of ['', '   ', 'x'.repeat(101), 'x\0y']) assert.throws(() => text(value, 'Name', 100), status(400));
});
test('UC-03 TC-F01-29 optional bio validation and Unicode-independent ASCII boundaries', () => {
  for (const n of [0, 1, 499, 500]) assert.equal(text('x'.repeat(n), 'Bio', 500, false).length, n);
  assert.equal(text(null, 'Bio', 500, false), '');
  assert.throws(() => text('x'.repeat(501), 'Bio', 500, false), status(400));
});
test('UC-02 TC-F01-08 AuthService issues token only after valid credentials', async () => {
  const { service, calls } = fixture();
  assert.deepEqual(await service.login('  a@impacthub.test ', 'correct'), { token: 'test-token', user: { id: uid, email: user.email, fullName: user.fullName, roles: ['DONOR'] } });
  assert.deepEqual(calls, [['email', user.email], ['matches', 'correct', 'hash'], ['roles', uid], ['issue', uid]]);
});
test('UC-02 TC-F01-09 missing or non-string credentials stop before repository access', async () => {
  const { service, calls } = fixture();
  for (const [mail, pass] of [['', 'x'], [' ', 'x'], [null, 'x'], ['x', ''], ['x', null]]) await assert.rejects(service.login(mail, pass), status(401));
  assert.equal(calls.length, 0);
});
test('UC-02 TC-F01-10 unknown account, missing hash and wrong password issue no token', async () => {
  for (const overrides of [{ userRepository: { findByEmail: async () => null } }, { userRepository: { findByEmail: async () => ({ ...user, passwordHash: null }) } }, { passwordHasher: { matches: async () => false } }]) {
    const { service, calls } = fixture(overrides);
    await assert.rejects(service.login(user.email, 'wrong'), status(401));
    assert.equal(calls.some(call => call[0] === 'issue'), false);
  }
});
test('UC-01 TC-F01-26 bcrypt default work factor 12, correct and incorrect comparisons', async () => {
  const hasher = new PasswordHasher();
  const hash = await hasher.hash('AccountTest12');
  assert.equal(bcrypt.getRounds(hash), 12);
  assert.notEqual(hash, 'AccountTest12');
  assert.equal(await hasher.matches('AccountTest12', hash), true);
  assert.equal(await hasher.matches('WrongPassword', hash), false);
});
test('UC-02 TC-F01-25 issued bearer JWT is exactly 2 hours', async () => {
  const calls = [];
  const tokens = new TokenService({ secret, expiresIn: '2h', db: { query: async (...args) => { calls.push(args); return { rows: [{ id: sid }] }; } } });
  const token = await tokens.issue(user, sid);
  const claims = jwt.decode(token);
  assert.equal(claims.exp - claims.iat, 7200);
  assert.deepEqual(await tokens.verify(token), { userId: uid, sessionId: sid });
  assert.equal(calls.length, 1);
  const newToken = await tokens.issue(user);
  assert.equal(jwt.decode(newToken).exp - jwt.decode(newToken).iat, 7200);
  assert.match(calls[1][0], /INSERT INTO sessions/);
});
test('UC-02 TC-F01-25 expiry at the exact second and 1 second after', async t => {
  const now = 1893456000;
  t.mock.method(Date, 'now', () => now * 1000);
  const tokens = new TokenService({ secret, expiresIn: '2h', db: { query: async () => ({ rows: [{ id: sid }] }) } });
  const token = jwt.sign({ sub: uid, sid, iat: now - 7199 }, secret, { algorithm: 'HS256', expiresIn: '2h', audience: 'impacthub-api', issuer: 'impacthub' });
  assert.equal((await tokens.verify(token)).userId, uid);
  t.mock.method(Date, 'now', () => (now + 1) * 1000);
  await assert.rejects(tokens.verify(token), /jwt expired/);
  t.mock.method(Date, 'now', () => (now + 2) * 1000);
  await assert.rejects(tokens.verify(token), /jwt expired/);
});
test('UC-02 TC-F01-32 invalid token, invalid claims and revoked session are refused', async () => {
  const tokens = new TokenService({ secret, expiresIn: '2h', db: { query: async () => ({ rows: [] }) } });
  await assert.rejects(tokens.verify('invalid'));
  const bad = jwt.sign({ sub: 'bad', sid }, secret, { audience: 'impacthub-api', issuer: 'impacthub', expiresIn: '2h' });
  await assert.rejects(tokens.verify(bad), /Invalid session/);
  await assert.rejects(tokens.verify(await tokens.issue(user, sid)), /Session ended/);
});
test('UC-02 TC-F01-12 current role permission uses repository, not stale claims', async () => {
  const req = { user: { id: uid, roles: ['ADMIN'] } };
  let roles = ['DONOR'];
  const middleware = new AuthMiddleware({ userRepository: { findRoles: async () => roles } });
  let error;
  await middleware.requireRole('ADMIN')(req, {}, value => { error = value; });
  assert.equal(error.status, 403);
  roles = ['DONOR', 'ADMIN'];
  await middleware.requireRole('ADMIN')(req, {}, value => { error = value; });
  assert.equal(error, undefined);
  assert.deepEqual(req.user.roles, roles);
  await middleware.requireRole('ORGANIZER')(req, {}, value => { error = value; });
  assert.equal(error.status, 403);
});
test('UC-02 TC-F01-32 authenticate denies guests and permits authenticated user', () => {
  const middleware = new AuthMiddleware({});
  let error;
  middleware.authenticate({}, {}, value => { error = value; });
  assert.equal(error.status, 401);
  middleware.authenticate({ user: { id: uid } }, {}, value => { error = value; });
  assert.equal(error, undefined);
  middleware.optional({}, {}, value => { error = value; });
  assert.equal(error, undefined);
});
test('UC-15 TC-F01-34 role choice accepts only declared values', () => {
  assert.equal(choice('ADMIN', ['DONOR','ADMIN','ORGANIZER','VOLUNTEER'], 'role'), 'ADMIN');
  assert.throws(() => choice('SUPERADMIN', ['DONOR','ADMIN','ORGANIZER','VOLUNTEER'], 'role'), status(400));
});
