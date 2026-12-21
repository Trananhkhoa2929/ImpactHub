# PA5 — F02 / F04-forum: Forum, reporting and moderation

Developer: Hồng Gia Bảo (24127328) | Reviewer: Trần Anh Khoa | UC-05, UC-06, UC-07, UC-08, UC-09, UC-14, UC-19, UC-20

Status: initial backend automation passed on the assignment snapshot. See the review follow-up below for the corrected validation and rerun; browser/manual/native PostgreSQL verification and review remain open. Execution by ChatGPT on behalf of Bảo, 2026-12-21. No personal manual execution is asserted.

## 0. Prepare the environment

| Environment | Actual value |
|---|---|
| Tested application base | [7e304f8](https://github.com/Trananhkhoa2929/ImpactHub/commit/7e304f8c42620e76418e92c9ac860c672519bd45), PR #91 assignment snapshot; added `forum-service.unit.test.js` in local checkout |
| Target branch | `docs/pa5-f02-forum`, intended base PR #91 until assignment is merged |
| Runtime | Node 24.24.0, npm 11.21.3 |
| Setup | `npm ci` in server and demo-ui; test-only PGlite databases |
| Build | `cd demo-ui && npm run build` — passed |
| Services | Backend isolated tests; native PostgreSQL and complete browser setup not available |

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

### 2.2 Feature status

All listed use cases are Must. “Partial verification” below means implementation is present, not that every acceptance criterion passed.

| UC | Feature | Verification |
|---|---|---|
| UC-05 | Browse and open public posts | Unit + API integration pass; empty/failure UI not run |
| UC-06 | Search | Native signed-in search, authorization and validation pass; blank/unmatched public UI behavior needs manual check |
| UC-07 | Create posts, optional image | Validation, upload/storage failure, transaction cleanup and integrated review flow pass; browser draft retention not run |
| UC-08 | Comment and react | Length, supported reactions, public-only rule and integration pass; error UI and one-reaction persistence need manual verification |
| UC-09 | Share | Implementation present; copied-link guest navigation and clipboard failure not run |
| UC-14 | Moderate reports | Keep/hide/remove transitions, guards, deleted-report handling pass in unit; browser role and action-failure checks pending |
| UC-19 | Edit/delete own post | Author-only, hidden/removed guards and deletion integration pass; browser cancellation/error flows pending |
| UC-20 | Report another author's public post | Valid/own/duplicate/invalid/non-public checks pass in unit; API report/detail pass; browser cancellation pending |

### 2.3 Coding standards and review

Uses existing Node test conventions and suffix `.unit.test.js`; no shared scripts, global coverage configuration or landing page changed. The initial submission changed no production code; the review follow-up makes scoped ForumService validation fixes. Reviewer: Trần Anh Khoa. Review and CI pending; do not claim approval yet.

### 2.4 Static analysis

| Command | Scope | Result | Evidence |
|---|---|---|---|
| `npm run lint` (server) | JavaScript syntax | Passed | [log](../evidence/f02-forum/server-lint.log) |
| `npm run lint` (demo-ui) | ESLint | Passed | [log](../evidence/f02-forum/web-lint.log) |
| `npm run build` (demo-ui) | Next.js build | Passed | [log](../evidence/f02-forum/web-build.log) |

### 2.5 Deviations from PA3

| PA3 reference | Actual behavior and impact |
|---|---|
| Forum publication | New and edited posts can enter pending review before becoming public; treat pre-publication approval as extension, not a substitute for reported-post moderation. |
| UI architecture | Integrated Next.js frontend differs from PA3 Vite design; test the actual deployed UI. |
| Search | Native API requires authenticated search; compare public-facing search and expected PA4 behavior in manual verification. |

## 3. Automated testing only

### 3.4 Unit tests and coverage

| Rule / UC | Scenarios in new unit file | Result |
|---|---|---|
| UC-05 | Default listing, page validation, detail and unknown IDs | Pass |
| UC-06 | Guest restriction, trimming, blank/NUL/length boundaries | Pass |
| UC-07 | Transaction/audit, validation, PNG/JPEG only following review, invalid uploads, storage/DB errors and cleanup | Pass (see follow-up) |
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
| Total / passed / failed / skipped | 26 / 26 / 0 / 0 |
| Statements | 181/181 (100%) |
| Branches | 112/113 (99.11%); remaining branch line 85 |
| Functions | 17/17 (100%) |
| Evidence | [Unit log](../evidence/f02-forum/forum-unit.log), [coverage log](../evidence/f02-forum/forum-coverage.log) |

Shared project runs: [unit](../evidence/f02-forum/project-unit.log) 57/57 (includes the 26 above, do not add twice); [integration](../evidence/f02-forum/project-integration.log) 71/71 (isolated PGlite). Named integration tests cover native public list/detail, search authorization, multipart image, report validation, reactions, comment length, report detail, pending privacy, moderation workflow and author deletion. These are API/integration, not manual or browser evidence.

### 3.5 Automated system tests

No required minimum assigned for forum; team's minimum belongs to UC-02 and UC-16. Browser test attempt blocked before any scenario ran: local Chromium launcher exists but underlying executable /usr/lib/chromium/chromium is missing. No browser application assertion was evaluated. A draft browser spec is not included in the feature PR until executable verification. See [browser blocker](../evidence/f02-forum/browser-blocker.md).

### 3.3 Defects found by automated tests

No application assertion failed in the executed backend suites. Browser infrastructure blocker is not an application defect. No claim is made that the application has no defects.

### 3.1–3.2 Results

| Level | Planned | Executed | Passed | Failed | Blocked | Report |
|---|---:|---:|---:|---:|---:|---|
| Feature unit | 26 | 26 | 26 | 0 | 0 | Unit log |
| Shared integration (all project) | 71 | 71 | 71 | 0 | 0 | Integration log |
| Optional draft browser scenarios | 10 | 0 | 0 | 0 | 10 | Browser blocker |
| Native PostgreSQL | Not counted | 0 | 0 | 0 | — | Not run; two isolated PostgreSQL test DBs unavailable |

PA4 exit criteria: executed automated pass rate is 100% for the reported suites; all-Must execution, manual pass rate, open severity status, final shared regression and NFR measurement are not yet established. No overall release acceptance claim.

## 4. Submission

Feature unit/coverage, project unit/integration, server/frontend lint and frontend build completed on the local assignment snapshot. PR review, CI and rerun on final integrated HEAD are pending. Coordinate PR #91 base with team. No secrets or generated coverage directories included.

## 7. AI usage log

| Member | Tool | Purpose | Verification |
|---|---|---|---|
| Hồng Gia Bảo | ChatGPT | Inspect assignment, generate targeted unit tests, run checks, map PA4 cases, draft feature report | Actual commands and logs; distinguish mocked unit, PGlite integration, blocked browser and unexecuted manual tests. Human review pending. |

## Handoff

Khoa: review new unit tests and confirm branch/CI. Phước: use documented results and actual logs for consolidated PA5, keeping counts separate. All owners: send own real manual results and defect IDs; Bảo coordinates the shared report and isolated PostgreSQL setups. Do not mark manual cases passed from API or unit evidence.

## Review follow-up — PR #92 (2026-12-21)

[Phước's review](https://github.com/Trananhkhoa2929/ImpactHub/pull/92#pullrequestreview-6436710580) independently reproduced the initial results and identified two PA4 discrepancies. Corrected the implementation and regression tests rather than accepting them as deviations:

- TC-F02-03: post body validation now returns exactly `Write between 1 and 5,000 characters.` (including edits); other field messages unchanged. Added cases for valid lengths 1, 4,999 and 5,000, invalid 5,001, and the exact error and field message.
- TC-F02-04: ForumService rejects WebP regardless of valid signature, accepts PNG/JPEG only, and enforces actual buffer size <= 2 MiB before storage. Added both PNG/JPEG cases for 2,097,151, 2,097,152 and 2,097,153 bytes. Shared campaign image validation is deliberately unchanged.
- Expanded the manual checklist's boundary values. UI/manual status remains unexecuted.
- PR #91 has merged; retarget PR #92 to main and verify final CI separately.

Rerun on the original assignment snapshot with the two corrected source/test files: 28/28 ForumService unit tests pass. Scoped coverage: 185/185 statements (100%), 115/116 branches (99.13%), 17/17 functions (100%). The original numbers/logs above describe the initial submission, not the corrected revision. See [review unit log](../evidence/f02-forum/review-unit.log) and [review coverage log](../evidence/f02-forum/review-coverage.log). Final integrated CI, browser and native PostgreSQL are not asserted.

Shared rerun on the same snapshot: server syntax lint passed; project unit 59/59 (includes the 28 forum tests); PGlite integration 71/71. See [lint](../evidence/f02-forum/review-lint.log), [project unit](../evidence/f02-forum/review-project-unit.log), and [integration](../evidence/f02-forum/review-integration.log).
