import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase, migrate } from '../src/db.js';
import { createModules } from '../src/container.js';
import { createApp } from '../src/app.js';

function cookieHeader(setCookieHeader) {
  return setCookieHeader ? setCookieHeader.split(';')[0] : '';
}
function sessionCookie(response) {
  const cookies = response.headers.getSetCookie();
  const match = cookies.find(cookie => cookie.startsWith('impacthub_session='));
  return cookieHeader(match);
}

test('Google OAuth sign-in flow: status, state validation, new account, existing email linking', async (t) => {
  const db = await openDatabase({ memory: true });
  t.after(() => db.close());
  await migrate(db);

  const mockProfiles = {
    'new-user-code': {
      sub: 'google-sub-1001',
      email: 'google.donor@example.com',
      emailVerified: true,
      name: 'Google Donor',
    },
    'existing-email-code': {
      sub: 'google-sub-2002',
      email: 'existing.donor@example.com',
      emailVerified: true,
      name: 'Existing User',
    },
    'unverified-code': {
      sub: 'google-sub-3003',
      email: 'unverified@example.com',
      emailVerified: false,
      name: 'Unverified User',
    },
  };

  let enabled = false;
  const googleClient = {
    isEnabled: () => enabled,
    resolveRedirectUri: () => 'http://127.0.0.1:3001/api/auth/google/callback',
    getAuthorizationUrl: ({ state, redirectUri }) =>
      `https://accounts.google.com/o/oauth2/v2/auth?state=${encodeURIComponent(state)}&redirect_uri=${encodeURIComponent(redirectUri)}`,
    verifyCode: async ({ code }) => {
      const profile = mockProfiles[code];
      if (!profile) throw new Error('Unknown authorization code');
      return profile;
    },
  };

  const modules = await createModules({ pool: db });
  modules.googleClient = googleClient;
  const server = createApp(modules).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const base = `http://127.0.0.1:${server.address().port}/api`;

  await t.test('status and redirect when Google OAuth is disabled', async () => {
    const statusRes = await fetch(`${base}/auth/google/status`);
    assert.equal(statusRes.status, 200);
    assert.deepEqual(await statusRes.json(), { enabled: false });

    const startRes = await fetch(`${base}/auth/google`, { redirect: 'manual' });
    assert.equal(startRes.status, 302);
    assert.match(startRes.headers.get('location') || '', /^\/login\?googleError=/);
  });

  enabled = true;

  await t.test('repeated status and OAuth requests do not share an IP-based quota', async () => {
    for (let i = 0; i < 35; i++) {
      assert.equal((await fetch(`${base}/auth/google/status`)).status, 200);
      assert.equal((await fetch(`${base}/auth/google`, { redirect: 'manual' })).status, 302);
    }
    assert.equal((await fetch(`${base}/auth/google`, { redirect: 'manual' })).status, 302);
  });

  await t.test('status returns true and rejects callback with invalid state', async () => {
    const statusRes = await fetch(`${base}/auth/google/status`);
    assert.equal(statusRes.status, 200);
    assert.deepEqual(await statusRes.json(), { enabled: true });

    const badCallback = await fetch(`${base}/auth/google/callback?code=new-user-code&state=tampered`, {
      redirect: 'manual',
    });
    assert.equal(badCallback.status, 302);
    assert.match(badCallback.headers.get('location') || '', /^\/login\?googleError=/);
  });

  await t.test('rejects unverified Google email', async () => {
    const startRes = await fetch(`${base}/auth/google`, { redirect: 'manual' });
    assert.equal(startRes.status, 302);
    const stateCookie = cookieHeader(startRes.headers.get('set-cookie'));
    const authUrl = new URL(startRes.headers.get('location'));
    const state = authUrl.searchParams.get('state');

    const cbRes = await fetch(
      `${base}/auth/google/callback?code=unverified-code&state=${encodeURIComponent(state)}`,
      { redirect: 'manual', headers: { Cookie: stateCookie } },
    );
    assert.equal(cbRes.status, 302);
    assert.match(cbRes.headers.get('location') || '', /verified/i);
  });

  await t.test('creates new Google user, establishes session, and logs in repeatedly', async () => {
    const startRes = await fetch(`${base}/auth/google`, { redirect: 'manual' });
    const stateCookie = cookieHeader(startRes.headers.get('set-cookie'));
    const state = new URL(startRes.headers.get('location')).searchParams.get('state');

    const cbRes = await fetch(
      `${base}/auth/google/callback?code=new-user-code&state=${encodeURIComponent(state)}`,
      { redirect: 'manual', headers: { Cookie: stateCookie } },
    );
    assert.equal(cbRes.status, 302);
    assert.equal(cbRes.headers.get('location'), '/campaigns');

    const loggedInCookie = sessionCookie(cbRes);
    assert.ok(loggedInCookie.startsWith('impacthub_session='));

    const meRes = await fetch(`${base}/auth/me`, { headers: { Cookie: loggedInCookie } });
    assert.equal(meRes.status, 200);
    const meBody = await meRes.json();
    assert.equal(meBody.account.email, 'google.donor@example.com');
    assert.equal(meBody.account.name, 'Google Donor');
    assert.deepEqual(meBody.account.roles, ['DONOR','ORGANIZER']);

    // Password login is rejected for a Google-only account without local password.
    const passLoginRes = await fetch(`${base}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'google.donor@example.com', password: 'AnyPassword123' }),
    });
    assert.equal(passLoginRes.status, 401);

    // Second Google sign-in reuses the same user row without duplicates.
    const start2 = await fetch(`${base}/auth/google`, { redirect: 'manual' });
    const stateCookie2 = cookieHeader(start2.headers.get('set-cookie'));
    const state2 = new URL(start2.headers.get('location')).searchParams.get('state');
    const cb2 = await fetch(
      `${base}/auth/google/callback?code=new-user-code&state=${encodeURIComponent(state2)}`,
      { redirect: 'manual', headers: { Cookie: stateCookie2 } },
    );
    assert.equal(cb2.status, 302);
    const count = await db.query('SELECT count(*) AS n FROM user_account WHERE lower(email) = $1', [
      'google.donor@example.com',
    ]);
    assert.equal(Number(count.rows[0].n), 1);
  });

  await t.test('returns to the requested page, also after a failed attempt, but never to another site', async () => {
    const signIn = async (next, code) => {
      const start = await fetch(`${base}/auth/google?next=${encodeURIComponent(next)}`, { redirect: 'manual' });
      const state = new URL(start.headers.get('location')).searchParams.get('state');
      const callback = await fetch(`${base}/auth/google/callback?${code}&state=${encodeURIComponent(state)}`, {
        redirect: 'manual',
        headers: { Cookie: cookieHeader(start.headers.get('set-cookie')) },
      });
      return callback.headers.get('location');
    };
    assert.equal(await signIn('/profile/edit', 'code=new-user-code'), '/profile/edit');
    assert.match(await signIn('/profile/edit', 'error=access_denied'), /^\/login\?googleError=[^&]+&next=%2Fprofile%2Fedit$/);
    assert.equal(await signIn('//evil.example', 'code=new-user-code'), '/campaigns');
    assert.match(await signIn('//evil.example', 'error=access_denied'), /^\/login\?googleError=[^&]+$/);
  });

  await t.test('requires an authenticated link flow for an existing password account', async () => {
    const regRes = await fetch(`${base}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Existing User',
        email: 'existing.donor@example.com',
        password: 'Password2026',
        confirmPassword: 'Password2026',
        terms: true,
      }),
    });
    assert.equal(regRes.status, 201);
    const regBody = await regRes.json();
    const registeredSession = cookieHeader(regRes.headers.get('set-cookie'));

    // Same email on Google is not sufficient to hijack an existing account.
    const startRes = await fetch(`${base}/auth/google`, { redirect: 'manual' });
    const stateCookie = cookieHeader(startRes.headers.get('set-cookie'));
    const state = new URL(startRes.headers.get('location')).searchParams.get('state');
    const cbRes = await fetch(
      `${base}/auth/google/callback?code=existing-email-code&state=${encodeURIComponent(state)}`,
      { redirect: 'manual', headers: { Cookie: stateCookie } },
    );
    assert.equal(cbRes.status, 302);
    assert.match(cbRes.headers.get('location') || '', /password/i);

    // The password-account holder can explicitly connect the same Google identity.
    const startLink = await fetch(`${base}/auth/google/link`, {
      redirect: 'manual', headers: { Cookie: registeredSession },
    });
    assert.equal(startLink.status, 302);
    const linkState = new URL(startLink.headers.get('location')).searchParams.get('state');
    const linkCookie = cookieHeader(startLink.headers.get('set-cookie'));
    const cancelled = await fetch(`${base}/auth/google/callback?error=access_denied&state=${encodeURIComponent(linkState)}`, {
      redirect: 'manual', headers: { Cookie: `${registeredSession}; ${linkCookie}` },
    });
    assert.match(cancelled.headers.get('location'), /^\/profile\?googleError=/);
    assert.equal((await (await fetch(`${base}/auth/me`, { headers: { Cookie: registeredSession } })).json()).account.id, regBody.account.id);
    const freshLink = await fetch(`${base}/auth/google/link`, { redirect: 'manual', headers: { Cookie: registeredSession } });
    const freshState = new URL(freshLink.headers.get('location')).searchParams.get('state');
    const freshCookie = cookieHeader(freshLink.headers.get('set-cookie'));
    const linkedRes = await fetch(
      `${base}/auth/google/callback?code=existing-email-code&state=${encodeURIComponent(freshState)}`,
      { redirect: 'manual', headers: { Cookie: `${registeredSession}; ${freshCookie}` } },
    );
    assert.equal(linkedRes.status, 302);
    assert.equal(linkedRes.headers.get('location'), '/profile');
    const linkedCookie = sessionCookie(linkedRes);

    const meRes = await fetch(`${base}/auth/me`, { headers: { Cookie: linkedCookie } });
    const meBody = await meRes.json();
    assert.equal(meBody.account.id, regBody.account.id);
    assert.equal(meBody.account.email, 'existing.donor@example.com');
    const linkedStatus = await fetch(`${base}/auth/google/linked`, { headers: { Cookie: linkedCookie } });
    assert.deepEqual(await linkedStatus.json(), { linked:true });
    for (let i = 0; i < 35; i++) assert.equal((await fetch(`${base}/auth/google/linked`, { headers: { Cookie: linkedCookie } })).status, 200);

    // Once linked, an ordinary Google sign-in reuses the original account.
    const startAgain = await fetch(`${base}/auth/google`, {redirect:'manual'});
    const stateAgain = new URL(startAgain.headers.get('location')).searchParams.get('state');
    const repeatLogin = await fetch(
      `${base}/auth/google/callback?code=existing-email-code&state=${encodeURIComponent(stateAgain)}`,
      {redirect:'manual',headers:{Cookie:cookieHeader(startAgain.headers.get('set-cookie'))}},
    );
    assert.equal(repeatLogin.headers.get('location'),'/campaigns');
  });
});
