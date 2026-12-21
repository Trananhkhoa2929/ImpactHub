# PA5 - F03 / F04-campaign Campaign management and approval

Developer: Lê Nho Duy Phước (24127508) | Reviewer: Nguyễn Trần Phương Thúy | Use cases: UC-04, UC-10, UC-11, UC-12, UC-13

> Assignment status: prepared, not executed by the assigned owner. No results, coverage values or contributions are asserted by this handout. See [team assignments](../ASSIGNMENTS.md).

### Assigned scope

Campaign list/detail, draft, submit, edit, resubmit, close, deadline/status transitions, admin approval/rejection and rejection reasons. Reported-post moderation belongs to Bao. Coordinate campaign progress display assertions with Thuy.

Suggested branch: `docs/pa5-f03-f04-campaign`. Use the agreed integration base (currently `a64a8c4` on `feat-change-overall-ui`); confirm the final base before branching. Use existing code and tests, assess behavior, fix gaps and capture your own evidence. Do not reimplement a working module merely to claim ownership.

Business-rule checklist:

- Title-only draft versus complete submission; valid target amount, image and deadline.
- Ownership and valid status transitions for edits, resubmission and closure.
- Only an administrator approves/rejects; rejection requires a reason visible to the organizer.
- Only eligible public campaign states accept donations; expired approval is refused.
- An active campaign edit follows the reapproval rules; a closed campaign stays read-only/public.

Unit-test gap to assess: Reuse and extend server/test/campaign.test.js, but inspect coverage of CampaignService and CampaignReviewService as well as the domain. Existing domain assertions alone do not prove coverage of both business services. Native campaign-api.integration.test.js must run through the guarded PostgreSQL npm script.

System-test responsibility: Own campaign-side evidence and mapping in the existing rejection-reason.spec.ts and shared campaign-donation.spec.ts. Coordinate the shared end-to-end run with Thuy and count it once in the final system summary. Khoa and Thuy own the separate minimum 2-UC x 2-scenario matrix.

Additional shared responsibility: Own PA5 consolidation: collect the four feature reports, merge feature status and design deviations, check PA4 traceability/exit-criteria claims with the testing owners, and consolidate contribution, retrospective and slide structure. Obtain each member's actual effort/contribution/AI notes instead of assigning fictional percentages or results.

Starting commands (run locally; these are not claimed results):

```powershell
cd server
npm run lint
node --test test/campaign.test.js
npm run test:integration
# Only with the two isolated PostgreSQL test URLs configured:
# npm run test:integration:postgres
cd ../demo-ui
npm run lint
npm run build
$env:PLAYWRIGHT_CHANNEL="msedge"
npm run test:e2e -- e2e/rejection-reason.spec.ts --workers=1
```

`test:unit` and `test:integration` select project-wide suites. Count only identified feature tests in your feature summary, and label shared runs as shared. Coordinate feature-scoped, unit-only coverage commands before reporting unit coverage: the existing `npm run test:coverage` mixes unit and integration and includes the whole backend. Do not overwrite the shared coverage configuration independently.

Before your own run, report status as `Not run - owner execution pending`. Read the PA4 exit criteria rather than inventing a coverage target. Complete the template below with actual results.

---

> This is the assigned feature copy; keep this file in its current repository path. Complete sections in order. Replace placeholders with actual results. Use `Not run — reason` for missing runs and `N/A — reason` only when not applicable. Manual testing and Excel updates are outside this checklist.

## 0. Prepare the environment

- [ ] Read the README, PA3 design, PA4 test plan and assigned requirements. Identify business rules and exit criteria.
- [ ] Sync with the agreed base branch and create a feature branch. Record the tested commit with `git rev-parse HEAD` after committing the code under test.
- [ ] Follow repo instructions to install dependencies and configure an isolated test environment. Use test data only; never commit secrets or expose keys in screenshots.
- [ ] Check existing scripts, test configuration and CI before adding tools. Coordinate missing shared setup with the team. For npm projects, `npm run` lists scripts.
- [ ] Save evidence under `docs/PA5/evidence/f03-f04-campaign/`. Link files relative to this Markdown or use accessible PR/CI links.

| Environment | Actual value |
|---|---|
| Tested commit / branch | |
| Runtime and package manager versions | |
| Install / setup commands | |
| Build command and result | |
| Start command / required services | |

## 2. Implementation

### 2.1 Source code and structure

Describe the feature flow from entry point to business logic and data access. Link actual files.

| Source file / permalink | Responsibility | PA3 component |
|---|---|---|
| [server/src/domain/Campaign.js](../../../server/src/domain/Campaign.js) | Campaign validation and lifecycle | Campaign domain |
| [server/src/services/CampaignService.js](../../../server/src/services/CampaignService.js) | Create/update/submit/close workflows | Campaign management |
| [server/src/services/CampaignReviewService.js](../../../server/src/services/CampaignReviewService.js) | Admin approval/rejection workflows | Campaign approval |
| [demo-ui/src/rebuild/Campaigns.tsx](../../../demo-ui/src/rebuild/Campaigns.tsx) | Campaign UI; shared with donation checkout | Web App |
| [demo-ui/src/rebuild/Workspace.tsx](../../../demo-ui/src/rebuild/Workspace.tsx) | Organizer/admin campaign screens; shared file | Web App |

