# ImpactHub — Vercel release (PA5)

Branch: `deploy/vercel-pa5` (separate from protected `main`). The release combines the latest main, campaign alignment, immediate forum publication, and PA5 campaign documentation/tests. This is a public demo of the application, not a real-money payment service.

## Fast path (keys + one command)

1. Use Node 24 and Git; checkout the pushed `deploy/vercel-pa5` branch.
2. Create a dedicated **PostgreSQL 15+** database (e.g. Neon), preferably with a pooled connection URL ending in `?sslmode=require`. Use a blank demo database, not a shared/staging or live DB. The API applies all canonical migrations automatically under a PostgreSQL transaction/advisory lock.
3. Create a Cloudinary account and obtain its `CLOUDINARY_URL` connection URI. Keep the API secret private.
4. Create a Vercel access token scoped to your intended personal account/team. Confirm provider quotas; no paid plan is required by this configuration itself.
5. Copy `.env.vercel.example` to `.env.vercel.local` at repo root. Set `VERCEL_TOKEN`, `DATABASE_URL`, `CLOUDINARY_URL`; optionally set `VERCEL_TEAM_ID` and a unique `VERCEL_PROJECT_PREFIX`. JWT_SECRET is generated and persisted once if blank. Keep the local file secure.
6. Run:

```powershell
node scripts/deploy-vercel.mjs --dry-run
node scripts/deploy-vercel.mjs
```

The script creates two new projects, reserves their production domains, sets encrypted production-only environment variables, uploads only Git-tracked app source from the exact pushed commit, deploys the API then web, and verifies the direct API health, proxied API health and login page. It refuses to overwrite unrelated existing projects. Its ignored `.vercel/impacthub-projects.json` receipt enables rerunning against the same projects; preserve it. This path does not require connecting the GitHub integration or automatically deploy unreviewed future commits. If a project/domain name is unavailable, use a different prefix. The script is prepared against the documented Vercel REST API; a live run requires the real token and service keys.

## Alternative: Vercel dashboard / GitHub integration

Import the same repository twice. Change both projects' **Production Branch** to `deploy/vercel-pa5` instead of main; the server build uses the checked-in self-contained migration manifest. The deployment preflight and CI verify it against the canonical SQL directory. Do not use preview URLs with the production database.

| Project | API | Web |
|---|---|---|
| Example name | impacthub-khoa-api | impacthub-khoa-web |
| Root directory | server | demo-ui |
| Framework | Express | Next.js |
| Node | 24.x | 24.x |
| Install | npm ci | npm ci |
| Build | npm run vercel:build-check | npm run build |
| Output directory | automatic | automatic |

Set production environment variables before deploying. Substitute the actual reserved project domains, without a trailing slash.

| Variable | API | Web |
|---|---|---|
| DATABASE_URL | PostgreSQL TLS connection URI | — |
| JWT_SECRET | random 32+ character secret | — |
| CLOUDINARY_URL | cloudinary://KEY:SECRET@CLOUD_NAME | — |
| CLIENT_ORIGIN | https://impacthub-khoa-web.vercel.app | — |
| PUBLIC_API_URL | https://impacthub-khoa-api.vercel.app | — |
| COOKIE_SECURE | true | — |
| IMPACTHUB_API_URL | — | https://impacthub-khoa-api.vercel.app |
| GOOGLE_CLIENT_ID | optional | — |
| GOOGLE_CLIENT_SECRET | optional | — |
| GOOGLE_REDIRECT_URI | https://impacthub-khoa-web.vercel.app/api/auth/google/callback (only with both Google keys) | — |
| PAY_SANDBOX_HOSTED | optional; `true` enables the hosted payment simulator | — |
| PAY_SANDBOX_VNPAY_HASH_SECRET | optional; private random hex key of at least 32 bytes, required when PAY_SANDBOX_HOSTED is `true` | — |

Templates are in `server/.env.vercel.example` and `demo-ui/.env.vercel.example`. Generate a JWT secret locally if using the dashboard: `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`. Do not commit or share the output. No secret belongs in the frontend. For Google sign-in, create a Web application OAuth client and register the exact **web** callback above; Google sign-in is unavailable when keys are omitted. Deploy backend first, then frontend; production domain must be accessible for the Next.js rewrite.

## Initial administrator and demo data

Normal users can register immediately. To provision an initial Admin automatically, set ADMIN_EMAIL and ADMIN_PASSWORD in .env.vercel.local before running the deployment script. It calls the private local CLI once after backend readiness; the password is never added to Vercel. Alternatively, create one initial Admin through the existing private local CLI. The script does not seed known/default credentials or expose an admin bootstrap HTTP route. Configure your real admin username/password and use the dedicated hosted database, not a shared DB. From the repo root after adding `ADMIN_EMAIL` and `ADMIN_PASSWORD` to ignored `.env.vercel.local`:

```powershell
Set-Location server
npm.cmd ci
node --env-file=../.env.vercel.local scripts/create-admin.js
```

No demo seed is automatically applied; create campaign/forum data through the UI. For repeat runs, do not try to recreate the same Admin.

## Verification and operating limits

