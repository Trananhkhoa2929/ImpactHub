# PA5 — F05 Donation and progress tracking

Owner: Nguyễn Trần Phương Thúy (24127248). Reviewer: Lê Nho Duy Phước. Scope: UC-16, UC-17, UC-18. This is a provisional local verification prepared with Codex; it is not evidence that the owner personally executed these runs, nor a final integrated-commit result. See [assignments](../ASSIGNMENTS.md) and [local evidence](../evidence/f05-donation/local-results.md).

## 0. Environment

Base revision `c4350c3`, branch `docs/pa5-f05-donation`; test additions were uncommitted during the recorded runs. Windows, Node v24.17.0, npm 11.13.0, isolated in-memory PGlite and local Playwright Chromium. Existing dependencies were used. Build: `cd demo-ui; npm run build` — passed. Development services: `cd server; npm run dev` and `cd demo-ui; npm run dev`; browser tests start separate disposable services automatically. PostgreSQL tests were not run: two verified disposable test databases have not been configured. Screenshots and final tested commit are pending.

## 2. Implementation

### 2.1 Source and flow

Checkout in [Campaigns.tsx](../../../demo-ui/src/rebuild/Campaigns.tsx) calls the API; [donation.model.js](../../../server/src/modules/donation/donation.model.js) validates input and retries, [donation.service.js](../../../server/src/modules/donation/donation.service.js) checks eligibility and balance and runs the write transaction, and [donation.repository.js](../../../server/src/modules/donation/donation.repository.js) persists wallet and donation data. [Workspace.tsx](../../../demo-ui/src/rebuild/Workspace.tsx) displays history and balance. [WalletTopUp.tsx](../../../demo-ui/src/rebuild/WalletTopUp.tsx) and [sandbox.service.js](../../../server/src/modules/donation/sandbox.service.js) implement the separate payment extension.

### 2.2 Feature status

| UC | Status | Evidence and limits |
|---|---|---|
| UC-16 simulated donation | Implemented; verification partial | Wallet success, validation, insufficient-balance and retry have automated coverage; native PostgreSQL rollback/concurrency and the complete PA4 matrix remain unverified in this run. |
| UC-17 progress | Implemented; verification partial | Campaign amount and progress persist in the happy-path browser scenario; full PA4 scenarios remain pending. |
| UC-18 personal history | Implemented; verification partial | Successful donation history and privacy are covered by browser and shared integration checks; full PA4 scenarios remain pending. |

### 2.3 Standards and review

See [code conventions](../../../CODE_CONVENTIONS.md) and [testing guide](../../testing.md). Feature PR, reviewer response and review links: pending.

### 2.4 Static analysis

Backend `npm run lint` passed (syntax check); UI `npm run lint` passed (ESLint). No screenshot captured. See [results](../evidence/f05-donation/local-results.md).

### 2.5 PA3 deviations

PA3 BR-21 states there is no top-up. The implemented demo adds wallet top-up through a VNPay sandbox, migration `0007_wallet_top_up.sql`, seed scripts and corresponding E2E coverage. The gateway and top-up are extensions separate from mandatory simulated wallet donation. Team agreement and acceptance of this deviation in the consolidated PA5 remain pending; no real-money payment is claimed. The UI uses Next.js instead of the PA3 Vite design; coordination of the cross-feature deviation remains pending.

## 3. Automated testing

### 3.4 Unit tests and coverage

| Rule / UC | Test | Result |
|---|---|---|
| UC-16 minimum whole VND, message and confirmation validation | [donation.test.js](../../../server/test/donation.test.js) | 4 passed |
| UC-16 write sequence, insufficient funds, inactive campaign and replay | [donation-service.unit.test.js](../../../server/test/donation-service.unit.test.js) | 3 passed; transaction manager is mocked, so rollback is not proven by these unit tests |

Node test runner: 7/7 feature unit tests passed. Unit-only c8 measurement of precisely `donation.model.js` and `donation.service.js`: statements 92/110 (83.63%), branches 58/63 (92.06%). This is not the entire F05 business logic scope; campaign progress code is excluded. See exact commands and project-wide combined unit/integration figures in [evidence](../evidence/f05-donation/local-results.md). Full agreed F05 unit coverage, complete business-layer coverage and screenshots remain pending.

### 3.5 Automated system tests

Playwright uses dedicated local Next.js/API servers and a fresh PGlite database. TC-F05-01 and TC-F05-05 are behavioral mappings to PA4; differing fixture details mean these runs do not establish that every step of the formal manual test cases was executed.

