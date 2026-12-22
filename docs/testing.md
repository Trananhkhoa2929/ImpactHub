# Testing ImpactHub

Use **Node.js 24** (see `.nvmrc`). Run the commands below from the repository root unless a different directory is shown. The application under test is `demo-ui/` + `server/`; `client/` is the retained Vite client.

## Install once

```powershell
cd server
npm ci
Copy-Item .env.test.example .env.test
cd ../demo-ui
npm ci
npm run test:e2e:install
cd ..
```

On Linux CI, install browser OS dependencies with `npx playwright install --with-deps chromium` in `demo-ui/`. If Chromium cannot be downloaded locally, an installed Edge or Chrome can be used: set `$env:PLAYWRIGHT_CHANNEL='msedge'` or `'chrome'` before `npm run test:e2e`. Unset it afterwards with `Remove-Item Env:PLAYWRIGHT_CHANNEL`.

## Commands and reports

| Directory | Command | What runs |
| --- | --- | --- |
| `server/` | `npm run test:unit` | Pure domain/service/adapter unit tests, no database required |
| `server/` | `npm run test:integration` | HTTP API + migrations + fresh in-memory PGlite; no PostgreSQL installation required |
| `server/` | `npm run test:integration:postgres` | Native PostgreSQL transaction, concurrency and rollback suites; requires both test URLs |
| `server/` | `npm test` | Unit + PGlite integration; also PostgreSQL when both URLs are configured |
| `server/` | `npm run test:coverage` | The same selection as `npm test`, with statement/branch/function/line coverage |
| `demo-ui/` | `npm run test:e2e` | Playwright browser tests; automatically starts dedicated API and Next.js development servers |
| `demo-ui/` | `npx playwright test e2e/hosted-sandbox.spec.ts` with `IMPACTHUB_E2E_HOSTED_SANDBOX=1` | Hosted payment simulator flow; without this variable the spec is skipped |
| `demo-ui/` | `npm run test:e2e:ui` | Interactive Playwright test runner |
| `demo-ui/` | `npm run test:e2e:report` | Open the previous HTML browser report |

No command requires deployment. PostgreSQL tests are a separate suite: a passing PGlite run does **not** establish native PostgreSQL concurrency correctness. `npm test` prints when PostgreSQL is not selected; use the explicit PostgreSQL command to require it rather than silently skipping it.

Coverage files are generated in `server/coverage/`:

- `index.html`: browsable report; inspect the Statements and Branches columns.
- `lcov.info`: machine-readable coverage for CI integrations.
- `coverage-summary.json`: exact statement/branch totals for reporting.

Coverage includes all backend source files (including unexecuted files), except the process entry point `src/server.js`. For the PA5 business logic figures, inspect `src/domain/`, `src/services/` and business services under `src/modules/`; do not present whole-backend totals as a business-layer measurement. No arbitrary coverage threshold is imposed here: use the team's PA4 exit criteria. A coverage run includes integration tests and is not a unit-only measurement.

## Database isolation and backend handoff

Unit tests need no database. Local integration tests and Playwright explicitly use `openDatabase({ memory: true })`, apply the existing canonical migrations from `database/migrations/`, and discard their data on shutdown. They never use `server/.data` or development `.env`. No schema or shared seed changes are needed for this infrastructure.

For native PostgreSQL, ask the backend/database owner to create **two disposable local databases** and provide a test-only role with permission to create/drop schemas and apply the existing migrations. For example, database names can be `impacthub_test` and `impacthub_donation_test`. This task does not provision or change your PostgreSQL service.

Copy `server/.env.test.example` to `server/.env.test`, uncomment and fill both URLs, then run:

```powershell
cd server
npm run test:integration:postgres
```

`TEST_DATABASE_URL` is used by campaign tests, which **DROP SCHEMA public CASCADE** and recreate it. `DONATION_TEST_DATABASE_URL` is used by donation tests, which create/drop a unique schema. Keep these two databases separate so parallel suites cannot interfere. They must contain no data you want to keep.

