// Checks that Google accepts the sign-in request of a deployed web app. It never signs in and needs no keys.
// Usage: node scripts/check-google-login.mjs https://impacthub-khoa-web.vercel.app
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const GOOGLE = 'https://accounts.google.com';

/** Google puts the error name, e.g. redirect_uri_mismatch, inside the base64 "authError" parameter. */
function googleErrorName(url) {
  const text = Buffer.from(url.searchParams.get('authError') || '', 'base64').toString('latin1');
  return /[a-z]+(?:_[a-z]+)+/.exec(text)?.[0] || 'unknown error';
}

/** Returns { status, detail }; status is accepted, disabled, rejected or unknown. */
export async function checkGoogleLogin(webOrigin, fetchImpl = fetch) {
  const signal = () => AbortSignal.timeout(30000);
  const start = await fetchImpl(new URL('/api/auth/google', webOrigin), { redirect: 'manual', signal: signal() });
  const location = start.headers.get('location');
  if (!location) return { status: 'unknown', detail: 'The API answered HTTP ' + start.status + ' without a redirect.' };
  const authUrl = new URL(location, webOrigin);
  if (authUrl.origin !== GOOGLE) return { status: 'disabled', detail: 'The API does not redirect to Google. Are the Google keys set?' };

  const callback = authUrl.searchParams.get('redirect_uri');
  const answer = await fetchImpl(authUrl, { signal: signal() });
  const page = new URL(answer.url);
  if (page.pathname.startsWith('/signin/oauth/error')) {
    return { status: 'rejected', detail: googleErrorName(page) + '. Callback sent to Google: ' + callback };
  }
  if (answer.ok && page.origin === GOOGLE && page.pathname.includes('/signin/')) return { status: 'accepted', detail: callback };
  return { status: 'unknown', detail: 'Google answered HTTP ' + answer.status + ' at ' + page.origin + page.pathname };
}

/** Prints the result. Returns false when Google sign-in is enabled but was not confirmed to work. */
export async function reportGoogleLogin(webOrigin) {
  const { status, detail } = await checkGoogleLogin(webOrigin).catch(error => ({ status: 'unknown', detail: error.message }));
  console.log('Google sign-in ' + status.toUpperCase() + ': ' + detail);
  if (status === 'rejected') {
    console.log('For redirect_uri_mismatch, add this callback to "Authorized redirect URIs" of the OAuth client in Google Cloud.');
  }
  return status === 'accepted' || status === 'disabled';
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) throw new Error('Usage: node scripts/check-google-login.mjs <web origin>');
  if (!(await reportGoogleLogin(process.argv[2]))) process.exitCode = 1;
}
