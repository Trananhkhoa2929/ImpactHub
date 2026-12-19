# ImpactHub integrated backend

Use Node.js 24 and npm. Commands below are run from the repository root on Windows.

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

The suite includes original campaign/donation unit tests and integrated-workflows.test.js with isolated PGlite. Native PostgreSQL integration suites additionally require dedicated TEST_DATABASE_URL and DONATION_TEST_DATABASE_URL. The first suite resets its test database public schema. Never use a real or shared database URL for these tests.

Browser smoke test (from repository root, after Next build, API port 3002 and frontend port 33101 must be free):

~~~powershell
$env:CLIENT_ORIGIN='http://127.0.0.1:33101'
node scripts/integration-browser-smoke.mjs
~~~

This launches an isolated in-memory API and the built Next app, uses the installed Edge or Chrome browser, and closes the processes it starts. See docs/integration/INTEGRATION.md for actual test results and limitations.

## QA corrections

Bearer tokens issued by login are now tied to revocable sessions (legacy tokens require a new login). See [QA correction and regression report](../docs/integration/QA_FIX_REPORT.md) for the nine fixes and reproduction commands.