### 2.2 Feature status

| UC ID | Feature | Priority | Done / Partial / Not done | Missing behavior or limitation |
|---|---|---|---|---|
| UC-04 | Browse approved campaigns and open details | Must | [assess] | [record actual gaps] |
| UC-10 | Create a draft and submit a campaign | Must | [assess] | [record actual gaps] |
| UC-11 | Edit or close own campaign | Must | [assess] | [record actual gaps] |
| UC-12 | Review submitted campaign information | Must | [assess] | [record actual gaps] |
| UC-13 | Approve or reject a campaign | Must | [assess] | [record actual gaps] |

### 2.3 Coding standards and review — finalize after step 4

Conventions and configuration files: [links]

| PR link | Reviewer | Review comment link | Improvement / fix commit |
|---|---|---|---|
| | | | |

### 2.4 Static analysis

- [ ] Run the repo lint/static analysis command. Fix issues in your scope, rerun and attach the latest screenshot. Report unrelated failures separately.

| Tool / command | Scope | Issues before | Fixes | Remaining issues | Screenshot |
|---|---|---|---|---|---|
| | | | | | |

### 2.5 Deviations from PA3

| PA3 design reference | Actual behavior or architecture | Reason / impact |
|---|---|---|
| | | |

## 3. Automated testing only

### 3.4 Unit tests and coverage

- [ ] List business rules. Write assertions for valid, invalid, boundary and exception cases where relevant. Isolate external dependencies using the repo test conventions.
- [ ] Run feature tests. Investigate failures, record defects below, fix and rerun. Do not weaken assertions to obtain a pass.
- [ ] Run coverage for the entire assigned business logic scope, including untested files. Check the report file list. If only project-wide data is available, label it clearly rather than attributing it to the feature.
- [ ] Capture the test result and coverage screenshot showing statement and branch metrics.

| Rule / UC | Test file and test name | Input / scenario | Expected behavior | Result |
|---|---|---|---|---|
| | | | | |

| Metric | Actual result |
|---|---|
| Framework / version | |
| Exact unit test command | |
| Exact coverage command | |
| Included source paths / exclusions and reasons | |
| Total / passed / failed / skipped | |
| Statements covered / total (%) | |
| Branches covered / total (%) | |
| Test result link | |
| Coverage screenshot link | |

### 3.5 Automated system tests — assigned owners only

- [ ] Confirm selected UC with the team. Across the project, automate at least two UCs with at least two scenarios each.
- [ ] Prepare repeatable test data, run the application and execute the automated scenarios. Assert the observable outcome, then clean up test data.

Framework: [tool] | Setup / run commands: [commands]

| UC | Scenario | Script link | Assertion | Result / evidence |
|---|---|---|---|---|
| | Main flow | | | |
| | Alternative or exception | | | |

### 3.3 Defects found by automated tests

| ID / issue | Summary | Severity | Priority | Status | Found by test ID | Fix PR | Rerun result |
|---|---|---|---|---|---|---|---|
| | | | | | | | |

### 3.1–3.2 Automated results for the report owner

Use the final run for counts. Do not count reruns twice. Link detailed test results above. Leave manual results to the manual testing owner.

| Level | Planned | Executed | Passed | Failed | Blocked | Not run / reason | Report link |
|---|---|---|---|---|---|---|---|
| Unit | | | | | | | |
| Automated integration | | | | | | | |
| Automated system | | | | | | | |

Relevant PA4 exit criteria and evidence: [criterion → met / not met / not assessed, reason]

## 4. Submit the feature PR (workflow step, not PA5 Deployment)

- [ ] Run build, lint, tests and coverage again after the last code change. Refresh screenshots and tested commit.
- [ ] Push code, tests, this report and evidence. Open a PR and request review. Do not commit secrets, local environments or bulky generated coverage directories.
- [ ] Check CI build and unit tests on the PR. Link the actual run: [URL / pending / reason]. Report failures to the CI owner.
- [ ] Address review comments, rerun affected checks and complete section 2.3. Verify links from the repository view.

## 7. AI usage log

Record significant uses, including AI-generated code, tests or documentation. If none, state that only when true.

| Member | Tool | Task / purpose | How output was verified and changed |
|---|---|---|---|
| | | | |

## Handoff to report owner

PR: [link] | Outstanding issues: [links] | Ready for review: [yes/no]

Shared tasks, once per team: consolidate PA5 including separate manual results, rerun project-wide business logic coverage (do not average feature percentages), verify E2E minimum and PA4 criteria, document CI configuration and successful PR run, release/deployment, guide, demo video, contribution, retrospective and slides.
