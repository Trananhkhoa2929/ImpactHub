# PA5 CI, integration and release runbook

Owner: Trần Anh Khoa (24127424). Status: prepared, not a released build. Do not publish a release on the unreviewed candidate. See [assignments](ASSIGNMENTS.md), [contribution rules](../../CONTRIBUTING.md), [testing](../testing.md).

## 1. CI and review gates

- CI runs Node 24 from `.nvmrc`; pushes and PRs targeting main or feature-integration. Server Tests runs npm ci, test:unit, test:integration (PGlite); Web Lint & Build runs npm ci, lint, build.
- PR #123 first CI run on 9394811: [GitHub Actions](https://github.com/Trananhkhoa2929/ImpactHub/actions/runs/50811681514), both jobs success. Subsequent commits require new runs; verify the latest head.
- All feature/fix PRs need a substantive review, at least one approving peer review and green CI. Do not self-approve or bypass required reviews. Merge into main only after those gates.
- F01 baseline [PR #121](https://github.com/Trananhkhoa2929/ImpactHub/pull/121) recorded 25 Pass, 10 Fail; [issues #115–#120](https://github.com/Trananhkhoa2929/ImpactHub/issues?q=is%3Aissue+assignee%3ATrananhkhoa2929) remain open pending post-merge retest. [Proxy #122](https://github.com/Trananhkhoa2929/ImpactHub/pull/122) addresses #114; verify repeated browser requests and deployed proxy settings before closure.

## 2. Final integrated regression (after reviewed merges)

Use a clean checkout of `origin/main` and record the exact commit. Do not report a local candidate as merged main.

```powershell
git fetch origin --prune
git rev-parse origin/main
# In a clean worktree at the final main SHA; use Node 24.
cd server
npm ci
npm run lint
npm run test:unit
npm run test:integration
npm run test:coverage
# Native PostgreSQL only after database owner confirms both disposable databases.
# npm run test:integration:postgres
cd ../demo-ui
npm ci
npm run lint
npm run build
$env:PLAYWRIGHT_CHANNEL='msedge' # Or install Chromium as in docs/testing.md
npm run test:e2e -- --workers=1
```

Run PA4 case matrices on the same revision and record original vs retest outcomes by ID (do not replace the baseline Fail). Repeat the browser suite for #114 with the proxy in use. Keep native PG separate from PGlite; coordinates and scripts in [testing guide](../testing.md). Thuy consolidates scoped statement/branch coverage, Phuoc consolidates implementation/deviations and PA4 exit criteria, Bao coordinates manual / E2 acceptance. These are not satisfied by CI alone. Required PA4 exit checks: all Must cases executed, >=90% pass, no unresolved Critical/High, defect linkage and regression on fixes, NFR measurement. Capture final SHA, local results, latest CI link and reviews in consolidated PA5.

## 3. Local build/start guide

Use a new isolated demo database (not production/shared):

```powershell
cd server
npm ci
npm run db:migrate
npm run db:seed:manual
npm start
# API health: http://localhost:3002/api/health
```

In a separate terminal:

```powershell
cd demo-ui
npm ci
npm run build
npm start -- --port 3001
```

Open http://localhost:3001. The local demo account roles and seed process are documented in [manual-testing.md](../manual-testing.md) and [server README](../../server/README.md). Obtain test-only credentials from the approved environment owner, not from a production user. These URLs are local E1, not a deployed E2 URL. For simulated payments follow the server README; no money is collected.

## 4. Deployment and release (pending team decision and approvals)

- Choose an approved hosting target for web/API and dedicated native PostgreSQL; verify migration/backups with Bao. Configure secrets in host environment, not Git: `DATABASE_URL`, `JWT_SECRET` (32+ chars), `NODE_ENV=production`, `COOKIE_SECURE=true`, `CLIENT_ORIGIN`, `PUBLIC_API_URL`, frontend `IMPACTHUB_API_URL` before Next build. Cloudinary/Google are optional; configure real OAuth redirect only if enabled. HTTPS required. Proxy idle timeout must be less than API keep-alive (verify in E2).
- Verify public URL, API health, browser navigation, test-only roles, F01 and all Must UCs; check PA4 E2/manual results and performance/NFR. Record approved public URL, test account instructions/credentials privately, actual deployment logs and final SHA. Do not seed production with development defaults.
- When all gates are met, agree release version (proposed `v1.0.0-pa5` only; not yet tagged). Create annotated release tag at the verified main SHA, publish release notes with precise changes, test evidence and known limitations, then verify tag/asset/URL. Never create a tag pointing at an unreviewed candidate.

### Draft release notes (not published)

- F01: account test coverage, PA4-aligned registration and inline validation, role-aware login redirection, 2-hour sessions, 500-character bio limit; baseline defects and branch retests tracked.
- API: proxy keep-alive fix and regression for idle connection reuse.
- CI: Node 24, explicit unit and PGlite integration, web lint/build.
- Add merged F02/F03/F04/F05 changes, final scope/tests, CI, E2 URL, known limitations and actual acceptance once all peer PRs are integrated. Do not publish these draft statements as an already shipped version.

| Gate | Actual status |
|---|---|
| CI alignment PR first run | Success, 9394811 |
| Peer approvals and final main merge | Pending |
| Final integrated regression / consolidated coverage | Pending |
| Native PostgreSQL / E2 / NFR / acceptance | Pending |
| Approved hosting URL, test-only credentials, release tag | Pending |