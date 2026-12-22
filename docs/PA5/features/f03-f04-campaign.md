# PA5 - F03 / F04-campaign Campaign management and approval

Developer: Lê Nho Duy Phước (24127508) | Reviewer: Nguyễn Trần Phương Thúy | Use cases: UC-04, UC-10, UC-11, UC-12, UC-13

Status: the automated checks below were run on 21/12/2026 by Claude Code on behalf of Phước. Manual tests, native PostgreSQL, the deployed environment (E2) and the review of this report are still open. See [team assignments](../ASSIGNMENTS.md).

The 49 PA4 cases were run again on `main` `1bbb7d5` with the expected results of PA4: **36 passed and 13 failed**. The fixes are in [PR #113](https://github.com/Trananhkhoa2929/ImpactHub/pull/113); the retest on `main` follows after its merge. This replaces the earlier statement that all 49 passed (section 3.5).

## 0. Prepare the environment

| Environment | Actual value |
|---|---|
| Tested commit / branch | Unit tests, coverage and planted errors: `5a22b46` on `docs/pa5-f03-f04-campaign`. Integration, lint and build: `4e73819`. Browser scenarios: `6063acd`. PA4 cases: `afa40c0`. All of them have the application code of `main` `1bbb7d5`; the branch adds only tests and documents. |
| Runtime and package manager versions | Node 25.2.1, npm 11.6.2, macOS. The repository guide and CI use Node 24. |
| Install / setup commands | `npm ci` in `server/` and `demo-ui/`; no `.env.test` |
| Build command and result | `cd demo-ui && npm run build`: passed ([log](../evidence/f03-f04-campaign/web-build.log)) |
| Start command / required services | `npm start` in `server/`, `npm start` in `demo-ui/`. The tests use an embedded PGlite database and a stub or local folder for images. Native PostgreSQL and Cloudinary were not used. |
| Test environment (PA4 Table 2.3) | E1 (local) for every result in this report. Nothing was run on E2 (deployed). |

## 2. Implementation

### 2.1 Source code and structure

Flow: page (`Campaigns.tsx`, `Workspace.tsx`) → state and API calls (`model.ts`) → `/api/web/campaigns…` (`web.js`: role check and input check) → service (ownership, transaction, audit) → domain class (fields and status changes) → repository (SQL).

| Source file | Responsibility | PA3 component |
|---|---|---|
| [Campaign.js](../../../server/src/domain/Campaign.js) | Campaign fields (BR-02), status changes (BR-09), donation rule (BR-10) | Campaign Module, class C3 |
| [CampaignReview.js](../../../server/src/domain/CampaignReview.js) | Record of one decision; a rejection needs a reason (BR-15) | Campaign Review Module, class C4 |
| [CampaignService.js](../../../server/src/services/CampaignService.js) | Create, edit, submit, close, automatic close after the deadline, cover upload and cleanup | Campaign Module |
| [CampaignReviewService.js](../../../server/src/services/CampaignReviewService.js) | Pending queue, review detail, approve or reject in one transaction | Campaign Review Module |
| [CampaignRepository.js](../../../server/src/repositories/CampaignRepository.js), [CampaignReviewRepository.js](../../../server/src/repositories/CampaignReviewRepository.js) | SQL and row locking | Repositories |
| [web.js](../../../server/src/web.js) (shared) | Endpoints used by the web app | API Application |
| [Campaigns.tsx](../../../demo-ui/src/rebuild/Campaigns.tsx) (shared) | Campaign list, detail and form | Web App |
| [Workspace.tsx](../../../demo-ui/src/rebuild/Workspace.tsx) (shared) | My campaigns, review queue and review page | Web App |

### 2.2 Feature status

| UC ID | Feature | Priority | Status | Missing behavior or limitation |
|---|---|---|---|---|
| UC-04 | Browse approved campaigns and open details | Must | Done, defect open | [#106](https://github.com/Trananhkhoa2929/ImpactHub/issues/106): Donate now is shown, disabled, on a Closed campaign. #101 is fixed. |
| UC-10 | Create a draft and submit a campaign | Must | Done, defects open | [#107](https://github.com/Trananhkhoa2929/ImpactHub/issues/107), [#108](https://github.com/Trananhkhoa2929/ImpactHub/issues/108), [#110](https://github.com/Trananhkhoa2929/ImpactHub/issues/110): goal and end date missing in My campaigns, no submission screen, errors not at the fields. #96, #97 and #100 are fixed. |
| UC-11 | Edit or close own campaign | Must | Done, defects open | [#107](https://github.com/Trananhkhoa2929/ImpactHub/issues/107), [#110](https://github.com/Trananhkhoa2929/ImpactHub/issues/110), [#111](https://github.com/Trananhkhoa2929/ImpactHub/issues/111), [#112](https://github.com/Trananhkhoa2929/ImpactHub/issues/112): as above; actions that are not allowed are shown, disabled; a cancelled edit is opened again by Start a campaign. #95 is fixed. |
| UC-12 | Review submitted campaign information | Must | Done | #98, #99 and #102 are fixed. The submission date is not shown (section 2.5). |
| UC-13 | Approve or reject a campaign | Must | Done, defect open | [#109](https://github.com/Trananhkhoa2929/ImpactHub/issues/109): Cancel opens the queue instead of the review detail. #94 and #103 are fixed. |

### 2.3 Coding standards and review

Conventions: [CODE_CONVENTIONS.md](../../../CODE_CONVENTIONS.md), [CONTRIBUTING.md](../../../CONTRIBUTING.md), [.editorconfig](../../../.editorconfig), [testing guide](../../testing.md).

| PR | Reviewer | Review comment | Improvement |
|---|---|---|---|
| [#87](https://github.com/Trananhkhoa2929/ImpactHub/pull/87) show the rejection reason | Trần Anh Khoa | [Approved](https://github.com/Trananhkhoa2929/ImpactHub/pull/87#pullrequestreview-6429624797), no change requested | None needed |
| [#93](https://github.com/Trananhkhoa2929/ImpactHub/pull/93) fix the test defects | Nguyễn Trần Phương Thúy | [Approved](https://github.com/Trananhkhoa2929/ImpactHub/pull/93#pullrequestreview-6437301567), no change requested | None needed |
| [#85](https://github.com/Trananhkhoa2929/ImpactHub/pull/85) UI redesign (Thúy) | Lê Nho Duy Phước | [Login refused with the sample configuration](https://github.com/Trananhkhoa2929/ImpactHub/pull/85#discussion_r4988186986) | Fixed in `a227e77` |

### 2.4 Static analysis

| Tool / command | Scope | Issues before | Fixes | Remaining issues | Evidence |
|---|---|---|---|---|---|
| ESLint, `cd demo-ui && npm run lint` | Web app | 0 reported in this run | None needed | 0 | [log](../evidence/f03-f04-campaign/web-lint.log) |
| Syntax check, `cd server && npm run lint` | Server; a syntax check only, not a linter | 0 | None needed | 0 | [log](../evidence/f03-f04-campaign/server-lint.log) |

### 2.5 Deviations from PA3

| PA3 design reference | Actual behavior or architecture | Reason / impact |
|---|---|---|
| ADR-002, C-01: React (Vite) single-page app | The web app is a Next.js app in `demo-ui/`; the Vite client stays in `client/`. | Team decision during integration; the reason is to be confirmed by the team. The layers controller → service → repository are kept. |
| Tables 6.2.3 and 6.2.4: `POST /api/campaigns`, `POST /api/admin/campaigns/{id}/decision` | The web app calls `/api/web/campaigns…` and `/api/web/campaigns/:id/review`, and loads its lists from `/api/web/bootstrap`. The PA3 endpoints still exist. | Both paths use the same services and rules. The web app filters the review queue in the browser. |
| §4.3 and Table 6.2.6 row 6: no campaign category in the Must release | Campaigns have a category; it is chosen in the form, shown and used as a filter. | Extension. A changed category also needs a new approval. |
| Table 6.2.6 row 7: Share campaign and the Updates tab are hidden | Both are visible. The Updates tab only says that there are no updates. | Extension; F06 (Should) is not built. |
| Table 6.2.6 row 3: Donate now is shown only for an active campaign | The button is shown but disabled for other statuses. | Defect [#106](https://github.com/Trananhkhoa2929/ImpactHub/issues/106), not an accepted deviation. Fix in [PR #113](https://github.com/Trananhkhoa2929/ImpactHub/pull/113). |
| §6.2, NFR-07: errors appear under the field | Form errors appear one at a time in a message at the edge of the screen. | Defect [#110](https://github.com/Trananhkhoa2929/ImpactHub/issues/110), not an accepted deviation. Fix in [PR #113](https://github.com/Trananhkhoa2929/ImpactHub/pull/113). |
| UC-13: any administrator may review a campaign | An administrator cannot review a campaign that they organize. | Extension, so that nobody approves their own campaign. PA2 and PA3 have no such rule. |
| Table 6.2.4 row 3: the review activity panel shows the submission date | The review page shows the status but not the submission date. | Missing information for the administrator. |

## 3. Automated testing only

### 3.4 Unit tests and coverage

| Rule / UC | Test file | Scenarios | Result |
|---|---|---|---|
| UC-04, BR-09: public list, visibility, automatic close | `campaign-service.unit.test.js` | Expired campaigns closed first; the date changes at midnight in Vietnam; each status opened by a guest, another user and the organizer | Pass |
| UC-10, BR-02: create and submit | both files | Title only; complete; missing or invalid fields; end date today; failed upload; failed insert | Pass |
| UC-11, BR-09, BR-18: edit, submit, close | both files | Every status; another user; outdated status; unchanged rejected or active campaign; goal below the amount raised; replaced cover | Pass |
| UC-12: queue and review detail | `campaign-service.unit.test.js` | Existing and unknown campaign | Pass |
| UC-13, BR-04, BR-15: decision | both files | Approve; reject with and without a reason; own campaign; invalid decision; deadline passed; every status that is not pending | Pass |
| BR-10: donation rule and progress | `campaign.test.js` | Active and other statuses; progress limited to 100% | Pass |

Before this work the unit tests covered only the domain classes; both services had 0% unit coverage. The new file adds 18 tests. They check the arguments, the order of the calls, the transaction and the saved data, not only the returned value.

To check the tests, 16 errors were planted one at a time in a copy of the services, including the four of the review of [PR #105](https://github.com/Trananhkhoa2929/ImpactHub/pull/105). The tests failed for all 16: [log](../evidence/f03-f04-campaign/planted-errors.log), [script](../evidence/f03-f04-campaign/run/planted-errors.mjs).

| Metric | Actual result |
|---|---|
| Framework / version | Node built-in `node:test` (Node 25.2.1); c8 12 |
| Exact unit test command (`server/`) | `node --test test/campaign.test.js test/campaign-service.unit.test.js` |
| Exact coverage command (`server/`) | `npx --no-install c8 --all --include=src/domain/Campaign.js --include=src/domain/CampaignReview.js --include=src/services/CampaignService.js --include=src/services/CampaignReviewService.js --reporter=text node --test test/campaign.test.js test/campaign-service.unit.test.js` |
| Included source paths / exclusions and reasons | The four files above. Repositories, endpoints and the web app are excluded because they are not business logic; integration and browser tests exercise them. |
| Total / passed / failed / skipped | 33 / 33 / 0 / 0 |
| Statements covered / total (%) | 459 / 459 (100%) |
| Branches covered / total (%) | 189 / 195 (96.92%); the 6 remaining branches are in `Campaign.js` |
| Test result link | [log](../evidence/f03-f04-campaign/campaign-unit.log) |
| Coverage screenshot link | [screenshot](../evidence/f03-f04-campaign/campaign-coverage.png), [log](../evidence/f03-f04-campaign/campaign-coverage.log) |

### 3.5 Automated system tests

The team's minimum (2 use cases × 2 scenarios) belongs to UC-02 and UC-16. The scenarios below are extra evidence.

Framework: Playwright 1.66.1 with Chrome | Command: `cd demo-ui && npx playwright test` | Evidence: [log](../evidence/f03-f04-campaign/browser-e2e.log)

| UC | Scenario | Script | Assertion | Result |
|---|---|---|---|---|
| UC-12, UC-13 | Main flow: the queue and the review page | [campaign-review.spec.ts](../../../demo-ui/e2e/campaign-review.spec.ts) | Only pending campaigns are listed; summary, end date and status change are shown; a reason is required | Pass |
| UC-12 | Exception: the campaign was decided elsewhere | same file | A message is shown and the queue is refreshed | Pass |
| UC-04 | Campaign detail | same file | The end date is shown | Pass |
| UC-11 | Rejection reason for the organizer | [rejection-reason.spec.ts](../../../demo-ui/e2e/rejection-reason.spec.ts) | The reason appears only on the rejected campaign | Pass |
| UC-13 | Rejection reason for the administrator | same file | The reason appears only on the rejected campaign | Pass |
| UC-10, UC-13, UC-16 | Submit, approve and donate (shared with Thúy) | [campaign-donation.spec.ts](../../../demo-ui/e2e/campaign-donation.spec.ts) | Pending → Approved; the donation is recorded | Pass in the final run (section 3.3) |

The first five scenarios replace the data response of the API with fixed data. Only the last one uses the real API.

**PA4 test cases.** The 49 cases of UC-04 and UC-10 to UC-13 were run with a browser script against the real API, in E1. These are not manual results.

| Build | Expected results | Executed | Passed | Failed | Blocked |
|---|---|---|---|---|---|
| `main` `1bbb7d5` | PA4 | 49 | 36 | 13 | 0 |
| `main` after [PR #113](https://github.com/Trananhkhoa2929/ImpactHub/pull/113) | PA4 | Pending | | | |

Evidence: [result per case](../evidence/f03-f04-campaign/pa4-case-results.md), [every check with its actual result](../evidence/f03-f04-campaign/pa4-cases-main-1bbb7d5.log), [script and how to run it](../evidence/f03-f04-campaign/run/README.md).

Correction: this report first gave 38 of 49 on `08d9250` and 49 of 49 on `1bbb7d5`. The script of those runs used expected results weaker than PA4; for example, it accepted a disabled Donate now where PA4 asks for no Donate now (TC-F03-32). Those totals are withdrawn. The 10 defects found in those runs are still valid.

### 3.3 Defects found by automated tests

Severity follows PA4 Table 2.6. #94 to #103 were closed after a retest on `main` `1bbb7d5`. #106 to #112 stay open until the retest on `main`.

| ID / issue | Summary | Severity | Priority | Status | Found by | Fix PR | Rerun result |
|---|---|---|---|---|---|---|---|
| [#94](https://github.com/Trananhkhoa2929/ImpactHub/issues/94) | Decision saved without showing the status change first | Medium | P1 | Closed | TC-F04-07, TC-F04-08 | #93 | Pass |
| [#95](https://github.com/Trananhkhoa2929/ImpactHub/issues/95) | Rejected campaign sent again without a change | Medium | P2 | Closed | TC-F03-27 | #93 | Pass |
| [#96](https://github.com/Trananhkhoa2929/ImpactHub/issues/96) | Draft with goal 0 saved | Medium | P2 | Closed | TC-F03-04 | #93 | Pass |
| [#97](https://github.com/Trananhkhoa2929/ImpactHub/issues/97) | Cover size and type rules differ from PA4 | Medium | P2 | Closed | TC-F03-09 | #93 | Pass |
| [#98](https://github.com/Trananhkhoa2929/ImpactHub/issues/98) | Review page without summary and end date | Medium | P2 | Closed | TC-F04-02 | #93 | Pass |
| [#99](https://github.com/Trananhkhoa2929/ImpactHub/issues/99) | Outdated queue opens a decided campaign | Medium | P2 | Closed | TC-F04-04 | #93 | Pass |
| [#100](https://github.com/Trananhkhoa2929/ImpactHub/issues/100) | Missing cover not named in the error | Low | P3 | Closed | TC-F03-03 | #93 | Pass |
| [#101](https://github.com/Trananhkhoa2929/ImpactHub/issues/101) | Campaign page without the end date | Low | P3 | Closed | TC-F03-31 | #93 | Pass |
| [#102](https://github.com/Trananhkhoa2929/ImpactHub/issues/102) | Queue also lists campaigns that are not pending | Low | P3 | Closed | TC-F04-01 | #93 | Pass |
| [#103](https://github.com/Trananhkhoa2929/ImpactHub/issues/103) | Message for a missing reason differs from PA4 | Low | P3 | Closed | TC-F04-09 | #93 | Pass |
| [#106](https://github.com/Trananhkhoa2929/ImpactHub/issues/106) | Donate now shown, disabled, on a Closed campaign | Low | P2 | Open | TC-F03-23, TC-F03-32 (review by Bảo) | #113 | Pending |
| [#107](https://github.com/Trananhkhoa2929/ImpactHub/issues/107) | Goal and end date missing in My campaigns | Low | P2 | Open | TC-F03-01, TC-F03-19 | #113 | Pending |
| [#108](https://github.com/Trananhkhoa2929/ImpactHub/issues/108) | Submission screen of UC-10 not shown | Low | P2 | Open | TC-F03-01 | #113 | Pending |
| [#109](https://github.com/Trananhkhoa2929/ImpactHub/issues/109) | Cancel on the review page opens the queue | Low | P2 | Open | TC-F04-13 | #113 | Pending |
| [#110](https://github.com/Trananhkhoa2929/ImpactHub/issues/110) | Form errors not shown at the fields; wording differs from PA3 | Medium | P2 | Open | TC-F03-03, 04, 07, 17, 21 | #113 | Pending |
| [#111](https://github.com/Trananhkhoa2929/ImpactHub/issues/111) | Edit and Close shown, disabled, when not allowed | Low | P2 | Open | TC-F03-14, 23, 26, 27 | #113 | Pending |
| [#112](https://github.com/Trananhkhoa2929/ImpactHub/issues/112) | Start a campaign opens a cancelled edit again | Medium | P2 | Open | Test of the fix, no PA4 case | #113 | Pending |

**Connection error, [#114](https://github.com/Trananhkhoa2929/ImpactHub/issues/114) (owner: Trần Anh Khoa).** Some requests through the Next.js proxy ended with `read ECONNRESET`, and the app showed "Cannot connect to ImpactHub". It made the shared donation scenario fail once. A separate test showed that the API closes an idle connection after a few seconds and resets a request that arrives at that moment. It is not confirmed that every reset in the browser runs has this cause. Fixed by [#122](https://github.com/Trananhkhoa2929/ImpactHub/pull/122) and closed after a retest on `main` `2b332cf`.

### 3.1–3.2 Automated results for the report owner

| Level | Planned | Executed | Passed | Failed | Blocked | Not run / reason | Report link |
|---|---|---|---|---|---|---|---|
| Unit (this feature) | 33 | 33 | 33 | 0 | 0 | | [log](../evidence/f03-f04-campaign/campaign-unit.log) |
| Unit (whole server, includes the 33) | 49 | 49 | 49 | 0 | 0 | | [log](../evidence/f03-f04-campaign/project-unit.log) |
| Automated integration (whole server, PGlite) | 77 | 77 | 77 | 0 | 0 | | [log](../evidence/f03-f04-campaign/project-integration.log) |
| Native PostgreSQL integration | Not counted | 0 | 0 | 0 | 0 | Not run: no isolated PostgreSQL test databases | |
| Automated system (this feature, includes 1 shared scenario) | 6 | 6 | 6 | 0 | 0 | | [log](../evidence/f03-f04-campaign/browser-e2e.log) |
| PA4 cases by browser script (`main` `1bbb7d5`, E1) | 49 | 49 | 36 | 13 | 0 | | [results](../evidence/f03-f04-campaign/pa4-case-results.md) |
| Manual system tests | 49 | 0 | 0 | 0 | 0 | Not run | |
| System tests on E2 (deployed) | 49 | 0 | 0 | 0 | 0 | Not run | |

The feature's unit tests do not include the shared suites of the other members. Do not add the first two rows.

PA4 exit criteria. They apply to the whole test cycle on E2, so this report does not claim that any of them is met. It gives only the local (E1) data of these five use cases:

| Criterion (PA4 §2.6) | Data from this report |
|---|---|
| 100% of the Must-have cases executed | 49 of 49 executed by script in E1; none on E2 and none manually. |
| At least 90% of the executed cases pass | Not reached on `main` `1bbb7d5`: 36 of 49 (73.5%). |
| No open Critical or High defect; every failed case has a defect ID | No Critical or High defect found. All 13 failed cases have an issue. |
| The regression suite passes after the last fix | Pending: it runs after the merge of PR #113. |
| NFR-01 to NFR-07 measured | Not assessed in this report. |

## 4. Submit the feature PR

- [x] Build, lint, tests and coverage run after the last code change.
- [x] PR for this report and the unit tests: [#105](https://github.com/Trananhkhoa2929/ImpactHub/pull/105); [CI runs](https://github.com/Trananhkhoa2929/ImpactHub/pull/105/checks).
- [ ] Review of Hồng Gia Bảo addressed: the expected results, the script and the unit tests are done; the retest after PR #113 is pending.
- [ ] Final build, lint, tests and coverage on `main` after PR #113.

## 7. AI usage log

| Member | Tool | Task / purpose | How output was verified and changed |
|---|---|---|---|
| Lê Nho Duy Phước | Claude Code (Claude Opus 5.5) | Run the 49 PA4 cases with a browser script, write the defect issues, fix the defects (#93, #113), write the service unit tests and draft this report | [To be completed by Phước] |

## Handoff to report owner

PR: [#105](https://github.com/Trananhkhoa2929/ImpactHub/pull/105) | Outstanding issues: #106 to #112 (fix in #113) | Not ready for the final report: the retest after #113, manual tests, native PostgreSQL and E2 are pending
