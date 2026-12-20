/** Builds Google OAuth URLs and exchanges authorization codes for verified Google profiles. */
export function createGoogleOAuthClient({
  clientId = process.env.GOOGLE_CLIENT_ID || '',
  clientSecret = process.env.GOOGLE_CLIENT_SECRET || '',
  redirectUri = process.env.GOOGLE_REDIRECT_URI || '',
  fetchImpl = fetch,
} = {}) {
  const cleanId = clientId.trim();
  const cleanSecret = clientSecret.trim();
  const cleanRedirect = redirectUri.trim();

  return {
    isEnabled() {
      return Boolean(cleanId && cleanSecret && cleanRedirect);
    },

    resolveRedirectUri() {
      // Use only the trusted, explicitly configured public redirect URI.
      // Host/X-Forwarded-* headers must not influence an OAuth redirect URI.
      return cleanRedirect;
    },

    getAuthorizationUrl({ state, redirectUri: callbackUri }) {
      const params = new URLSearchParams({
        client_id: cleanId,
        redirect_uri: callbackUri,
        response_type: 'code',
        scope: 'openid email profile',
        state,
        prompt: 'select_account',
      });
      return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
    },

    async verifyCode({ code, redirectUri: callbackUri }) {
      const tokenRes = await fetchImpl('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: cleanId,
          client_secret: cleanSecret,
          redirect_uri: callbackUri,
          grant_type: 'authorization_code',
        }),
      });
      const tokenData = await tokenRes.json().catch(() => null);
      if (!tokenRes.ok || !tokenData?.access_token) {
        throw new Error(tokenData?.error_description || 'Could not complete Google token exchange.');
      }

      // The ID token is bound to this OAuth client, not merely to a bearer token.
      if (!tokenData.id_token) throw new Error('Missing Google ID token.');
      const infoRes = await fetchImpl(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(tokenData.id_token)}`,
      );
      const profile = await infoRes.json().catch(() => null);
      if (!infoRes.ok || !profile || profile.aud !== cleanId ||
          !['accounts.google.com', 'https://accounts.google.com'].includes(profile.iss)) {
        throw new Error('Google ID token verification failed.');
      }
      return {
        sub: String(profile.sub || ''),
        email: String(profile.email || ''),
        emailVerified: profile.email_verified === true || profile.email_verified === 'true',
        name: String(profile.name || ''),
      };
    },
  };
}
