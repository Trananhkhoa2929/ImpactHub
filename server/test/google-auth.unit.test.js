import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGoogleOAuthClient } from '../src/google-auth.js';
const redirectUri = 'http://localhost:3001/api/auth/google/callback';
const profile = { aud: 'client', iss: 'https://accounts.google.com', sub: '123', email: 'a@example.com', email_verified: 'true', name: 'Test' };
function client(overrides = {}, token = { access_token: 'access', id_token: 'id' }) {
  return createGoogleOAuthClient({ clientId: 'client', clientSecret: 'secret', redirectUri, fetchImpl: async (url, options) => {
    if (url.endsWith('/token')) {
      assert.equal(options.method, 'POST');
      assert.equal(options.body.get('code'), 'code');
      assert.equal(options.body.get('client_id'), 'client');
      assert.equal(options.body.get('client_secret'), 'secret');
      assert.equal(options.body.get('redirect_uri'), redirectUri);
      assert.equal(options.body.get('grant_type'), 'authorization_code');
      return Response.json(token);
    }
    assert.equal(url, 'https://oauth2.googleapis.com/tokeninfo?id_token=id');
    return Response.json({ ...profile, ...overrides });
  }});
}
const verify = c => c.verifyCode({ code: 'code', redirectUri });
test('Google exchanges authorization code and validates identity', async () => {
  assert.deepEqual(await verify(client()), { sub: '123', email: 'a@example.com', emailVerified: true, name: 'Test' });
});
test('Google rejects wrong audience and issuer', async () => {
  await assert.rejects(verify(client({ aud: 'other' })), /verification failed/);
  await assert.rejects(verify(client({ iss: 'https://evil.example' })), /verification failed/);
});
test('Google rejects missing ID token and failed exchange', async () => {
  await assert.rejects(verify(client({}, { access_token: 'access' })), /Missing Google ID token/);
  await assert.rejects(verify(client({}, {})), /token exchange/);
});
