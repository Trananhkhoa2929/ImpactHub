# PA5 - F01 Account and role management

Developer: Trần Anh Khoa (24127424) | Reviewer: Hồng Gia Bảo | UC-01, UC-02, UC-03, UC-15

Status: on `main` `2b332cf`, after the fixes of [PR #124](https://github.com/Trananhkhoa2929/ImpactHub/pull/124), all 35 PA4 cases of F01 pass in E1. Sections 0 to 3 describe the baseline `1bbb7d5` (25 Pass, 10 Fail) and are kept as recorded; section 3.6 gives the result after the fixes. Native PostgreSQL and the deployed environment (E2) have not been tested.

## 0. Environment

| Item | Result |
|---|---|
| Application baseline | [main 1bbb7d5](https://github.com/Trananhkhoa2929/ImpactHub/commit/1bbb7d54efb9d04cfcaaeac5108134f7a6950742), unchanged product code |
| Runtime / environment | Node 24, local E1, npm, Windows, disposable migrated PGlite; headed Edge for PA4/browser |
| Setup | npm ci in server and demo-ui; test-only accounts; no production data |
| Build/start | npm run build passed; existing Playwright API/web test servers |
| Evidence | [Baseline PA4 cases and runner](../evidence/f01-account/baseline-browser/README.md), [run receipt](../evidence/f01-account/baseline-submission/exit-codes.txt) |

## 2. Implementation

### 2.1 Source code and structure

| Source | Responsibility | PA3 component |
|---|---|---|
| [AuthService](../../../server/src/services/AuthService.js), [PasswordHasher](../../../server/src/services/PasswordHasher.js), [TokenService](../../../server/src/services/TokenService.js) | Authentication, bcrypt, JWT | Account |
| [auth.js](../../../server/src/auth.js), [AuthMiddleware](../../../server/src/middleware/AuthMiddleware.js) | Registration, session, profile, role checks, user routes | Account / authorization |
| [Workspace](../../../demo-ui/src/rebuild/Workspace.tsx), [Shell](../../../demo-ui/src/rebuild/Shell.tsx), [model](../../../demo-ui/src/rebuild/model.ts) | Forms, profile, admin role UI, navigation | Web app |

### 2.2 Feature status

| UC | Feature | Priority | Baseline `1bbb7d5` | Gap on the baseline |
|---|---|---|---|---|
| UC-01 | Register account | Must | Partial | Mandatory extra terms, incorrect redirect, no inline errors |
| UC-02 | Log in | Must | Partial | Missing-info feedback, protected redirect, 7-day web session |
| UC-03 | Manage profile | Must | Partial | 501-character bio accepted |
| UC-15 | Manage user accounts | Must | Done in E1 | Native PostgreSQL / E2 not yet verified |

On `main` `2b332cf` all four use cases are Done in E1; the gaps above are fixed (section 3.6).

### 2.3 Coding standards and review

Existing node:test, c8, Playwright and ESLint; no new dependencies. See [CONTRIBUTING](../../../CONTRIBUTING.md). Reviewer: Hồng Gia Bảo; the fixes are in [PR #124](https://github.com/Trananhkhoa2929/ImpactHub/pull/124) ([CI](https://github.com/Trananhkhoa2929/ImpactHub/pull/124/checks)), this report is in [PR #121](https://github.com/Trananhkhoa2929/ImpactHub/pull/121) ([CI](https://github.com/Trananhkhoa2929/ImpactHub/pull/121/checks)); both were reviewed by Lê Nho Duy Phước. Assigned F02 review: [PR #92](https://github.com/Trananhkhoa2929/ImpactHub/pull/92), independently reran 28/28 ForumService cases on da50555; [local review evidence](../evidence/f01-account/forum-peer-review-unit.log).

### 2.4 Static analysis

| Command | Result | Evidence |
|---|---|---|
| server npm run lint | Passed (syntax) | [log](../evidence/f01-account/baseline-submission/server-lint.log) |
| demo-ui npm run lint | Exit 0 after moving generated local cache; warnings in untracked harnesses | [log](../evidence/f01-account/baseline-submission/web-lint-retry.log) |
| demo-ui npm run build | Passed | [log](../evidence/f01-account/baseline-submission/web-build.log) |

### 2.5 Deviations from PA3 / PA4

Next.js replaces PA3 Vite frontend, team decision to record. Google OAuth is an extension not counted in the F01 PA4 scope. The web app keeps its login in a server-side session (`sessions` table and cookie), while PA3 ADR-003 describes a JWT in the Authorization header without a session state on the server. Effect: log out ends the session at once; the session also expires after 2 hours (TC-F01-25). Registration terms/redirect, inline validation, login redirect/expiry and bio limit were baseline defects, not accepted changes to expected results; they are fixed in [PR #124](https://github.com/Trananhkhoa2929/ImpactHub/pull/124).

## 3. Automated testing

### 3.4 Unit tests and coverage

[account-service.unit.test.js](../../../server/test/account-service.unit.test.js) isolates collaborators and exercises bcrypt, signed tokens, expiry, validation and authorization. The generic bio and password validation helper tests do not imply that the actual web form or route meets PA4.

| Metric | Actual |
|---|---|
| Command | node --test test/account-service.unit.test.js |
| Results | 15/15 passed |
| Unit scope | AuthService.js, PasswordHasher.js, TokenService.js, AuthMiddleware.js (c8 --all; not complete route or repository coverage) |
| Statements | 82/82 (100%) |
| Branches | 41/43 (95.34%) |
| Functions | 13/13 (100%) |
| Exact coverage command | node node_modules/c8/bin/c8.js --all --include=src/services/AuthService.js --include=src/services/PasswordHasher.js --include=src/services/TokenService.js --include=src/middleware/AuthMiddleware.js --reports-dir=coverage/account-unit node --test test/account-service.unit.test.js |
| Evidence | [Unit](../evidence/f01-account/baseline-submission/account-unit.log), [coverage](../evidence/f01-account/baseline-submission/account-coverage.log), [coverage image](../evidence/f01-account/account-unit-coverage.png) (same four unchanged modules and metrics) |

### 3.5 Automated system tests

Framework: Playwright; `PLAYWRIGHT_CHANNEL=msedge`, `npm run test:e2e -- e2e/auth.spec.ts --workers=1`.

| UC | Test | Assertion | Result |
|---|---|---|---|
| UC-02 | TC-F01-08 | Correct password, authenticated session, My donations | Pass |
| UC-02 | TC-F01-10 | Incorrect password, no session | Pass |

[auth.spec.ts](../../../demo-ui/e2e/auth.spec.ts), [actual 2/2 browser log](../evidence/f01-account/baseline-submission/browser-auth.log).

### 3.3 Defects

| Issue | Summary | PA4 cases | Severity | Priority | Status |
|---|---|---|---|---|---|
| [#115](https://github.com/Trananhkhoa2929/ImpactHub/issues/115) | Registration terms / redirect | 01 | Medium | P2 | Closed, fixed by #124 |
| [#116](https://github.com/Trananhkhoa2929/ImpactHub/issues/116) | Missing field validation feedback | 02, 04, 05, 27, 28 | Medium | P2 | Closed, fixed by #124 |
| [#117](https://github.com/Trananhkhoa2929/ImpactHub/issues/117) | Missing login password feedback | 09 | Medium | P2 | Closed, fixed by #124 |
| [#118](https://github.com/Trananhkhoa2929/ImpactHub/issues/118) | Protected return URL | 11 | Medium | P2 | Closed, fixed by #124 |
| [#119](https://github.com/Trananhkhoa2929/ImpactHub/issues/119) | Web JWT expires in 7 days instead of 2 hours | 25 | High | P1 | Closed, fixed by #124 |
| [#120](https://github.com/Trananhkhoa2929/ImpactHub/issues/120) | Bio accepts 501 characters | 29 | Medium | P2 | Closed, fixed by #124 |
| [#114](https://github.com/Trananhkhoa2929/ImpactHub/issues/114) | Proxy ECONNRESET | Test reliability / shared infrastructure | Medium | P2 | Closed, fixed by #122 |

The severities of #115 to #120 were proposed by the reporter. #115 to #120 were found by the PA4 cases on the baseline, #114 by the browser runs of F03/F04. All were closed on 22/12/2026 after a retest on `main` `2b332cf`.

### 3.1–3.2 Results on the baseline

| Level | Executed | Pass | Fail | Evidence |
|---|---:|---:|---:|---|
| Feature unit | 15 | 15 | 0 | [log](../evidence/f01-account/baseline-submission/account-unit.log) |
| Shared unit, includes F01 | 46 | 46 | 0 | [log](../evidence/f01-account/baseline-submission/project-unit.log) |
| Shared integration (PGlite) | 77 | 77 | 0 | [log](../evidence/f01-account/baseline-submission/project-integration.log) |
| UC-02 automated system | 2 | 2 | 0 | [log](../evidence/f01-account/baseline-submission/browser-auth.log) |
| PA4 F01 browser script (parent cases) | 35 | 25 | 10 | [case results](../evidence/f01-account/baseline-browser/README.md) |

PA4 browser initial run 24 Pass, 10 Fail, 1 Blocked; TC-F01-33 retest Pass. The earlier TC-F01-17 observation remains historical, fresh E2E Pass. Separate [team test sheet](https://docs.google.com/spreadsheets/d/168jb7upcGPMXi_4ZOV6qGpsV39m7cEo9/edit?gid=1492035563#gid=1492035563) contains the 35 verified E1 parent outcomes. The 10 failures are retained. Do not sum feature/shared overlap or label this human-only manual signoff. E2, native PostgreSQL, final integrated NFR and release acceptance remain pending; PA4 >=90% and no open High criteria are not met by baseline.

### 3.6 Results after the fixes

`main` `2b332cf` (merge of [PR #124](https://github.com/Trananhkhoa2929/ImpactHub/pull/124)), 22/12/2026. Run by Lê Nho Duy Phước on macOS with Node 25.2.1, Chrome and embedded PGlite, against a production build.

| Level | Executed | Pass | Fail | Evidence |
|---|---:|---:|---:|---|
| PA4 F01 browser script (same 35 cases) | 35 | 35 | 0 | [result of every case](../evidence/f01-account/main-2b332cf/pa4-cases.log) |
| Browser suite of the project | 34 | 34 | 0 | [log](../evidence/f01-account/main-2b332cf/browser-suite.log) |
| Feature unit | 15 | 15 | 0 | [log](../evidence/f01-account/main-2b332cf/account-unit.log) |
| Shared unit, includes F01 | 81 | 81 | 0 | [log](../evidence/f01-account/main-2b332cf/project-unit.log) |
| Shared integration (PGlite) | 112 | 112 | 0 | [log](../evidence/f01-account/main-2b332cf/project-integration.log) |

The unit rows were run on this branch, which has the application code of `2b332cf` and adds the unit test file. The connection test of #114 used 2 × 1,200 connections again after about 6 seconds idle: no reset (70 and 142 before the fix).

PA4 exit criteria for F01, on E1 only: 35 of 35 cases executed by script and passed, no open defect. Not met yet: execution on E2 and the NFR measurements.

## 4. Submission and handoff

This PR adds only the report, evidence and unit tests. The application fixes ([#124](https://github.com/Trananhkhoa2929/ImpactHub/pull/124)) and the connection fix ([#122](https://github.com/Trananhkhoa2929/ImpactHub/pull/122)) are merged and retested on `main`. Open: native PostgreSQL, E2, NFR measurements and the release.

## 7. AI usage

| Member | Tool | Purpose | Verification |
|---|---|---|---|
| Trần Anh Khoa | ChatGPT + orchestor-1 | PA4 mapping, unit and browser script, execution, defect investigation and report | Actual local logs, coverage, browser traces/screenshots, preserved baseline and issue IDs; reviewed in #121 |
| Lê Nho Duy Phước | Claude Code | Review of #121 and #124: align messages and the Terms checkbox with PA3, rerun the 35 cases and the suites on `main`, update this report | [To be completed by Phước] |
