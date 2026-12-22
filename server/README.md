# ImpactHub integrated backend

Use Node.js 24 and npm. Commands below are run from the repository root. They use `npm.cmd` for Windows PowerShell; on macOS and Linux, use `npm`.

## Local setup (fresh isolated data)

In terminal 1:

~~~powershell
cd server
npm.cmd ci
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run dev
~~~

Default API: http://localhost:3002/api/health. Without DATABASE_URL, local PGlite persists under the ignored server/.data directory. Do not use the same embedded data directory from two running processes. Seed only a fresh development database, never a production database.

In terminal 2:

~~~powershell
cd demo-ui
npm.cmd ci
npm.cmd run dev -- --port 3001
~~~

Open http://localhost:3001. Seed accounts: admin@impacthub.test, organizer@impacthub.test, donor@impacthub.test. The local demo password is Demo@2026 unless SEED_PASSWORD was supplied before seeding. The seed accounts have the appropriate roles. Other users can register and have their role assigned by an admin.

If using different ports, configure IMPACTHUB_API_URL in the frontend and PORT, PUBLIC_API_URL, CLIENT_ORIGIN in the backend. Rebuild the Next frontend after changing its API rewrite. Do not stop unrelated processes occupying a port.

Optional local VNPay simulator (terminal 3, from server):

~~~powershell
npm.cmd run sandbox:payments
~~~

The simulator defaults to port 4242. Its return URL is the Next application on 3001; IPN targets the API on 3002. Change the two URLs if using alternate ports or the Vite client. No real payment gateway is used.

## Database and API

See [database setup and schema reference](../database/README.md) for PostgreSQL creation, environment configuration, migrations, demo seed data and verification.

The canonical schema uses UUID user_account, user_role, campaign, post, donation, wallet and sandbox_payment_session tables. Cookie sessions, audit_events, post review metadata and campaign category are added in migration 0005. Existing source migrations from campaign/forum/donation are retained. Legacy numeric migrations are retained as reference only under docs/integration/original-auth-approval and must not be executed alongside the canonical schema.

The native campaign, forum and donation REST controllers are retained. Next.js uses /api/web/bootstrap and /api/web/campaigns or /api/web/posts for its UI-shaped data and mutations, backed by the same services. Account routes are /api/auth/register, /login, /me, /logout (under /api/auth), and /api/users for administrative role assignment. Native donation routes use the original UUID/idempotency contract. Login also returns the original bearer token shape for the Vite client.

## Google Sign-In (optional)