| UC / PA4 mapping | Scenario | Script | Result |
|---|---|---|---|
| UC-16 / TC-F05-01 | Wallet success, history, debit and campaign progress | [campaign-donation.spec.ts](../../../demo-ui/e2e/campaign-donation.spec.ts) | Passed locally; run on working tree based on `c4350c3`. |
| UC-16 / TC-F05-05 | Amount exceeds balance, continue disabled; balance, history and progress unchanged | [donation-insufficient.spec.ts](../../../demo-ui/e2e/donation-insufficient.spec.ts) | Passed locally; run on working tree based on `c4350c3`. |

### 3.3 Defects

**F05-UI-01 — Negative remaining balance shown when funds are insufficient**

- Related case: TC-F05-05 (UC-16). Status: fixed in working tree; manual retest pending. Severity: low (proposed, pending team review).
- Evidence: screenshot supplied by the tester in the conversation; browser, build and test date were not supplied. The screenshot is not attached to this repository.
- Preconditions: a donor is signed in and an active campaign accepts donations through Demo wallet.
- Steps: open the campaign, select **Donate now** and **Demo wallet**, enter an amount greater than the available wallet balance, and select **Continue** to reach the wallet step.
- Observed: with an available balance of 2,990,000 VND and a contribution of 3,000,000 VND, the UI displays **Remaining balance −10,000 VND**. It also displays the insufficient-balance message and disables **Continue**. The screenshot does not establish whether wallet, donation history or campaign totals changed.
- Expected: show the insufficient-balance message and prevent continuation, while presenting the 10,000 VND shortfall without labeling a negative amount as the remaining wallet balance. The precise presentation is subject to design review.
- Impact: the negative remaining balance could be mistaken for an actual negative wallet balance. This is a presentation issue; the screenshot alone does not establish a transaction or data-integrity failure.
- Fix verification: the wallet step hides Remaining balance when the amount is invalid and retains the insufficient-balance alert. The updated Playwright insufficient-balance scenario passed locally; manual retest is pending.
- Separate UI observation: the subtitle appears as `Demo donation ? No real payments`; the question mark may be an unintended separator and should be reviewed separately.

**F05-UI-02 — Mouse wheel changes the amount while scrolling the page**

- Related case: TC-F05-02 (UC-16). Status: fixed in working tree; manual retest pending. Severity: low (proposed, pending team review).
- Evidence: reported by the tester during manual testing. Exact amount, browser, build, test date and screenshot are pending; the report has not been independently reproduced.
- Preconditions: the donor is on the donation amount screen and the amount input is focused.
- Steps: enter an amount in the amount field, leave the pointer over the field, and scroll the mouse wheel to move down the page.
- Reported result: scrolling changes the entered amount, potentially without the user intending to edit it.
- Expected: scrolling should not increase or decrease the amount; the amount changes only through an intentional input action.
- Impact: the donor can unintentionally proceed with an amount different from the one entered. No completed incorrect donation has been reported.
- Fix verification: the donation and wallet top-up inputs release focus on wheel input, letting the page scroll without changing the amount. A Chromium browser scenario checked both amounts and subsequent editing; manual retest is pending.

The donation browser test previously used a non-unique balance locator; fixed in `c4350c3` and rerun successfully. During development the new insufficient-balance test initially matched the Next.js route announcer as well as the intended alert; its locator was corrected and rerun. Neither is recorded as an application defect. Other defect status needs team consolidation.

### 3.1–3.2 Results and exit criteria

Feature unit: 7 executed, 7 passed, 0 failed, 0 skipped. Project-wide unit suite: 34 passed. Project-wide combined unit + PGlite integration run: 105 passed; do not add this to the unit count because they overlap. Native PostgreSQL: not run. Browser system: two UC-16 scenarios passed; extension top-up scenarios recorded separately in evidence.

PA4 §2.6 requires all Must-have cases executed, at least 90% of executed cases passed, and no open Critical/High defect; the full team case and defect inventories are not available here, so closure is **not assessed**. Manual, acceptance, deployment and other shared requirements are also pending.

## 4. Submission and handoff

Feature PR, reviewer, CI run and final integrated-commit rerun: pending. Confirm project-wide business-logic coverage scope and calculate covered/total from the same report, without averaging percentages. Coordinate final automated counts, defect summary and the team demo video. Do not interpret the local build as CI evidence.

## 7. AI usage

Codex assisted with reading F05 assignment, adding service and browser tests, running local commands and drafting this report. Assertions and results were checked against local test output; the owner should review the code, evidence and report before submission. Personal effort/contribution figures are pending and are not inferred.
