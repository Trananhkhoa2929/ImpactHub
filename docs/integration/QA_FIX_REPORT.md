# QA correction and regression report

Baseline: d9f6b23, feature-integration. Date: 2026-12-15.
Scope: QA-01 through QA-09; main, document, member branches and existing project deliverables remain untouched.

| ID | Correction | Verification |
| --- | --- | --- |
| QA-01 | Allow moderation of open reports on pending/rejected/published posts. Native report list/detail use the same allowed states. | Report -> author edit -> admin reads/dismisses; pending status preserved; pass. |
| QA-02 | Link the bearer JWT to a database session. Central auth resolves cookie or bearer; logout revokes that session. Preserve 2h bearer lifetime and per-request role checks. | Cookie logout and bearer-only logout invalidate both matching credentials; native donation auth suite passes. |
| QA-03 | Validate image type before string operations. | Numeric image gets HTTP 400, no exception. |
| QA-04 | Omitted draft category uses the model default; invalid supplied categories still rejected. | Minimal title-only draft succeeds. |
| QA-05 | Native forum search matches title, body and author. | Title query returns the correct story; guest native search policy unchanged. |
| QA-06 | Normalize compact VNPay references and preserve canonical reference in URL; status obtained from authenticated API. | Hosted simulator, successful settlement and refresh all pass. |
| QA-07 | Missing/invalid reference produces explicit error; pending poll has finite retry budget and retry action. | Missing reference no longer waits forever; browser test passes. Poll deadline verified by code inspection, not a 60-second browser wait. |
| QA-08 | Format story dates in en-GB, Asia/Ho_Chi_Minh timezone. | Browser assertion and mobile screenshot pass. |
| QA-09 | Wrap workspace navigation on narrow displays; hide admin footer links from guests/non-admins. | All four mobile admin links inside bounds at 390px; guest footer contains no admin links. |

## Regression results

- Native PostgreSQL and isolated PGlite test run: 98 actual test entries pass, 0 fail, 0 skip (Node auto-discovery also counted one script wrapper; 99 entries reported). Includes 47 new QA subtests and their parent suite.
- Backend coverage: lines 94.14%, branches 86.87%, functions 93.31%.
- Browser QA: 76/76, including 52 route/viewport checks at 1440px and 390px, no uncaught runtime errors.
- VNPay hosted browser regression: 4/4.
- Independent integration smoke: 7/7.
- Next.js build, TypeScript and ESLint; Vite lint/build; backend syntax: pass.
- Existing PostgreSQL concurrency/rollback/idempotency and sandbox success/cancel/decline/expiry tests pass.
- Visual spot checks: mobile forum formatted timestamp, mobile admin four destinations, guest footer without admin links.

## Reproduce

Use Node 24. Install server/demo-ui/client dependencies. In server, use dedicated TEST_DATABASE_URL and DONATION_TEST_DATABASE_URL pointing to isolated test databases (never production). Run npm test. Without URLs native PostgreSQL cases skip. For coverage use node --test --experimental-test-coverage test/*.test.js (shell expansion as applicable).

After demo-ui production build, from repo root, ensure ports 3002 and 33101 free, set CLIENT_ORIGIN=http://127.0.0.1:33101 and run:

- node scripts/qa-browser.mjs
- node scripts/qa-payment.mjs
- node scripts/integration-browser-smoke.mjs

Browser scripts launch isolated local test data and Edge/Chrome. QA output under .integration-local/qa (ignored). They exit nonzero for failed checks.

## Compatibility and limitations

Existing legacy bearer tokens without a session claim require a fresh login. Current cookie sessions remain supported. No database migration added, existing sessions table used. All payments simulated. No production deployment, live Cloudinary, physical iOS/Safari, external penetration test or production load test was performed. These results close the nine reported issues under the tested conditions, not proof that every possible defect is absent. No main merge authorized.
