# PA5 - F05 Donation and progress tracking

Developer: Nguyễn Trần Phương Thúy (24127248) | Reviewer: Lê Nho Duy Phước | Use cases: UC-16, UC-17, UC-18

> Assignment status: prepared, not executed by the assigned owner. No results, coverage values or contributions are asserted by this handout. See [team assignments](../ASSIGNMENTS.md).

### Assigned scope

Mandatory demo-wallet donation, balance/amount validation, successful-only history, campaign progress, privacy, authorization, idempotency and rollback. Record VNPay sandbox and wallet top-up separately as extensions; the PA3 BR-21 no-top-up baseline needs an explicit deviation entry.

Suggested branch: `docs/pa5-f05-donation`. Use the agreed integration base (currently `a64a8c4` on `feat-change-overall-ui`); confirm the final base before branching. Use existing code and tests, assess behavior, fix gaps and capture your own evidence. Do not reimplement a working module merely to claim ownership.

Business-rule checklist:

- Whole-VND minimum, insufficient balance and role restrictions.
- A successful wallet donation inserts history, debits the wallet and updates the campaign atomically.
- A failure changes none of those values; reusing a confirmation does not double-charge.
- Closed/ineligible campaigns reject donations; private history and anonymous public names remain protected.
- Campaign amount/progress and donor history persist after reload; gateway/top-up evidence is separated from Must requirements.

Unit-test gap to assess: Reuse donation.test.js and inspect missing DonationService unit coverage. vnpay-adapter.test.js covers the gateway extension. wallet-top-up.integration.test.js and donation-api.integration.test.js are integration tests, not unit tests. Add mocked service unit tests where needed rather than relabelling these suites.

System-test responsibility: Primary owner of UC-16 for the project minimum: successful demo-wallet donation and insufficient-balance refusal with unchanged wallet/history/campaign total. campaign-donation.spec.ts supplies the existing successful path; the dedicated insufficient-balance browser scenario still needs to be added/verified. The five wallet-top-up scenarios belong to an extension and must not be mapped to UC-16 without justification.

Additional shared responsibility: Own the final automated execution summary, defect summary and business-logic coverage aggregation after integration. Run the agreed final commit, distinguish unit/integration/system counts, sum covered/total from the same report instead of averaging percentages, and coordinate the <=10-minute Must-feature demo video with all four members.

Starting commands (run locally; these are not claimed results):

```powershell
cd server
npm run lint
node --test test/donation.test.js test/vnpay-adapter.test.js
npm run test:integration
# Only with the two isolated PostgreSQL test URLs configured:
# npm run test:integration:postgres
cd ../demo-ui
npm run lint
npm run build
$env:PLAYWRIGHT_CHANNEL="msedge"
npm run test:e2e:donation
npm run test:e2e:wallet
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
- [ ] Save evidence under `docs/PA5/evidence/f05-donation/`. Link files relative to this Markdown or use accessible PR/CI links.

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
| [server/src/modules/donation/donation.model.js](../../../server/src/modules/donation/donation.model.js) | Donation input and retry rules | Donation domain |
| [server/src/modules/donation/donation.service.js](../../../server/src/modules/donation/donation.service.js) | Donation transaction and wallet debit | Donation service |
| [server/src/modules/donation/sandbox.service.js](../../../server/src/modules/donation/sandbox.service.js) | Optional gateway and wallet funding | Payment sandbox extension |
| [demo-ui/src/rebuild/Campaigns.tsx](../../../demo-ui/src/rebuild/Campaigns.tsx) | Donation checkout; shared file | Web App |
| [demo-ui/src/rebuild/WalletTopUp.tsx](../../../demo-ui/src/rebuild/WalletTopUp.tsx) | Wallet funding extension | Web App extension |

### 2.2 Feature status

| UC ID | Feature | Priority | Done / Partial / Not done | Missing behavior or limitation |
|---|---|---|---|---|
| UC-16 | Make a simulated donation | Must | [assess] | [record actual gaps] |
| UC-17 | View donation progress | Must | [assess] | [record actual gaps] |
| UC-18 | View personal donation history | Must | [assess] | [record actual gaps] |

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