The runner rejects remote hosts, database names without a separate `test` segment, names containing `dev`/`production`, a shared database between the two suites, and a URL pointing at inherited `DATABASE_URL`. It also clears `DATABASE_URL`, disables Cloudinary and sets test-only configuration in the child process. A database name is a guardrail, not proof of isolation: the DB owner must verify the supplied databases are disposable. Run native tests through the npm scripts, not `node --test` directly, to retain these guards.

The runner reads only `.env.test`, not `.env`. Shell environment variables take precedence. Do not put real credentials in tracked files. Fresh fixtures are created by each suite; do not run development `db:seed` on a test database. The existing PostgreSQL suites apply migrations and create their own users/campaigns.

## Add backend tests

Keep the existing `server/test/` directory; do not create a second `server/tests/` tree. New tests can live in subfolders and are discovered recursively:

```text
server/test/<module>/<name>.unit.test.js
server/test/<module>/<name>.integration.test.js
server/test/<module>/<name>.postgres.test.js
```

- Unit: use `node:test` and `node:assert/strict`; mock the repository/external adapter when needed. Reusable examples: `test/campaign.test.js` (domain transitions), `test/donation.test.js` (validation).
- Local integration: use the real app/services plus a fresh `openDatabase({ memory: true })`, then `migrate(db)`. Bind HTTP to port `0` and register `t.after` cleanup for the server and database. Example: `test/integrated-workflows.test.js`.
- Native PostgreSQL: use the matching dedicated test URL and test-owned fixtures/cleanup. Examples: `test/campaign-api.integration.test.js` and `test/donation-api.integration.test.js`.

Legacy filenames are explicitly mapped in `scripts/run-tests.js`; their locations and imports remain unchanged. New test files must use a suffix above, so tests cannot be accidentally excluded or assigned to the wrong suite. Test helpers should not end in `.test.js`.

Example unit test:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Campaign, CampaignStatus } from '../../src/domain/Campaign.js';

