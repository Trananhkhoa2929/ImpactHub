# PA5 — F02 / F04-forum: Forum, reporting and moderation

Developer: Hồng Gia Bảo (24127328) | Reviewer: Trần Anh Khoa | UC-05, UC-06, UC-07, UC-08, UC-09, UC-14, UC-19, UC-20

Status: automated tests pass on `80c739d`. Two PA4 cases fail because of the approval step before publication (TC-F02-03, TC-F02-09, [#128](https://github.com/Trananhkhoa2929/ImpactHub/issues/128)). The manual cases, native PostgreSQL and the deployed version have not been tested. The first run (2026-12-21) was made by ChatGPT on behalf of Bảo; the final run (2026-12-22) was made by Phước during the review of #92. No personal manual execution is asserted.

## 0. Prepare the environment

| Environment | Actual value |
|---|---|
| Tested commit | `80c739d` on `docs/pa5-f02-forum`, which includes `main` b0cf6c2 |
| Pull request | [#92](https://github.com/Trananhkhoa2929/ImpactHub/pull/92) into `main` |
| Runtime of the final run | macOS, Node 25.2.1 (CI uses Node 24), Chrome, embedded PGlite |
| Setup | `npm ci` in server and demo-ui; test-only PGlite databases |
| Build | `cd demo-ui && npm run build` — passed |
| Services | Test-only API and production build of the web app; native PostgreSQL not available |

PA4 exit criteria: all Must cases executed, at least 90% of executed cases pass, no open Critical/High defects, failed cases linked to defects, regression after final fixes, NFR measurements. Not all can yet be assessed. PA4 test-case mapping is separate in [manual-case-matrix.md](../evidence/f02-forum/manual-case-matrix.md).

## 2. Implementation

### 2.1 Source code and structure

| Source | Responsibility |
|---|---|
| [ForumService.js](../../../server/src/services/ForumService.js) | Validates post/search/comment/reaction/report inputs; author checks, moderation transitions, transactional writes and audits |
| [ForumRepository.js](../../../server/src/repositories/ForumRepository.js) | SQL queries, public visibility, locking and persistence |
| [web.js](../../../server/src/web.js) | Web endpoints and role/auth checks |
| [Community.tsx](../../../demo-ui/src/rebuild/Community.tsx) | Forum list, composer and detail |
| [forum-service.unit.test.js](../../../server/test/forum-service.unit.test.js) | New isolated business-rule tests with repository/storage/transaction doubles |
| [forum.spec.ts](../../../demo-ui/e2e/forum.spec.ts) | Browser tests of search, the post form and hidden posts against the real API |

### 2.2 Feature status

All listed use cases are Must. “Partial verification” below means implementation is present, not that every acceptance criterion passed.

| UC | Feature | Verification |
|---|---|---|
| UC-05 | Browse and open public posts | Unit + API integration pass; empty/failure UI not run |
| UC-06 | Search | A guest is asked to log in; matching, unmatched and blank keywords pass in the browser tests |
| UC-07 | Create posts, optional image | Validation, upload/storage failure, transaction cleanup and integrated review flow pass; the form refuses WebP and GIF in the browser tests; a new post is not public at once (#128); browser draft retention not run |
| UC-08 | Comment and react | Length, supported reactions, public-only rule and integration pass; error UI and one-reaction persistence need manual verification |
| UC-09 | Share | Implementation present; copied-link guest navigation and clipboard failure not run |
| UC-14 | Moderate reports | Keep/hide/remove transitions, guards, deleted-report handling pass in unit; browser role and action-failure checks pending |
| UC-19 | Edit/delete own post | Author-only, hidden/removed guards and deletion integration pass; Edit is not offered on a hidden post (browser test); an edited post is not public at once (#128); browser cancellation/error flows pending |
| UC-20 | Report another author's public post | Valid/own/duplicate/invalid/non-public checks pass in unit; API report/detail pass; browser cancellation pending |

### 2.3 Coding standards and review

Uses existing Node test conventions and suffix `.unit.test.js`; no shared scripts, global coverage configuration or landing page changed. Production changes: `ForumService.js`, the shared image check in `validation.js` (WebP was already refused for campaigns), `Community.tsx`, and the removed route `@modal/(.)community/[id]`. Reviews and CI runs: see [PR #92](https://github.com/Trananhkhoa2929/ImpactHub/pull/92) and its [checks](https://github.com/Trananhkhoa2929/ImpactHub/pull/92/checks).

### 2.4 Static analysis

| Command | Scope | Result | Evidence |
|---|---|---|---|
| `npm run lint` (server) | JavaScript syntax | Passed | [log](../evidence/f02-forum/server-lint.log) |
| `npm run lint` (demo-ui) | ESLint | Passed | [log](../evidence/f02-forum/web-lint.log) |
| `npm run build` (demo-ui) | Next.js build | Passed | [log](../evidence/f02-forum/web-build.log) |

### 2.5 Deviations from PA3

| PA3 reference | Actual behavior and impact |
|---|---|
| Forum publication | Every new or edited post is Pending until an administrator approves it. This differs from PA4 TC-F02-03 and TC-F02-09, which stay Fail until the team decides ([#128](https://github.com/Trananhkhoa2929/ImpactHub/issues/128)). |
| UI architecture | Integrated Next.js frontend differs from PA3 Vite design; test the actual deployed UI. |
| Post detail | A story opens as a full page. It opened in a side panel before; that route also caught the post form and the search page ([#125](https://github.com/Trananhkhoa2929/ImpactHub/issues/125)). |

## 3. Automated testing only

### 3.4 Unit tests and coverage

| Rule / UC | Scenarios in new unit file | Result |
|---|---|---|
| UC-05 | Default listing, page validation, detail and unknown IDs | Pass |
| UC-06 | Guest restriction, trimming, blank/NUL/length boundaries | Pass |
| UC-07 | Transaction/audit, validation, PNG/JPEG only, invalid uploads, storage/DB errors and cleanup | Pass |
| UC-08 | Comment content/length, reaction add/remove/invalid, non-public guard | Pass |
| UC-19 | Owner edit/delete, non-owner/hidden/deleted guards | Pass |
| UC-20 | Reason trimming and validation, duplicate/own/nonpublic report | Pass |
| UC-14 | Report queries, deleted reports, keep/hide/remove, invalid/self/unavailable/no report guards | Pass |
| Extension | Approval/rejection and audit | Pass |

| Metric | Result |
|---|---|
| Framework | Node built-in node:test, assert; c8 12 |
| Exact unit command (server) | `node --test test/forum-service.unit.test.js` |
| Exact coverage command (server) | `npx --no-install c8 --all --include=src/services/ForumService.js --reporter=text --reporter=json-summary --reports-dir=/tmp/pa5-forum-cov node --test test/forum-service.unit.test.js` |
| Coverage scope | ForumService.js alone; repository, routes, frontend and other business services excluded; not project-wide coverage |
| Total / passed / failed / skipped | 28 / 28 / 0 / 0 |
| Statements | 185/185 (100%) |
| Branches | 115/116 (99.13%); remaining branch line 89 |
| Functions | 17/17 (100%) |
| Evidence | [Unit and coverage log](../evidence/f02-forum/rerun-2026-12-22-coverage.log) |

Shared project runs: [unit](../evidence/f02-forum/rerun-2026-12-22-unit.log) 60/60 (includes the 28 above, do not add twice); [integration](../evidence/f02-forum/rerun-2026-12-22-integration.log) 77/77 (isolated PGlite). Named integration tests cover native public list/detail, search authorization, multipart image, report validation, reactions, comment length, report detail, pending privacy, moderation workflow and author deletion. These are API/integration, not manual or browser evidence.

### 3.5 Automated system tests

No minimum is assigned for the forum; the team's minimum belongs to UC-02 and UC-16. [forum.spec.ts](../../../demo-ui/e2e/forum.spec.ts) adds four browser scenarios:

| UC / PA4 case | Scenario | Result |
|---|---|---|
| UC-06 / TC-F02-02 | A guest who searches is asked to log in and sees no results | Pass |
| UC-06 / TC-F02-02 | Matching keyword, keyword without a match, blank keyword | Pass |
| UC-07 / TC-F02-04 (file type only) | Share a story opens the form; PNG is accepted, WebP and GIF are refused | Pass |
| UC-19 / TC-F02-18 (hidden post only) | Edit is offered on a public post and not on a hidden post | Pass |

The whole browser suite passed 17/17 against a production build ([log](../evidence/f02-forum/rerun-2026-12-22-browser.log)). These scenarios do not cover every step of the PA4 cases, so the manual cases stay Not run. The first attempt was blocked by a missing Chromium ([browser blocker](../evidence/f02-forum/browser-blocker.md)).

### 3.3 Defects

| Defect | PA4 case | Severity | Found by | Status |
|---|---|---|---|---|
| WebP was accepted for a post image | TC-F02-04 | Not set | Review of #92 | Fixed in this PR |
| The length message differed from PA4 | TC-F02-03 | Not set | Review of #92 | Fixed in this PR |
| [#125](https://github.com/Trananhkhoa2929/ImpactHub/issues/125) Share a story and Search opened an empty story panel | TC-F02-02, TC-F02-03 | High | Browser test | Fixed in this PR; retest on `main` pending |
| [#126](https://github.com/Trananhkhoa2929/ImpactHub/issues/126) Guests could search; an empty keyword listed all stories | TC-F02-02 | Medium | Review of #92 | Fixed in this PR; retest on `main` pending |
| [#127](https://github.com/Trananhkhoa2929/ImpactHub/issues/127) Edit shown on a hidden post; the form accepted WebP and GIF | TC-F02-18, TC-F02-04 | Low | Review of #92 | Fixed in this PR; retest on `main` pending |
| [#128](https://github.com/Trananhkhoa2929/ImpactHub/issues/128) New and edited posts are not public until approval | TC-F02-03, TC-F02-09 | Medium | Review of #92 | Open; team decision needed |

### 3.1–3.2 Results

| Level | Planned | Executed | Passed | Failed | Blocked | Report |
|---|---:|---:|---:|---:|---:|---|
| Feature unit | 28 | 28 | 28 | 0 | 0 | Unit log |
| Shared integration (all project) | 77 | 77 | 77 | 0 | 0 | Integration log |
| Forum browser scenarios | 4 | 4 | 4 | 0 | 0 | Browser log |
| Native PostgreSQL | Not counted | 0 | 0 | 0 | — | Not run; two isolated PostgreSQL test DBs unavailable |

PA4 exit criteria: executed automated pass rate is 100% for the reported suites; TC-F02-03 and TC-F02-09 are known to fail (#128); all-Must execution, manual pass rate, open severity status, final shared regression and NFR measurement are not yet established. No overall release acceptance claim.

## 4. Submission

Feature unit/coverage, project unit/integration, browser tests, server/frontend lint and frontend build passed on `80c739d`. The manual cases and the retest on `main` are pending. No secrets or generated coverage directories included.

## 7. AI usage log

| Member | Tool | Purpose | Verification |
|---|---|---|---|
| Hồng Gia Bảo | ChatGPT | Inspect assignment, generate targeted unit tests, run checks, map PA4 cases, draft feature report | Actual commands and logs; distinguish mocked unit, PGlite integration, blocked browser and unexecuted manual tests. Human review pending. |
| Lê Nho Duy Phước | Claude Code | During the review of #92: fix the PA4 differences in search, images and hidden posts, write the browser tests, rerun the checks, update this report and the checklist | [To be completed by Phước] |

## Handoff

Khoa: review new unit tests and confirm branch/CI. Phước: use documented results and actual logs for consolidated PA5, keeping counts separate. All owners: send own real manual results and defect IDs; Bảo coordinates the shared report and isolated PostgreSQL setups. Do not mark manual cases passed from API or unit evidence.

## History — first run and review follow-up of PR #92 (2026-12-21)

The numbers in this section are historical. The first run on `7e304f8` had 26 forum unit tests, 181/181 statements, 112/113 branches, 57 project unit tests and 71 integration tests ([unit](../evidence/f02-forum/forum-unit.log), [coverage](../evidence/f02-forum/forum-coverage.log), [project unit](../evidence/f02-forum/project-unit.log), [integration](../evidence/f02-forum/project-integration.log)).

[Phước's review](https://github.com/Trananhkhoa2929/ImpactHub/pull/92#pullrequestreview-6436710580) independently reproduced the initial results and identified two PA4 discrepancies. Corrected the implementation and regression tests rather than accepting them as deviations:

- TC-F02-03: post body validation now returns exactly `Write between 1 and 5,000 characters.` (including edits); other field messages unchanged. Added cases for valid lengths 1, 4,999 and 5,000, invalid 5,001, and the exact error and field message.
- TC-F02-04: ForumService rejects WebP regardless of valid signature, accepts PNG/JPEG only, and enforces actual buffer size <= 2 MiB before storage. Added both PNG/JPEG cases for 2,097,151, 2,097,152 and 2,097,153 bytes. Shared campaign image validation is deliberately unchanged.
- Expanded the manual checklist's boundary values. UI/manual status remains unexecuted.
- PR #91 has merged and PR #92 now targets `main`.

Rerun on the original assignment snapshot with the two corrected source/test files: 28/28 ForumService unit tests pass. Scoped coverage: 185/185 statements (100%), 115/116 branches (99.13%), 17/17 functions (100%). See [review unit log](../evidence/f02-forum/review-unit.log) and [review coverage log](../evidence/f02-forum/review-coverage.log). Final integrated CI, browser and native PostgreSQL are not asserted.

Shared rerun on the same snapshot: server syntax lint passed; project unit 59/59 (includes the 28 forum tests); PGlite integration 71/71. See [lint](../evidence/f02-forum/review-lint.log), [project unit](../evidence/f02-forum/review-project-unit.log), and [integration](../evidence/f02-forum/review-integration.log).