- `GET https://<api>/api/health` must return `{"status":"ok"}`. It checks that a serverless instance successfully initialized its external database and migrations, not Cloudinary upload.
- `GET https://<web>/api/health` verifies the same-origin proxy. Check `/login`, `/register`, Admin approval, campaign cover and forum image upload, campaign donation and progress; if enabled, Google sign-in.
- `node scripts/check-google-login.mjs https://<web>` asks Google whether it accepts the sign-in request of the deployed site; it needs no keys and does not sign in. `REJECTED: redirect_uri_mismatch` means that the web callback is missing under **Authorized redirect URIs** in Google Cloud. The deployment script runs this check at the end; run it by hand after a deployment through the Vercel Git integration. A complete sign-in still needs a manual test with a Google account.
- Vercel uses PostgreSQL and Cloudinary; local PGlite and upload files are for development only. Existing local demo data is not transferred automatically.
- Local pay-sandbox is loopback-only. To enable the separate hosted simulator, set API production env `PAY_SANDBOX_HOSTED=true` and `PAY_SANDBOX_VNPAY_HASH_SECRET` to a private random hex key (at least 32 bytes). The simulator uses the trusted frontend origin, displays explicit success/decline/cancel options, and confirms only an authenticated owner's unexpired session. No bank information, external VNPay calls or real money are used. Direct hosted IPN is rejected. Local pay-sandbox remains unchanged. With the flag unset, hosted simulation stays disabled.
- The existing Express authentication limiter is per-instance and the frontend proxy may aggregate client IPs at the Vercel edge. For a busy public service add monitored platform-wide rate limiting; do not disable authentication protection.
- Keep production and preview data/secrets separate. The initial release uses production only. Vercel deployment protection must permit intended public production domains; API must be reachable from the frontend project.
- Vercel Functions have payload/duration limits; app image uploads are already capped at 2 MiB (individual requests). Check Cloudinary limits and database connection quotas.
- Roll back web and API to a matching previous tested commit together; database migrations require a separate reviewed migration/restore plan. Never roll back the database destructively.

Official references: [Express on Vercel](https://vercel.com/docs/frameworks/backend/express), [Monorepos](https://vercel.com/docs/monorepos), [REST API](https://vercel.com/docs/rest-api).

## Release candidate retest (2026-12-22)

The deployment branch contains main `e1a9bb8` (#113 and #134 merged), campaign alignment `e746a4b`, forum publication `6026432`, and PA5 docs `b1b4595`. The final integration after the local retest changed documentation only (no server, frontend, or database changes).

| Check | Local result |
|---|---|
| Server syntax lint | PASS |
| Canonical migration bundle | 9/9 PASS |
| Unit suite | 100/100 PASS |
| PGlite integration suite | 122/122 PASS |
| Next.js lint | PASS |
| Next.js production build (VERCEL=1; HTTPS API target) | PASS, 30 generated pages |
| Playwright real Edge Chromium browser | 46/46 PASS |
| Deployment source dry-run | PASS; committed files only, no secrets |
| Native hosted PostgreSQL / Vercel / Cloudinary / Google OAuth | Not run in this local retest; see hosted verification below |

The deployment-branch CI adds disposable PostgreSQL 16 and Chromium E2E jobs. Local results are not evidence of a live Vercel deployment. Browser report is available locally in `demo-ui/playwright-report/`.

## Hosted deployment verification (2026-12-22)

The public demo currently runs web and API on Vercel, PostgreSQL on Neon, and Cloudinary for image storage. The deployed source was `ec62761`. This is a proposed hosting deviation from PA1-PA4 (Render API and PostgreSQL; Vercel frontend) and needs team review and corresponding ADR/report updates. PA4 E2 specifies a separate test database; the production browser smoke used temporary QA records in the demo database and cleaned them up, so it is not formal E2 sign-off.

| Check | Result |
|---|---|
| Direct and proxied API health | PASS (HTTP 200) |
| Frontend and API deployment | READY |
| Hosted PostgreSQL migrations | 9/9 PASS |
| Cloudinary connectivity | PASS |
| GitHub CI for ec62761 | [4/4 jobs PASS](https://github.com/Trananhkhoa2929/ImpactHub/actions/runs/51046917945) |
| Production browser E2E run | 18 PASS, 2 FAIL, 10 BLOCKED (30 checks including cleanup) |

Browser failures are retained: TC-F01-19-23 (role grant confirmation did not complete) and TC-F02-09-edit (post-text locator timed out). These observations require diagnosis/retest, not an assumed product defect. Dependent cases were blocked; Google OAuth sign-in requires an authorized test account, and the local VNPay simulator is intentionally disabled. Temporary QA records were removed. Admin bootstrap was separately verified. No credentials, private screenshots, or database exports are committed.

Note (2026-12-23): since #151 the hosted payment simulator can be enabled with `PAY_SANDBOX_HOSTED=true`; the results above were recorded before that.

Public demo: https://impacthub-khoa-web.vercel.app
API health: https://impacthub-khoa-api.vercel.app/api/health

The PR also integrates main `1bbe539` (forum fixes in #141). The earlier hosted results apply to `ec62761` only; the updated source requires fresh CI and a deployment retest before release sign-off.
