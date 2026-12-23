# Team AI Usage Log

## Group Information

**Project:** ImpactHub – PA5 (Implementation, Testing & Deployment)  
**Group:** T04  
**Week:** 10–13  

| No. | Full name | Student ID |
|---|---|---|
| 1 | Nguyễn Trần Phương Thúy | 24127248 |
| 2 | Hồng Gia Bảo | 24127328 |
| 3 | Trần Anh Khoa | 24127424 |
| 4 | Lê Nho Duy Phước | 24127508 |

---

## 1. AI Usage Overview

During PA5, the team used ChatGPT, Codex and Claude Code to implement ImpactHub features, investigate defects, prepare automated checks and review release evidence. The four individual logs cover different periods between Weeks 10 and 13. Together they document 33 task entries. Several members worked on the same changes from different perspectives, including implementation, review and testing. The most consequential review involved the campaign tests. An early script reported 49 passes out of 49. When the team compared its assertions with the PA4 specifications, only 36 cases met the required expectations. The team withdrew the original result, revised the script and retained the corrected baseline alongside the retest results.

## 2. AI Usage Summary

| Member | AI-Assisted Areas | AI Tools |
|---|---|---|
| Nguyễn Trần Phương Thúy | UI, landing page and discovery controls, draft privacy, nested comments, My posts, role requirements, Git integration and F05 donation testing | ChatGPT with Codex |
| Hồng Gia Bảo | Database setup, coding conventions, Forum and moderation tests, test reporting, deployed UI checks and peer review | ChatGPT with browser and GitHub assistance |
| Trần Anh Khoa | Google sign-in, multi-role accounts, F01 tests and fixes, API reliability, CI, deployment and weekly reporting | ChatGPT and `orchestor-1` |
| Lê Nho Duy Phước | Campaign management and approval, role-based navigation, Forum integration, PA4 test execution, defect resolution, PA5 consolidation, acceptance testing and release review | Claude Code (Claude Opus 5.5 and 5.6, Claude Sonnet) |

> An individual entry can cover several interactions. The 33 entries count documented tasks within each member’s log. They do not measure prompt volume or the number of unique features delivered.

## 3. AI Usage Highlights

This section highlights the team's main AI-assisted tasks. The individual logs linked in the table describe the suggestions each member kept, revised or rejected and how they verified the results.