test('a title-only campaign starts as a draft', () => {
  const campaign = Campaign.create('organizer-id', { title: 'School supplies' });
  assert.equal(campaign.status, CampaignStatus.DRAFT);
});
```

Save that example under `server/test/campaign/create.unit.test.js` to match its import path. Do not depend on another test's execution order or the current wall-clock date.

## Add browser tests while UI is in progress

`demo-ui/playwright.config.ts` uses Playwright Test on Chromium and discovers `demo-ui/e2e/**/*.spec.ts`. The existing `playwright-core` dependency and legacy scripts under `scripts/` remain available. Playwright Test supplies discovery, assertions, automatic web-server lifecycle and reports around that existing browser tooling.

The runner starts a dedicated API at `127.0.0.1:34102` and Next.js at `127.0.0.1:34101`, with `IMPACTHUB_API_URL` pointing at that API. Ports 34101, 34102 and 34103 (the local payment simulator) must be free. It refuses to reuse an existing server. The API uses a fresh in-memory database and a fake image storage adapter; live Cloudinary and real payments are outside these scenarios. A real local `pay-sandbox` instance handles simulated VNPay checkout and IPN delivery. The runner uses `.next-playwright/`, separate from the development UI output.

`e2e/auth.spec.ts` provides two reference scenarios: a successful login and a rejected wrong password. Accounts have unique emails and are created through the real API. Each browser context starts with fresh cookies; fixtures use the request context, not a shared developer account.

Add `<module>.spec.ts`, import `test`/`expect` from `@playwright/test`, and prefer accessible labels/roles. Create fixtures through the isolated API, avoid fixed waits, and assert the observable result. Add stable UI scenarios as screens become ready; these two authentication examples alone do **not** satisfy PA5's separate requirement of 2 use cases x 2 scenarios.

```powershell
cd demo-ui
npm run test:e2e -- e2e/auth.spec.ts
npm run test:e2e -- --headed
```

Reports: `demo-ui/playwright-report/index.html`, `demo-ui/test-results/junit.xml`. Failed tests also retain trace/video/screenshots under `test-results/`. View a trace with `npx playwright show-trace <trace.zip>`. These artifacts and coverage are ignored by Git.

## CI handoff

The CI owner can use **`cd server` then `npm ci` and `npm run test:unit`** for the unit job. CI uses Node from `.nvmrc` (24) for server and web jobs, runs the server lint, the unit suite and the isolated PGlite integration suite, and runs web lint/build on pushes and pull requests targeting `main` and `feature-integration`. The existing `npm test` command remains supported and includes local integration tests.

Optional subsequent jobs: run `npm run test:coverage` and upload `server/coverage/`; provision the isolated PostgreSQL databases before `npm run test:integration:postgres`; install dependencies in **both** `server/` and `demo-ui/`, install Chromium with OS dependencies, then run `npm run test:e2e` in `demo-ui/` and upload `playwright-report/` + `test-results/` even on failure. Keep the existing frontend lint/build job. The frontend UI need not be complete to run the sample authentication scenarios.

For PA5 evidence, record the commit, command, suite/environment, actual passed/failed/skipped counts, coverage and any defect links. Keep unit/integration/E2E counts separate. Confirm the PA4 exit criteria against actual results, not the presence of this infrastructure.

References: [Playwright webServer](https://playwright.dev/docs/test-webserver), [c8 coverage](https://github.com/bcoe/c8).

## Campaign approval and donation through the browser

From `demo-ui/`, run the complete scenario in a visible browser:

```powershell
npm.cmd run test:e2e:donation
```

To use an installed Edge browser instead of downloaded Chromium:

```powershell
$env:PLAYWRIGHT_CHANNEL = 'msedge'
npm.cmd run test:e2e:donation
```

The scenario is `e2e/campaign-donation.spec.ts`. The isolated API creates one bootstrap administrator in its in-memory database. Ordinary reviewer, organizer and donor accounts are registered through the API as test fixtures. All workflow actions use the real UI: the bootstrap administrator grants Admin to the reviewer through Manage users, the organizer submits a campaign, the reviewer approves it, and the donor finds it and contributes 100,000 VND through the demo wallet. The test verifies the 10,000 VND minimum, persisted approval, exactly one donation history entry, the donor's 2,400,000 VND remaining balance, the organizer's unchanged wallet, and the campaign's 100,000 VND / 10% progress and public supporter message.

No API responses are mocked. No development account is promoted or password reset. The test owns ports 34101/34102/34103 and `.next-playwright/`, so it can run alongside the development UI. Playwright shuts down its servers and discards the test database afterwards. View the report with `npm.cmd run test:e2e:report`; the scenario records a trace even when it passes. For step-by-step inspection, use `npm.cmd run test:e2e:donation -- --debug`.

## Demo wallet top-up through the browser

Run from `demo-ui/` to see the browser click through the wallet and VNPay simulator:

```powershell
$env:PLAYWRIGHT_CHANNEL = 'msedge' # Optional: installed Edge instead of Playwright Chromium
npm.cmd run test:e2e:wallet
```

The script runs `e2e/wallet-top-up.spec.ts` with one worker and records traces for passed and failed tests. Seven independent scenarios cover:

1. Invalid amount rejection; successful 100,000 VND top-up; result and wallet reload; sign out and back in; exactly one credit and no donation record.
2. Cancelled 500,000 VND top-up, failed history entry, unchanged wallet balance after reload.
3. Abandoned checkout stays pending without credit; Continue payment reopens the same reference; success creates exactly one credit.
4. ADMIN-only account has no wallet entry point, cannot open the wallet screen and receives HTTP 403 when attempting the API.
5. Guest sees the sign-in gate and receives HTTP 401 when attempting the API.
6. A simulated card without enough funds shows "Insufficient funds" and leaves the wallet unchanged.
7. An expired payment shows "Payment expired" and leaves the wallet unchanged.

The API creates only disposable account fixtures. Top-up creation, simulator outcomes, resuming payment, balance/history verification and sign-in/sign-out all use actual browser interactions. No payment result is mocked and no callback is manually fired by the browser tests. The runner starts its own API, in-memory database, Next UI and simulator (ports 34101/34102/34103), without changing the local demo database or development services.

For a headless run, use `npm.cmd run test:e2e -- e2e/wallet-top-up.spec.ts --workers=1`. For interactive debugging, use `npm.cmd run test:e2e:wallet -- --debug`. Open reports with `npm.cmd run test:e2e:report`, or a trace using `npx playwright show-trace <trace.zip>`.
