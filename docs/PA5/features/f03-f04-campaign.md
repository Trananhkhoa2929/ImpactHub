# PA5 - F03 / F04-campaign Campaign management and approval

Developer: Lê Nho Duy Phước (24127508) | Reviewer: Nguyễn Trần Phương Thúy | Use cases: UC-04, UC-10, UC-11, UC-12, UC-13

Status: the automated checks below were run on 21/12/2026 by Claude Code on behalf of Phước. Manual tests, native PostgreSQL, the deployed environment (E2) and the review of this report are still open. See [team assignments](../ASSIGNMENTS.md).

The defect fixes ([PR #93](https://github.com/Trananhkhoa2929/ImpactHub/pull/93)) are merged. The 49 PA4 cases were repeated on `main` `1bbb7d5` and all passed.

## 0. Prepare the environment

| Environment | Actual value |
|---|---|
| Tested commit / branch | Unit, integration, lint and build: `4e73819` on `docs/pa5-f03-f04-campaign`, which is `main` `1bbb7d5` + the new unit tests and this report. Browser scenarios: `6063acd`, which has the same source code. PA4 cases: `main` `1bbb7d5`. |
| Runtime and package manager versions | Node 25.2.1, npm 11.6.2, macOS. The repository guide asks for Node 24 and CI uses Node 20. |
| Install / setup commands | `npm ci` in `server/` and `demo-ui/`; no `.env.test` |
| Build command and result | `cd demo-ui && npm run build`: passed ([log](../evidence/f03-f04-campaign/web-build.log)) |
| Start command / required services | `npm start` in `server/`, `npm start` in `demo-ui/`. The tests use an embedded PGlite database and a stub or local folder for images. Native PostgreSQL and Cloudinary were not used. |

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
| UC-04 | Browse approved campaigns and open details | Must | Done | None known; #101 is fixed. |
| UC-10 | Create a draft and submit a campaign | Must | Done | None known; #96, #97 and #100 are fixed. |
| UC-11 | Edit or close own campaign | Must | Done | None known; #95 is fixed. |
| UC-12 | Review submitted campaign information | Must | Done | #98, #99 and #102 are fixed. The submission date is not shown (section 2.5). |
| UC-13 | Approve or reject a campaign | Must | Done | None known; #94 and #103 are fixed. |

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
| Table 6.2.6 row 3: Donate now is shown only for an active campaign | The button is shown but disabled for other statuses. | Same rule (BR-10), different display. |
| §6.2, NFR-07: errors appear under the field | Form errors appear one at a time in a message at the edge of the screen. | The message names the field, but the user does not see all errors at once. |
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

Before this work the unit tests covered only the domain classes; both services had 0% unit coverage. The new file adds 17 tests. As a check of the tests, 10 errors were planted one at a time in a copy of the services; the new tests failed for all 10.

| Metric | Actual result |
|---|---|
| Framework / version | Node built-in `node:test` (Node 25.2.1); c8 12 |
| Exact unit test command (`server/`) | `node --test test/campaign.test.js test/campaign-service.unit.test.js` |
| Exact coverage command (`server/`) | `npx --no-install c8 --all --include=src/domain/Campaign.js --include=src/domain/CampaignReview.js --include=src/services/CampaignService.js --include=src/services/CampaignReviewService.js --reporter=text node --test test/campaign.test.js test/campaign-service.unit.test.js` |
| Included source paths / exclusions and reasons | The four files above. Repositories, endpoints and the web app are excluded because they are not business logic; integration and browser tests exercise them. |
| Total / passed / failed / skipped | 32 / 32 / 0 / 0 |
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

**PA4 test cases.** The 49 cases of UC-04 and UC-10 to UC-13 were also run with a browser script against the real API: [results per case](../evidence/f03-f04-campaign/pa4-case-results.md). The script is not part of the repository. These are not manual results.

| Run | Build | Executed | Passed | Failed |
|---|---|---|---|---|
| First run | `main` `08d9250` | 49 | 38 | 11 |
| Retest of the fixes | PR #93 `b258fc0` | 49 | 49 | 0 |
| Retest after the merge | `main` `1bbb7d5` | 49 | 49 | 0 |

The last row is the first complete run without an interruption. Three earlier runs on the same build were stopped in 1 to 3 cases by the test setup: the computer went to sleep during the first one, and the test proxy reused a connection that the API had already closed in at least one of the others. Every case completed in at least one of those runs, and no expected result failed. For the last run the test proxy opened a new connection for each request.

### 3.3 Defects found by automated tests

Severity follows PA4 Table 2.6. The issues were closed after the retest on `main` `1bbb7d5`.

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

**Open observation, no issue yet.** In the first full browser run the shared donation scenario failed because one request through the Next.js proxy ended with `read ECONNRESET`, and the app showed "Cannot connect to ImpactHub". It passed in the second run of the same commit. The same `ECONNRESET` stopped two cases in a later run of the PA4 script, in its own proxy. It did not occur in the next full run, in which that proxy did not reuse connections. This suggests that the API closes an idle connection just before a proxy uses it again; a fix in the application has not been tried. The server start-up is shared code, so the CI and deployment owner should check it.

### 3.1–3.2 Automated results for the report owner

| Level | Planned | Executed | Passed | Failed | Blocked | Not run / reason | Report link |
|---|---|---|---|---|---|---|---|
| Unit (this feature) | 32 | 32 | 32 | 0 | 0 | | [log](../evidence/f03-f04-campaign/campaign-unit.log) |
| Unit (whole server, includes the 32) | 48 | 48 | 48 | 0 | 0 | | [log](../evidence/f03-f04-campaign/project-unit.log) |
| Automated integration (whole server, PGlite) | 77 | 77 | 77 | 0 | 0 | | [log](../evidence/f03-f04-campaign/project-integration.log) |
| Native PostgreSQL integration | Not counted | 0 | 0 | 0 | 0 | Not run: no isolated PostgreSQL test databases | |
| Automated system (this feature, includes 1 shared scenario) | 6 | 6 | 6 | 0 | 0 | | [log](../evidence/f03-f04-campaign/browser-e2e.log) |
| PA4 cases by browser script (`main` `1bbb7d5`) | 49 | 49 | 49 | 0 | 0 | | [results](../evidence/f03-f04-campaign/pa4-case-results.md) |

The feature's unit tests do not include the shared suites of the other members. Do not add the first two rows.

PA4 exit criteria, for these five use cases only:

| Criterion (PA4 §2.6) | Assessment |
|---|---|
| 100% of the Must-have cases executed | Executed by script in the local environment. Manual execution and the run on E2 are pending. |
| At least 90% of the executed cases pass | Met on `main` `1bbb7d5` (49/49). The first run on `08d9250` did not meet it (38/49, 77.6%). |
| No open Critical or High defect; every failed case has a defect ID | Met: the 10 defects are Medium or Low and are closed, and all 11 failed cases have an issue. |
| The regression suite passes after the last fix | Met locally on `main` `1bbb7d5` for the cases of this feature. |
| NFR-01 to NFR-07 measured | Not assessed in this report. |

## 4. Submit the feature PR

- [x] Build, lint, tests and coverage run after the last code change.
- [ ] Open the PR for this report and the unit tests.
- [ ] CI run on that PR: pending.
- [ ] Review comments addressed: pending.

## 7. AI usage log

| Member | Tool | Task / purpose | How output was verified and changed |
|---|---|---|---|
| Lê Nho Duy Phước | Claude Code (Claude Opus 5.5) | Run the 49 PA4 cases with a browser script, write the defect issues, fix the defects (#93), write the service unit tests and draft this report | [To be completed by Phước] |

## Handoff to report owner

PR: pending | Outstanding issues: the connection error in section 3.3 | Ready for review: yes for the automated part; manual tests, native PostgreSQL and E2 are pending
