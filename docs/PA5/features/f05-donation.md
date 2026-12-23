# PA5 — F05 Donation and progress tracking

Owner: Nguyễn Trần Phương Thúy (24127248). Reviewer: Lê Nho Duy Phước. Scope: UC-16, UC-17, UC-18. The first run (21/12/2026) was prepared with Codex. The final run (22/12/2026, commit `de437f1`) was made by Phước with an automated script during the review of #104. Neither is evidence that the owner personally executed the runs. See [assignments](../ASSIGNMENTS.md) and [local evidence](../evidence/f05-donation/local-results.md).

## 0. Environment

Tested commit: `de437f1` on `docs/pa5-f05-donation`, which includes `main` b0cf6c2. Final run: macOS, Node 25.2.1 (CI uses Node 24), Chrome, embedded PGlite. Build: `cd demo-ui; npm run build` — passed. Development services: `cd server; npm run dev` and `cd demo-ui; npm run dev`; the tests start separate disposable services. The first run used Windows, Node 24.17.0 and `c4350c3` with uncommitted tests; see [first local results](../evidence/f05-donation/local-results.md).

## 2. Implementation

### 2.1 Source and flow

Checkout in [Campaigns.tsx](../../../demo-ui/src/rebuild/Campaigns.tsx) calls the API; [donation.model.js](../../../server/src/modules/donation/donation.model.js) validates input and retries, [donation.service.js](../../../server/src/modules/donation/donation.service.js) checks eligibility and balance and runs the write transaction, and [donation.repository.js](../../../server/src/modules/donation/donation.repository.js) persists wallet and donation data. [Workspace.tsx](../../../demo-ui/src/rebuild/Workspace.tsx) displays history and balance. [WalletTopUp.tsx](../../../demo-ui/src/rebuild/WalletTopUp.tsx) and [sandbox.service.js](../../../server/src/modules/donation/sandbox.service.js) implement the separate payment extension.

### 2.2 Feature status

| UC | Status | Evidence and limits |
|---|---|---|
| UC-16 simulated donation | Implemented | All UC-16 cases of PA4 pass in the automated run. Row locking on a native PostgreSQL server is not verified. |
| UC-17 progress | Implemented | All UC-17 cases of PA4 pass in the automated run. |
| UC-18 personal history | Implemented | All UC-18 cases of PA4 pass in the automated run. |

Manual execution by the owner and the deployed version (E2) are pending for all three.

### 2.3 Standards and review