1. In [Google Cloud Console](https://console.cloud.google.com/apis/credentials), select/create a project. Configure **Google Auth Platform > Branding/Audience**, set the audience to External (for public use), and add your own Google email under **Test users** while the app is in testing.
2. Create an **OAuth client ID** with application type **Web application**. Add the website origin under Authorized JavaScript origins, e.g. `http://127.0.0.1:3001`, and add **exactly** `http://127.0.0.1:3001/api/auth/google/callback` under Authorized redirect URIs. `localhost` and `127.0.0.1` are different hostnames; use the same one in your browser and config. For public deployment use the actual HTTPS frontend URL.
3. Copy `server/.env.example` to `server/.env` (if not already present) and set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_REDIRECT_URI` to the credentials and redirect URL above. Keep the client secret private. The callback URL is the **Next.js frontend** `/api` proxy URL on port 3001, **not** the internal Express port 3002.
4. Run `npm.cmd run db:migrate` in `server/`, start the API with `npm.cmd run dev`, and start Next.js from `demo-ui/` with `npm.cmd run dev`. Visit `http://127.0.0.1:3001/login`, then select **Sign in with Google**. You can verify whether the integration is configured at `/api/auth/google/status`.

New Google users receive a regular ImpactHub session and both Donor and Organizer roles (BR-20); repeated Google sign-ins use the same Google ID (`sub`). An existing email/password user must first sign in with their password, open **Profile**, and click **Connect Google account**. Only the matching verified Google email can be linked; an unauthenticated Google login will not silently take over or merge an existing account. Existing passwords remain usable. OAuth state is checked and expired at callback. If the OAuth consent screen remains in testing, only added test accounts can use it.

For alternate development ports, update both `GOOGLE_REDIRECT_URI` and the Google Cloud authorized redirect URI before retrying. The Next.js API rewrite is configured in `demo-ui/next.config.ts`; `IMPACTHUB_API_URL` must point to the Express server (default `http://127.0.0.1:3002`). For production use HTTPS and set `COOKIE_SECURE=true`, `NODE_ENV=production`, `CLIENT_ORIGIN` and an appropriate `JWT_SECRET`.

Production requires DATABASE_URL, HTTPS, explicit allowed frontend origins, and a JWT_SECRET of at least 32 characters. Configure Cloudinary for non-local image storage. Never commit secrets. Existing previously populated databases are not automatically converted from the conflicting numeric schema; prepare and verify a dedicated migration plan and backups first.

## Verification

~~~powershell
cd server
npm.cmd run lint
npm.cmd test
cd ../demo-ui
npm.cmd run lint
npm.cmd run build
cd ../client
npm.cmd run lint
npm.cmd run build
~~~

`npm run lint` runs a JavaScript syntax check and ESLint (`eslint.config.js`).

The suite includes original campaign/donation unit tests and integrated-workflows.test.js with isolated PGlite. Native PostgreSQL integration suites additionally require dedicated TEST_DATABASE_URL and DONATION_TEST_DATABASE_URL. The first suite resets its test database public schema. Never use a real or shared database URL for these tests.

Browser smoke test (from repository root, after Next build, API port 3002 and frontend port 33101 must be free):

~~~powershell
$env:CLIENT_ORIGIN='http://127.0.0.1:33101'
node scripts/integration-browser-smoke.mjs
~~~

This launches an isolated in-memory API and the built Next app, uses the installed Edge or Chrome browser, and closes the processes it starts. See docs/integration/INTEGRATION.md for actual test results and limitations.

## QA corrections

Bearer tokens issued by login are now tied to revocable sessions (legacy tokens require a new login). See [QA correction and regression report](../docs/integration/QA_FIX_REPORT.md) for the nine fixes and reproduction commands.

Google OAuth endpoints do not use the shared IP-based application limiter; password login and registration retain their existing limits. Production ingress should provide abuse protection appropriate to its deployment.

## Manual testing data

For named local accounts in every role and seven illustrated campaigns, see [manual testing](../docs/manual-testing.md). Run npm.cmd run db:seed:manual from server/ with the PGlite API stopped. This additive seed preserves existing passwords, balances and campaign edits.

## Demo wallet funding

Run `npm run sandbox:payments` alongside the API to enable VNPay donations and wallet top-ups locally. The API applies migration `0007_wallet_top_up.sql` at startup. See [the manual walkthrough](../docs/manual-testing.md#top-up-the-demo-wallet) for UI steps and port configuration.

- `POST /api/donations/wallet/top-ups`: DONOR only, body `{ "donationId": "<new UUID>", "amount": "100000" }`; returns the pending gateway session. Reuse the UUID when retrying the same request.
- `GET /api/donations/wallet/top-ups?page=1&pageSize=5`: the signed-in donor's top-up history.
- `GET /api/donations/sandbox/:id`: owner-only status. Browser return parameters cannot credit money.
- `POST /api/donations/sandbox/:id/simulate`: hosted simulator only (`PAY_SANDBOX_HOSTED=true`), owner only, body `{ "outcome": "success" }` (or `declined`, `cancelled`). In hosted mode the API refuses direct IPN requests.

Top-ups share the existing verified VNPay IPN endpoint. A successful callback locks the session and wallet, credits the balance and records settlement in one transaction. Duplicate callbacks do not credit twice. Declined payments do not credit funds. A top-up has purpose `WALLET_TOP_UP`, no campaign and no donation record; existing campaign checkout retains purpose `DONATION`.

## Forum examples

With the local API running, use `npm run db:seed:forum` to add six illustrated English forum posts through the normal submission and admin review APIs. Manual fixture accounts must already exist. The script skips existing author/title matches and keeps account credentials and wallet balances intact. See [manual testing](../docs/manual-testing.md#forum-demo-posts) and [image sources](../demo-ui/public/photos/forum/CREDITS.md).
