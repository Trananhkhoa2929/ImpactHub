# PA5 — F02 / F04-forum: Forum, reporting and moderation

Developer: Hồng Gia Bảo (24127328) | Reviewer: Trần Anh Khoa | UC-05, UC-06, UC-07, UC-08, UC-09, UC-14, UC-19, UC-20

Status: automated tests pass on `83c75e0`. New and edited posts are now public at once, as PA2 UC-07 and PA4 TC-F02-03 and TC-F02-09 require ([#128](https://github.com/Trananhkhoa2929/ImpactHub/issues/128)). All 25 forum and moderation cases of PA4 pass in a scripted browser run on `main` 1bbe539; the first run on `main` 5c8aefb gave 21 Pass and 4 Fail ([section 3.6](#36-pa4-cases-in-a-scripted-browser-run)). The manual cases and the deployed version have not been tested. The first run (2026-12-21) was made by ChatGPT on behalf of Bảo; the final runs (2026-12-22) were made by Phước, first during the review of #92 (`0633e59`) and then with the fix of #128 (`83c75e0`). No personal manual execution is asserted.

## 0. Prepare the environment

| Environment | Actual value |
|---|---|
| Tested commit | `83c75e0` on `fix/forum-publish-pa4`, which has the application code of `main` 97440b0 and the fixes of #128, #135 and #136 |
| Pull request | [#92](https://github.com/Trananhkhoa2929/ImpactHub/pull/92) (merged) and the fix of #128, [PR #134](https://github.com/Trananhkhoa2929/ImpactHub/pull/134) |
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
| [forum.spec.ts](../../../demo-ui/e2e/forum.spec.ts) | Browser tests of search, publication, editing, deletion and hidden posts against the real API |
| [0009_post_campaign.sql](../../../database/migrations/0009_post_campaign.sql) | Optional campaign of a post |
| [0008_forum_publish_at_once.sql](../../../database/migrations/0008_forum_publish_at_once.sql), [its test](../../../server/test/forum-migration.integration.test.js) | Removes the Pending and Rejected post states from the database |

### 2.2 Feature status

All listed use cases are Must. “Partial verification” below means implementation is present, not that every acceptance criterion passed.

| UC | Feature | Verification |
|---|---|---|
| UC-05 | Browse and open public posts | Unit, API integration and the scripted cases pass, including the empty list and a failed load |
| UC-06 | Search | A guest is asked to log in; matching, unmatched and blank keywords and a failed search pass in the browser tests |
| UC-07 | Create posts, optional image | Validation, upload/storage failure, transaction cleanup pass; browser tests pass for the length limits, publication at once, and the refusal of WebP and GIF; the draft is kept after a failed upload or save (scripted cases) |
| UC-08 | Comment and react | Length, supported reactions, public-only rule and integration pass; the validation and save errors and one reaction per user pass in the scripted cases |
| UC-09 | Share | The copied link opens the post for a guest, a guest who selects Share is asked to log in, and a refused clipboard shows an error (scripted cases) |
| UC-14 | Moderate reports | Keep/hide/remove transitions, guards, deleted-report handling pass in unit; roles, decisions, a deleted post, the empty queue and a failed action pass in the scripted cases |
| UC-19 | Edit/delete own post | Author-only, hidden/removed guards and deletion integration pass; Edit is not offered on a hidden post (browser test); edit, cancel and delete pass in the browser test, and an edited post stays public; empty and over-long edits are refused (scripted cases) |
| UC-20 | Report another author's public post | Valid/own/duplicate/invalid/non-public checks pass in unit; API report/detail pass; the reason limits, cancellation, own and second reports pass in the browser tests |

### 2.3 Coding standards and review

Uses existing Node test conventions and suffix `.unit.test.js`; no shared scripts or global coverage configuration changed. Production changes of #92: `ForumService.js`, the shared image check in `validation.js` (WebP was already refused for campaigns), `Community.tsx`, and the removed route `@modal/(.)community/[id]`. Reviews and CI runs: see [PR #92](https://github.com/Trananhkhoa2929/ImpactHub/pull/92) and its [checks](https://github.com/Trananhkhoa2929/ImpactHub/pull/92/checks). The fix of #128 removes the approval step from the service, the API, the database and the administrator pages; review and CI: [PR #134](https://github.com/Trananhkhoa2929/ImpactHub/pull/134).

### 2.4 Static analysis

| Command | Scope | Result | Evidence |
|---|---|---|---|
| `npm run lint` (server) | JavaScript syntax | Passed | [log](../evidence/f02-forum/final-83c75e0/server-lint.log) |
| `npm run lint` (demo-ui) | ESLint | Passed | [log](../evidence/f02-forum/final-83c75e0/web-lint.log) |
| `npm run build` (demo-ui) | Next.js build | Passed | [log](../evidence/f02-forum/final-83c75e0/web-build.log) |

### 2.5 Deviations from PA3

| PA3 reference | Actual behavior and impact |
|---|---|
| Post title | Posts have an optional title (up to 160 characters), which PA3 Table 4.3.3 does not have. Extension: a post without a title is listed under the start of its text. |
| Post campaign | A post can carry one approved campaign of its author (`post.campaign_id`, migration 0009), which PA3 Table 4.3.3 does not have. Extension: the post shows the name and funding progress of the campaign under its photo, and the bar opens the campaign page. The bar is hidden while the campaign is not public. The form lists only the approved campaigns of the author, and the API refuses any other campaign. The campaign is chosen when the post is created and cannot be changed later. |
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

| Metric | Result |
|---|---|
| Framework | Node built-in node:test, assert; c8 12 |
| Exact unit command (server) | `node --test test/forum-service.unit.test.js` |
| Exact coverage command (server) | `npx --no-install c8 --all --include=src/services/ForumService.js --reporter=text --reporter=json-summary --reports-dir=/tmp/pa5-forum-cov node --test test/forum-service.unit.test.js` |
| Coverage scope | ForumService.js alone; repository, routes, frontend and other business services excluded; not project-wide coverage |
| Total / passed / failed / skipped | 28 / 28 / 0 / 0 |
| Statements | 175/175 (100%) |
| Branches | 104/105 (99.04%) |
| Functions | 16/16 (100%) |
| Evidence | [Unit and coverage log](../evidence/f02-forum/final-83c75e0/coverage.log) |

Shared project runs: [unit](../evidence/f02-forum/final-83c75e0/project-unit.log) 66/66 (includes the 28 above, do not add twice); [integration](../evidence/f02-forum/final-83c75e0/integration.log) 113/113 (isolated PGlite). Named integration tests cover native public list/detail, search authorization, multipart image, report validation, reactions, comment length, report detail, publication and editing, moderation workflow, author deletion and the migration of the old states. These are API/integration, not manual or browser evidence.

### 3.5 Automated system tests

No minimum is assigned for the forum; the team's minimum belongs to UC-02 and UC-16. [forum.spec.ts](../../../demo-ui/e2e/forum.spec.ts) has twelve browser scenarios:

| UC / PA4 case | Scenario | Result |
|---|---|---|
| UC-06 / TC-F02-02 | A guest who searches is asked to log in and sees no results | Pass |
| UC-06 / TC-F02-02 | Matching keyword, keyword without a match, blank keyword | Pass |
| UC-07 / TC-F02-03 | 0 characters, 3 spaces and 5,001 characters are refused and the form stays open; 1, 2, 4,999 and 5,000 characters are published; a guest finds each post with its full text in the Forum list (long texts behind “Continue reading”) | Pass |
| UC-07 / TC-F02-04 (file type only) | Share a story opens the form; PNG is accepted, WebP and GIF are refused | Pass |
| UC-19 / TC-F02-09 | Cancel an edit, save an edit, open the saved link as a guest, see the new text in the list, cancel and confirm the deletion; the deleted post is in neither the list nor the search | Pass |
| UC-19 / TC-F02-18 (hidden post only) | Edit is offered on a public post and not on a hidden post | Pass |
| UC-20 / TC-F04-15 | Reasons of 1, 499 and 500 characters are sent and reach the administrator; an empty reason, 3 spaces and 501 characters are refused; Cancel records nothing | Pass |
| UC-20 / TC-F04-16 (without the case of a post that is no longer public) | A guest and the author see no Report button; their requests and a second report are refused | Pass |
| UC-09 / TC-F02-08 (guest only) | A guest who selects Share is asked to log in | Pass |
| UC-08 / TC-F02-06 (empty comment only) | An empty comment and spaces only show the validation error | Pass |
| UC-06 / TC-F02-14 | A failed search shows an error and no old results | Pass |
| UC-14 / TC-F04-18 | The report of a deleted post is shown as unavailable and dismissed when the administrator opens it | Pass |

The whole browser suite passed 38/38 against a production build ([log](../evidence/f02-forum/final-83c75e0/browser.log)). After the merge of #134 it passed 38/38 again on `main` 9aaf68f ([log](../evidence/f02-forum/main-9aaf68f/browser.log)), with server unit 81/81 ([log](../evidence/f02-forum/main-9aaf68f/project-unit.log)) and integration 113/113 ([log](../evidence/f02-forum/main-9aaf68f/integration.log)). The scenarios marked “only” cover a part of their PA4 case. The manual cases stay Not run. The first attempt was blocked by a missing Chromium ([browser blocker](../evidence/f02-forum/browser-blocker.md)).

### 3.6 PA4 cases in a scripted browser run

The script [run/cases.mjs](../evidence/f02-forum/run/cases.mjs) runs TC-F02-01 to TC-F02-18 and TC-F04-15 to TC-F04-21 in Chrome against the real API, with the fixtures of PA4 Table 2.5 and the expected results of PA4 unchanged. Phước started the runs on 2026-12-22 with Claude Code; they are not manual runs.

| Build | Cases | Pass | Fail | Log |
|---|---:|---:|---:|---|
| `main` 5c8aefb (first run) | 25 | 21 | 4 (TC-F02-06, TC-F02-08, TC-F02-14, TC-F04-18) | [log](../evidence/f02-forum/run/pa4-cases-main-5c8aefb.log) |
| `4f515b5` (with the fixes) | 25 | 25 | 0 | [log](../evidence/f02-forum/run/pa4-cases-4f515b5.log) |
| `4f515b5`, native PostgreSQL 17.12 | 25 | 25 | 0 | [log](../evidence/f02-forum/run/pa4-cases-4f515b5-postgresql.log) |
| `main` 1bbe539 (after the merge of #141) | 25 | 25 | 0 | [log](../evidence/f02-forum/run/pa4-cases-main-1bbe539.log) |

Regression on `4f515b5`: server unit 100/100 and PGlite integration 120/120 ([log with coverage](../evidence/f02-forum/regression-4f515b5/unit-integration-coverage.log)); campaign and donation suites on native PostgreSQL 22/22 ([log](../evidence/f02-forum/regression-4f515b5/native-postgresql.log)); Playwright 50/50 ([log](../evidence/f02-forum/regression-4f515b5/playwright.log)); donation cases of PA4 32/32 ([log](../evidence/f02-forum/regression-4f515b5/donation-cases.log)); campaign cases of PA4 48 Pass and 1 Blocked of 49 ([log](../evidence/f02-forum/regression-4f515b5/campaign-cases.log)). The Blocked case TC-F03-20 stopped because the test server did not start in time while several suites ran together; it passed when it was run again alone ([log](../evidence/f02-forum/regression-4f515b5/campaign-TC-F03-20-rerun.log)).

After the merge the Playwright suite passed 50/50 on `main` 1bbe539 ([log](../evidence/f02-forum/main-1bbe539/playwright.log)), with server unit 100/100 and integration 120/120.

### 3.3 Defects

| Defect | PA4 case | Severity | Found by | Status |
|---|---|---|---|---|
| WebP was accepted for a post image | TC-F02-04 | Not set | Review of #92 | Fixed in #92 |
| The length message differed from PA4 | TC-F02-03 | Not set | Review of #92 | Fixed in #92 |
| [#125](https://github.com/Trananhkhoa2929/ImpactHub/issues/125) Share a story and Search opened an empty story panel | TC-F02-02, TC-F02-03 | High | Browser test | Fixed in #92; closed after the retest on `main` 2b332cf |
| [#126](https://github.com/Trananhkhoa2929/ImpactHub/issues/126) Guests could search; an empty keyword listed all stories | TC-F02-02 | Medium | Review of #92 | Fixed in #92; closed after the retest on `main` 2b332cf |
| [#127](https://github.com/Trananhkhoa2929/ImpactHub/issues/127) Edit shown on a hidden post; the form accepted WebP and GIF | TC-F02-18, TC-F02-04 | Low | Review of #92 | Fixed in #92; closed after the retest on `main` 2b332cf |
| [#128](https://github.com/Trananhkhoa2929/ImpactHub/issues/128) New and edited posts are not public until approval | TC-F02-03, TC-F02-09 | Medium | Review of #92 | Fixed in #134; closed after the retest on `main` 9aaf68f |
| [#135](https://github.com/Trananhkhoa2929/ImpactHub/issues/135) The report dialog differs from PA3 Table 8.7 | TC-F04-15, TC-F04-16 | Medium | Comparison with PA3 and PA4 | Fixed in #134; closed after the retest on `main` 9aaf68f |
| [#136](https://github.com/Trananhkhoa2929/ImpactHub/issues/136) The Forum list shows old text after an edit and not the full text | TC-F02-09, TC-F02-03 | Medium | Comparison with PA3 and PA4 | Fixed in #134; closed after the retest on `main` 9aaf68f |
| [#137](https://github.com/Trananhkhoa2929/ImpactHub/issues/137) An empty comment shows no validation error | TC-F02-06 | Low | Scripted system test | Fixed in [#141](https://github.com/Trananhkhoa2929/ImpactHub/pull/141); closed after the retest on `main` 1bbe539 |
| [#138](https://github.com/Trananhkhoa2929/ImpactHub/issues/138) A guest gets a share link without logging in | TC-F02-08 | Low | Scripted system test | Fixed in [#141](https://github.com/Trananhkhoa2929/ImpactHub/pull/141); closed after the retest on `main` 1bbe539 |
| [#139](https://github.com/Trananhkhoa2929/ImpactHub/issues/139) A failed search shows old results instead of an error | TC-F02-14 | Medium | Scripted system test | Fixed in [#141](https://github.com/Trananhkhoa2929/ImpactHub/pull/141); closed after the retest on `main` 1bbe539 |
| [#140](https://github.com/Trananhkhoa2929/ImpactHub/issues/140) Reports of a deleted post are closed before an administrator opens them | TC-F04-18 | Medium | Scripted system test | Fixed in [#141](https://github.com/Trananhkhoa2929/ImpactHub/pull/141); closed after the retest on `main` 1bbe539 |

### 3.1–3.2 Results

| Level | Planned | Executed | Passed | Failed | Blocked | Report |
|---|---:|---:|---:|---:|---:|---|
| Feature unit | 28 | 28 | 28 | 0 | 0 | Unit log |
| Shared integration (all project) | 120 | 120 | 120 | 0 | 0 | [Regression log](../evidence/f02-forum/regression-4f515b5/unit-integration-coverage.log) (with the unit tests) |
| Forum browser scenarios | 12 | 12 | 12 | 0 | 0 | Browser log |
| PA4 cases, scripted browser run | 25 | 25 | 25 | 0 | 0 | [Section 3.6](#36-pa4-cases-in-a-scripted-browser-run) |
| PA4 cases on native PostgreSQL | 25 | 25 | 25 | 0 | 0 | [Log](../evidence/f02-forum/run/pa4-cases-4f515b5-postgresql.log) |

PA4 exit criteria: executed automated pass rate is 100% for the reported suites; no forum defect of severity Critical or High is open; all-Must execution, manual pass rate, final shared regression and NFR measurement are not yet established. No overall release acceptance claim.

## 4. Submission

Feature unit/coverage, project unit/integration, browser tests, server/frontend lint and frontend build passed on `83c75e0`. The manual cases are pending. No secrets or generated coverage directories included.

## 7. AI usage log

| Member | Tool | Purpose | Verification |
|---|---|---|---|
| Hồng Gia Bảo | ChatGPT | Inspect assignment, generate targeted unit tests, run checks, map PA4 cases, draft feature report | Actual commands and logs; distinguish mocked unit, PGlite integration, blocked browser and unexecuted manual tests. Human review pending. |
| Lê Nho Duy Phước | Claude Code | Fix the PA4 differences in search, images, hidden posts (#92) publication (#128), reports (#135) and the Forum list (#136), run the 25 PA4 cases in a scripted browser run and fix #137 to #140, write the browser tests, rerun the checks, update this report and the checklist | [To be completed by Phước] |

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