See [code conventions](../../../CODE_CONVENTIONS.md) and [testing guide](../../testing.md). Pull request, reviews and CI runs: [PR #104](https://github.com/Trananhkhoa2929/ImpactHub/pull/104) and its [checks](https://github.com/Trananhkhoa2929/ImpactHub/pull/104/checks).

### 2.4 Static analysis

Backend `npm run lint` passed (syntax check); UI `npm run lint` passed (ESLint). Both passed again on `de437f1`. Screenshot of the result: pending.

### 2.5 PA3 deviations

PA3 BR-21 states there is no top-up. The implemented demo adds wallet top-up through a VNPay sandbox, migration `0007_wallet_top_up.sql`, seed scripts and corresponding E2E coverage. The gateway and top-up are extensions separate from mandatory simulated wallet donation. Team agreement and acceptance of this deviation in the consolidated PA5 remain pending; no real-money payment is claimed. The UI uses Next.js instead of the PA3 Vite design; coordination of the cross-feature deviation remains pending.

Two more UI changes are part of this PR: the checkout no longer offers VNPay sandbox as a payment method (it stays available for the wallet top-up), and My profile has a Log out button.

Update of 23/12/2026: since #152 the checkout offers the VNPay simulator again. The demo wallet is the default way to donate and is the one that the PA4 cases use (PA2 FR-05.1, UC-16, BR-12). A donation through the simulator does not use the wallet, so its amount is not limited by the wallet balance. Later on the same day, the choice was hidden in the donation form: donors pay from the demo wallet. The function stays in the application and is shown with `NEXT_PUBLIC_SHOW_VNPAY_DONATION=true`. Wallet top-ups still use the simulator.

## 3. Automated testing

### 3.4 Unit tests and coverage

| Rule / UC | Test | Result |
|---|---|---|
| UC-16 minimum whole VND, message and confirmation validation | [donation.test.js](../../../server/test/donation.test.js) | 4 passed |
| UC-16 write sequence, balance equal to the amount, insufficient funds, inactive campaign, replay and unexpected failure; UC-17 donor list; UC-18 history access | [donation-service.unit.test.js](../../../server/test/donation-service.unit.test.js) | 6 passed; transaction manager is mocked, so rollback is not proven by these unit tests |

Node test runner: 10/10 feature unit tests passed; 38/38 for the whole server. Unit-only c8 measurement of `donation.model.js` and `donation.service.js`: statements 120/122 (98.36%), branches 79/84 (94.04%), functions 12/12 ([log](../evidence/f05-donation/unit-coverage-de437f1.log)). Campaign progress code is excluded from this scope. Changing `<` to `<=` in the balance check makes the TC-F05-04 test fail, so the boundary is covered. Screenshot of the coverage report: pending. The figures of the first run are in the [first local results](../evidence/f05-donation/local-results.md).

### 3.5 Automated system tests

Playwright uses dedicated local Next.js/API servers and a fresh PGlite database. TC-F05-01 and TC-F05-05 are behavioral mappings to PA4; differing fixture details mean these runs do not establish that every step of the formal manual test cases was executed.

| UC / PA4 mapping | Scenario | Script | Result |
|---|---|---|---|
| UC-16 / TC-F05-01 | Wallet success, history, debit and campaign progress | [campaign-donation.spec.ts](../../../demo-ui/e2e/campaign-donation.spec.ts) | Passed on `de437f1`. |
| UC-16 / TC-F05-05 | Amount exceeds balance, the PA4 message is shown and Continue is disabled; balance, history and progress unchanged | [donation-insufficient.spec.ts](../../../demo-ui/e2e/donation-insufficient.spec.ts) | Passed on `de437f1`. |
| UC-16, 17, 18 / TC-F05-02, 06, 13, 14, 17, 20, 29, 30, 31 and F05-UI-02 | Error messages, message limit, retry with the same ID, history, donor list and progress errors, mouse wheel | [donation-pa4.spec.ts](../../../demo-ui/e2e/donation-pa4.spec.ts) | 7 passed on `de437f1`; API answers are stubbed. |

The whole browser suite passed 21/21.

**PA4 cases.** All 32 cases of PA4 Table 4.1.5 were run in Chrome against the real API ([script and logs](../evidence/f05-donation/run/README.md)).

| Build | Pass | Fail |
|---|---:|---:|
| Before the fixes (4287a1a with `main` 6366332) | 23 | 9: TC-F05-02, 05, 06, 11, 17, 18, 29, 30, 31 |
| `de437f1` | 32 | 0 |
| `main` f562f6d (after the merge of #104) | 32 | 0 |

Executed by: Lê Nho Duy Phước, automated script, 22/12/2026. Execution by the owner: pending.

### 3.3 Defects

| Issue | PA4 case | Severity | Priority | Status |
|---|---|---|---|---|
| [#129](https://github.com/Trananhkhoa2929/ImpactHub/issues/129) Form messages differ from PA4 | TC-F05-02, 05, 06, 11, 18 | Low | P2 | Fixed in #104; closed after the retest on `main` f562f6d |
| [#130](https://github.com/Trananhkhoa2929/ImpactHub/issues/130) My donations misses required information | TC-F05-17, 18, 31 | Medium | P2 | Fixed in #104; closed after the retest on `main` f562f6d |
| [#131](https://github.com/Trananhkhoa2929/ImpactHub/issues/131) Donor list and progress errors shown as normal data | TC-F05-29, 30 | Medium | P2 | Fixed in #104; closed after the retest on `main` f562f6d |
| [#132](https://github.com/Trananhkhoa2929/ImpactHub/issues/132) F05-UI-01 | TC-F05-05 | Low | P3 | Fixed in #104; closed after the retest on `main` f562f6d |
| [#133](https://github.com/Trananhkhoa2929/ImpactHub/issues/133) F05-UI-02 | TC-F05-02 | Low | P2 | Fixed in #104; closed after the retest on `main` f562f6d |

**F05-UI-01 — Negative remaining balance shown when funds are insufficient**

- Related case: TC-F05-05 (UC-16). Status: fixed; manual retest pending. Severity: low (PA4 Table 2.6).
- Evidence: screenshot supplied by the tester in the conversation; browser, build and test date were not supplied. The screenshot is not attached to this repository.
- Preconditions: a donor is signed in and an active campaign accepts donations through Demo wallet.
- Steps: open the campaign, select **Donate now** and **Demo wallet**, enter an amount greater than the available wallet balance, and select **Continue** to reach the wallet step.
- Observed: with an available balance of 2,990,000 VND and a contribution of 3,000,000 VND, the UI displays **Remaining balance −10,000 VND**. It also displays the insufficient-balance message and disables **Continue**. The screenshot does not establish whether wallet, donation history or campaign totals changed.
- Expected: show the insufficient-balance message and prevent continuation, while presenting the 10,000 VND shortfall without labeling a negative amount as the remaining wallet balance. The precise presentation is subject to design review.
- Impact: the negative remaining balance could be mistaken for an actual negative wallet balance. This is a presentation issue; the screenshot alone does not establish a transaction or data-integrity failure.
- Fix verification: the wallet step hides Remaining balance when the amount is invalid and retains the insufficient-balance alert. The updated Playwright insufficient-balance scenario passed locally; manual retest is pending.
- Separate UI observation: the subtitle appears as `Demo donation ? No real payments`; the question mark may be an unintended separator and should be reviewed separately.

**F05-UI-02 — Mouse wheel changes the amount while scrolling the page**

- Related case: TC-F05-02 (UC-16). Status: fixed; manual retest pending. Severity: low (PA4 Table 2.6).
- Evidence: reported by the tester during manual testing. Exact amount, browser, build, test date and screenshot are pending; the report has not been independently reproduced.
- Preconditions: the donor is on the donation amount screen and the amount input is focused.
- Steps: enter an amount in the amount field, leave the pointer over the field, and scroll the mouse wheel to move down the page.
- Reported result: scrolling changes the entered amount, potentially without the user intending to edit it.
- Expected: scrolling should not increase or decrease the amount; the amount changes only through an intentional input action.
- Impact: the donor can unintentionally proceed with an amount different from the one entered. No completed incorrect donation has been reported.
- Fix verification: the donation and wallet top-up inputs release focus on wheel input, letting the page scroll without changing the amount. A browser test in `donation-pa4.spec.ts` covers the donation amount; the top-up field has no committed test. Manual retest is pending.

The donation browser test previously used a non-unique balance locator; fixed in `c4350c3` and rerun successfully. During development the new insufficient-balance test initially matched the Next.js route announcer as well as the intended alert; its locator was corrected and rerun. Neither is recorded as an application defect. Other defect status needs team consolidation.

### 3.1–3.2 Results and exit criteria

| Level | Executed | Passed | Failed |
|---|---:|---:|---:|
| Feature unit | 10 | 10 | 0 |
| Server unit (includes the 10 above) | 38 | 38 | 0 |
| Integration, whole project (PGlite) | 77 | 77 | 0 |
| Browser tests, whole project | 21 | 21 | 0 |
| PA4 F05 cases, automated | 32 | 32 | 0 |
| Native PostgreSQL, manual, deployed (E2) | 0 | — | — |

PA4 §2.6 requires all Must-have cases executed, at least 90% of executed cases passed, and no open Critical/High defect; the full team case and defect inventories are not available here, so closure is **not assessed**. Manual, acceptance, deployment and other shared requirements are also pending.

## 4. Submission and handoff

Retest on `main` f562f6d after the merge: 32 of 32 cases passed ([log](../evidence/f05-donation/run/pa4-cases-main-f562f6d.log)). Confirm project-wide business-logic coverage scope and calculate covered/total from the same report, without averaging percentages. Coordinate final automated counts, defect summary and the team demo video. Do not interpret the local build as CI evidence.

## 7. AI usage

Codex assisted with reading F05 assignment, adding service and browser tests, running local commands and drafting this report. Assertions and results were checked against local test output; the owner should review the code, evidence and report before submission. Personal effort/contribution figures are pending and are not inferred.

During the review of #104, Phước used Claude Code to fix the nine failed PA4 cases, add tests, run the 32 cases and update this report. Verification by Phước: [To be completed by Phước].