| Member | Task / Feature | AI Contribution | Source Log |
|---|---|---|---|
| Nguyễn Trần Phương Thúy | Draft isolation | Codex cleared draft fields when the account changed and checked ownership again when an asynchronous image read completed. The review identified a remaining risk if the same account returns before an old read finishes. | [Log 02](./24127248.md#log-02--preventing-forum-drafts-from-carrying-over-between-accounts) |
| Nguyễn Trần Phương Thúy | My posts and access control | Codex used the authenticated user ID to select posts. After a page-wide assertion matched another author’s title, the revised test checked the API response and rendered articles separately. | [Log 04](./24127248.md#log-04--enforcing-author-ownership-in-my-posts) |
| Nguyễn Trần Phương Thúy | Donation testing and wallet display | Codex mapped F05 cases to available checks, addressed the reported negative balance display and amount changes on mouse-wheel input, and distinguished partial coverage from complete cases. | [Log 07](./24127248.md#log-07--reviewing-donation-test-results-and-wallet-display) |
| Hồng Gia Bảo | Forum and moderation tests | ChatGPT helped align upload validation with the PNG/JPEG and 2 MiB rules and added boundary checks around the 5,000-character limit. The log distinguishes the 28 passing Forum tests from the browser run that stopped before assertions. | [Log 03](./24127328.md#log-03--testing-forum-and-post-moderation) |
| Hồng Gia Bảo | Deployed moderation dialog | Browser assistance exposed a retained Hide selection after cancellation. The administrator completed Keep. The review left Hide and Remove unverified because neither action was confirmed in that session. | [Log 05](./24127328.md#log-05--checking-the-deployed-forum-and-admin-review-dialog) |
| Trần Anh Khoa | Authentication tests and fixes | AI helped map tests to UC-01, UC-02, UC-03 and UC-15. The F01 baseline recorded 25/35 passes. After fixes to validation, redirects, session expiry and profile limits, the E1 retest recorded 35/35 against the original expectations. | [Log 02](./24127424.md#log-02--preparing-and-executing-f01-tests), [Log 03](./24127424.md#log-03--fixing-authentication-defects) |
| Trần Anh Khoa | API reliability and CI | ChatGPT suggested HTTP keep-alive adjustments for intermittent connection errors. Khoa adapted the CI jobs to the repository’s test commands and checked connection reuse in the work recorded in PRs #122 and #123. | [Log 05](./24127424.md#log-05--improving-api-reliability-and-ci) |
| Lê Nho Duy Phước | Campaign links in Forum posts | Claude Code produced two implementations that added the same database column. Phước retained PR #145, closed #146 and restricted campaign links to the author’s own approved campaigns. | [Log 08](./24127508.md#log-08--forum-redesign-with-a-campaign-bar) |
| Lê Nho Duy Phước | Regression and acceptance testing | Claude Code helped revise the PA4 scripts and propose 12 acceptance scenarios. Phước ran the scenarios manually on the deployed application and supplied the observations for the PA5 report and workbook. | [Log 03](./24127508.md#log-03--pa4-test-execution-and-defect-fixes), [Log 13](./24127508.md#log-13--manual-acceptance-test-on-the-deployed-system-and-final-release) |

## 4. AI Usage Evaluation

### 4.1. AI Contributions

- **Tracing requirements through implementation.** Codex traced the registration handlers to the role mapping in the database. This helped distinguish the required account-role operation in UC-15 from optional volunteer task coordination in F08 ([Thúy, Log 05](./24127248.md#log-05--distinguishing-account-roles-from-campaign-responsibilities)).
- **Testing data integrity.** The nested-reply work combined a database constraint with API and browser checks. The API rejected replies targeting a comment on another post. Playwright also checked draft restoration, indentation at two viewport widths and replacement of a reader’s reaction ([Thúy, Log 03](./24127248.md#log-03--preserving-reply-targets-and-comment-reaction-integrity)).
- **Making results traceable.** AI helped map defects and retests to PA4 case IDs. Bảo separated matching, unmatched and blank searches into individual workbook rows, while Khoa preserved the original F01 failures alongside the corrected results ([Bảo, Log 04](./24127328.md#log-04--revising-the-shared-test-report), [Khoa, Log 04](./24127424.md#log-04--preparing-the-f01-test-report)).

### 4.2. Limitations and Issues

- **Incomplete assertions inflated the pass rate.** The initial campaign script missed required checks in 13 cases. Reviewing the expected result for each case exposed the gap. Repeating the same script would have reproduced the misleading score ([Phước, Log 03](./24127508.md#log-03--pa4-test-execution-and-defect-fixes)).
- **A narrower assertion leaves a question open.** The revised My posts test established that the other author’s title was absent from the endpoint response and the list. The original page-wide match remains unexplained. Identifying the matching DOM node would help determine whether any unrelated content was visible to the user ([Thúy, Log 04](./24127248.md#log-04--enforcing-author-ownership-in-my-posts)).
- **Evidence can change after review.** Bảo recorded two missing evidence links at commit `4ec09e7` and a review submission that GitHub denied. Phước later recorded additional evidence in PR #162. The later entry alone cannot establish that both original links were repaired ([Bảo, Log 06](./24127328.md#log-06--reviewing-teammates-pull-requests), [Phước, Log 10](./24127508.md#log-10--test-coverage-review-and-main-flows-on-the-deployed-system)).

### 4.3. Human Review and Verification

- The local PA4 functional scripts initially recorded 105 passes and 36 failures. The run at `5ea98ae` recorded 141/141 passes. These are scripted functional cases. The F01 and campaign figures above are subsets of the suite and must not be added to the total ([Phước, Log 03](./24127508.md#log-03--pa4-test-execution-and-defect-fixes), [Phước, Log 12](./24127508.md#log-12--broken-words-field-labels-and-dates-in-the-interface-163)).
- The local interface scan covered 1,176 views and found no broken words or unlabelled fields. All 12 keyboard flows passed. The checks cover specific layout and keyboard conditions. They do not establish full accessibility compliance ([Phước, Log 12](./24127508.md#log-12--broken-words-field-labels-and-dates-in-the-interface-163)).
- Phước recorded 12/12 scenarios passing on the deployed application on 23 December. They covered 27 of 47 acceptance criteria. The remaining 20 criteria were outside this manual run. In scenario 12, the AI initially flagged a seven-hour timestamp difference as a failure. Phước checked the UTC conversion and recorded a pass with a display-time remark. PR #163 later changed the tables to Vietnam time. The team did not repeat the manual scenarios after that change ([Phước, Log 13](./24127508.md#log-13--manual-acceptance-test-on-the-deployed-system-and-final-release)).

### 4.4. Overall Assessment

AI was most useful when the team could check a proposal against a specific requirement, database constraint or reproducible action. The campaign test correction shows why the quality of an assertion matters as much as the number of cases executed. For future releases, the team should review each script against its PA4 expected result before publishing pass rates and rerun affected acceptance scenarios after changes to the deployed interface.

## 5. Appendix

### Individual AI Logs

- [Nguyễn Trần Phương Thúy – AI Usage Log](./24127248.md)
- [Hồng Gia Bảo – AI Usage Log](./24127328.md)
- [Trần Anh Khoa – AI Usage Log](./24127424.md)
- [Lê Nho Duy Phước – AI Usage Log](./24127508.md)
