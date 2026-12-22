import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkGoogleLogin } from '../../scripts/check-google-login.mjs';

const WEB = 'https://web.example.com';
const CALLBACK = WEB + '/api/auth/google/callback';
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth?redirect_uri=' + encodeURIComponent(CALLBACK);

/** Fakes the redirect of our API, then the page on which Google ends. */
const fakeFetch = (location, googlePage) => async url =>
  String(url).startsWith(WEB)
    ? { status: location ? 302 : 502, headers: new Headers(location ? { location } : {}) }
    : { ok: true, status: 200, url: googlePage };

test('Google login check accepts the Google sign-in page', async () => {
  const result = await checkGoogleLogin(WEB, fakeFetch(AUTH_URL, 'https://accounts.google.com/v3/signin/identifier?x=1'));
  assert.deepEqual(result, { status: 'accepted', detail: CALLBACK });
});

test('Google login check reports an unregistered callback although Google answers HTTP 200', async () => {
  const authError = Buffer.from('\n\x15redirect_uri_mismatch\x12\x83\x02More text').toString('base64');
  const page = 'https://accounts.google.com/signin/oauth/error?authError=' + encodeURIComponent(authError);
  const result = await checkGoogleLogin(WEB, fakeFetch(AUTH_URL, page));
  assert.equal(result.status, 'rejected');
  assert.match(result.detail, /^redirect_uri_mismatch\. /);
  assert.ok(result.detail.endsWith(CALLBACK));
});

test('Google login check separates disabled sign-in from an unexpected answer', async () => {
  assert.equal((await checkGoogleLogin(WEB, fakeFetch('/login?googleError=unavailable'))).status, 'disabled');
  assert.equal((await checkGoogleLogin(WEB, fakeFetch(null))).status, 'unknown');
  assert.equal((await checkGoogleLogin(WEB, fakeFetch(AUTH_URL, 'https://accounts.google.com/other'))).status, 'unknown');
});
