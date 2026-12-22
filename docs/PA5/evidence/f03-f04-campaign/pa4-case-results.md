# PA4 test case results - F03 / F04-campaign

49 cases of UC-04 and UC-10 to UC-13, run on 21/12/2026 and again on 22/12/2026 by Claude Code on behalf of Lê Nho Duy Phước with a browser script (Chrome) against the real API. Environment: E1 (local) with the embedded PGlite database, not the deployed environment E2. The database was restored before each case. These are not manual results.

- First run: `main` 1bbb7d5. Result: **36 Pass, 13 Fail, 0 Blocked.**
- Retest: `main` e1a9bb8, after the merge of [PR #113](https://github.com/Trananhkhoa2929/ImpactHub/pull/113). Result: **49 Pass, 0 Fail, 0 Blocked.** Both runs use the same expected results.
- Every check with its expected and actual result: [first run](pa4-cases-main-1bbb7d5.log), [retest](pa4-cases-main-e1a9bb8.log).
- Script and instructions: [run/README.md](run/README.md).

**Correction.** The first version of this file reported 49 Pass on `main` 1bbb7d5. Its expected results were weaker than PA4 in the 13 cases that failed there; for example, a disabled Donate now was accepted although PA4 asks for no Donate now. The review of [PR #105](https://github.com/Trananhkhoa2929/ImpactHub/pull/105) found this. All expected results were compared with PA4 again and all cases were repeated. The earlier totals (38 of 49 on `08d9250`, 49 of 49 on `1bbb7d5`) are withdrawn; the defects #94 to #103 found in those runs are still valid.

| Test case | UC | Name | Priority | `main` 1bbb7d5 | Defect, fixed by #113 | `main` e1a9bb8 | Defect found on `08d9250`, fixed by #93 |
|---|---|---|---|---|---|---|---|
| TC-F03-30 | UC-04 | Verify the public campaign list shows only Approved/Active and Closed campaigns | High | Pass |  | Pass |  |
| TC-F03-31 | UC-04 | Verify the campaign detail page shows the title, story, goal, deadline and progress to a guest | Medium | Pass |  | Pass | [#101](https://github.com/Trananhkhoa2929/ImpactHub/issues/101) |
| TC-F03-32 | UC-04 | Verify a Closed campaign is shown read-only without Donate now | Medium | Fail | [#106](https://github.com/Trananhkhoa2929/ImpactHub/issues/106) | Pass |  |
| TC-F03-33 | UC-04 | Verify an empty-state message is shown when no campaign is public | Low | Pass |  | Pass |  |
| TC-F03-34 | UC-04 | Verify an error with a retry option is shown when the campaigns cannot be retrieved | Low | Pass |  | Pass |  |
| TC-F03-35 | UC-04 | Verify a Draft, Pending Approval or Rejected campaign cannot be opened through its link | High | Pass |  | Pass |  |
| TC-F03-01 | UC-10 | Verify a campaign is sent for review when all BR-02 fields are valid | High | Fail | [#107](https://github.com/Trananhkhoa2929/ImpactHub/issues/107), [#108](https://github.com/Trananhkhoa2929/ImpactHub/issues/108) | Pass |  |
| TC-F03-02 | UC-10 | Verify a campaign is saved as Draft when Save Draft is selected with only a title | Medium | Pass |  | Pass |  |
| TC-F03-03 | UC-10 | Verify submission fails when a required BR-02 field is empty | Medium | Fail | [#110](https://github.com/Trananhkhoa2929/ImpactHub/issues/110) | Pass | [#100](https://github.com/Trananhkhoa2929/ImpactHub/issues/100) |
| TC-F03-04 | UC-10 | Verify Save Draft fails when the title is missing or a filled field is invalid | Medium | Fail | [#110](https://github.com/Trananhkhoa2929/ImpactHub/issues/110) | Pass | [#96](https://github.com/Trananhkhoa2929/ImpactHub/issues/96) |
| TC-F03-05 | UC-10 | Verify the title is accepted only with 1 to 150 characters | Medium | Pass |  | Pass |  |
| TC-F03-06 | UC-10 | Verify the short summary is accepted only with up to 200 characters | Medium | Pass |  | Pass |  |
| TC-F03-07 | UC-10 | Verify submission fails when the goal is not a whole number above 0 VND | Medium | Fail | [#110](https://github.com/Trananhkhoa2929/ImpactHub/issues/110) | Pass |  |
| TC-F03-08 | UC-10 | Verify submission fails when the end date is not after today | Medium | Pass |  | Pass |  |
| TC-F03-09 | UC-10 | Verify a cover file that is not PNG or JPG or is larger than 2 MiB is refused | Medium | Pass |  | Pass | [#97](https://github.com/Trananhkhoa2929/ImpactHub/issues/97) |
| TC-F03-10 | UC-10 | Verify the last selected cover image is saved when the cover is changed before submission | Medium | Pass |  | Pass |  |
| TC-F03-11 | UC-10 | Verify the entered data is kept and nothing is saved when the cover upload fails | Low | Pass |  | Pass |  |
| TC-F03-12 | UC-10 | Verify campaign creation is denied when the user is a guest or has no Organizer role | High | Pass |  | Pass |  |
| TC-F03-13 | UC-10 | Verify an error is shown and no change is stored when a campaign cannot be saved | Low | Pass |  | Pass |  |
| TC-F03-14 | UC-11 | Verify My Campaigns lists only the organizer’s own campaigns with their status and permitted actions | High | Fail | [#111](https://github.com/Trananhkhoa2929/ImpactHub/issues/111) | Pass |  |
| TC-F03-15 | UC-11 | Verify editing a Draft campaign keeps the Draft status | High | Pass |  | Pass |  |
| TC-F03-16 | UC-11 | Verify submitting a valid Draft campaign sets it to Pending Approval | Medium | Pass |  | Pass |  |
| TC-F03-17 | UC-11 | Verify submitting a Draft campaign fails when a BR-02 field is empty or invalid | Medium | Fail | [#110](https://github.com/Trananhkhoa2929/ImpactHub/issues/110) | Pass |  |
| TC-F03-18 | UC-11 | Verify editing a Rejected campaign saves it as Draft | Medium | Pass |  | Pass |  |
| TC-F03-19 | UC-11 | Verify changing a BR-02 field of an Approved/Active campaign returns it to Pending Approval | High | Fail | [#107](https://github.com/Trananhkhoa2929/ImpactHub/issues/107) | Pass |  |
| TC-F03-20 | UC-11 | Verify an Approved/Active campaign saved without changes stays Approved/Active | Low | Pass |  | Pass |  |
| TC-F03-21 | UC-11 | Verify an edit with an invalid field shows errors and keeps the stored data | Medium | Fail | [#110](https://github.com/Trananhkhoa2929/ImpactHub/issues/110) | Pass |  |
| TC-F03-22 | UC-11 | Verify cancelling an edit saves no change | Low | Pass |  | Pass |  |
| TC-F03-23 | UC-11 | Verify an organizer closes their Approved/Active campaign after confirmation | High | Fail | [#106](https://github.com/Trananhkhoa2929/ImpactHub/issues/106), [#111](https://github.com/Trananhkhoa2929/ImpactHub/issues/111) | Pass |  |
| TC-F03-24 | UC-11 | Verify the campaign stays Approved/Active when the close confirmation is cancelled | Low | Pass |  | Pass |  |
| TC-F03-25 | UC-11 | Verify an organizer cannot edit or close another organizer’s campaign | High | Pass |  | Pass |  |
| TC-F03-26 | UC-11 | Verify edit and close are refused for a Closed campaign | Medium | Fail | [#111](https://github.com/Trananhkhoa2929/ImpactHub/issues/111) | Pass |  |
| TC-F03-27 | UC-11 | Verify actions that BR-09 does not allow are refused for Draft, Rejected, Pending Approval and Approved/Active campaigns | Medium | Fail | [#111](https://github.com/Trananhkhoa2929/ImpactHub/issues/111) | Pass | [#95](https://github.com/Trananhkhoa2929/ImpactHub/issues/95) |
| TC-F03-28 | UC-11 | Verify an edit or close is refused when the status changed after the page was opened | Medium | Pass |  | Pass |  |
| TC-F03-29 | UC-11 | Verify a campaign follows the BR-09 life cycle from Draft to Closed | Medium | Pass |  | Pass |  |
| TC-F04-01 | UC-12 | Verify the review queue lists only Pending Approval campaigns | Medium | Pass |  | Pass | [#102](https://github.com/Trananhkhoa2929/ImpactHub/issues/102) |
| TC-F04-02 | UC-12 | Verify the review page shows the submitted details and keeps the status Pending Approval | Medium | Pass |  | Pass | [#98](https://github.com/Trananhkhoa2929/ImpactHub/issues/98) |
| TC-F04-03 | UC-12 | Verify an empty review queue is shown when no campaign is pending | Low | Pass |  | Pass |  |
| TC-F04-04 | UC-12 | Verify the queue is refreshed when the selected campaign is no longer pending | Medium | Pass |  | Pass | [#99](https://github.com/Trananhkhoa2929/ImpactHub/issues/99) |
| TC-F04-05 | UC-12 | Verify an error is shown when the campaign details cannot be retrieved | Low | Pass |  | Pass |  |
| TC-F04-06 | UC-12 | Verify a non-administrator cannot open the review queue or a review page | High | Pass |  | Pass |  |
| TC-F04-07 | UC-13 | Verify approving a pending campaign makes it Approved/Active and public | High | Pass |  | Pass | [#94](https://github.com/Trananhkhoa2929/ImpactHub/issues/94) |
| TC-F04-08 | UC-13 | Verify rejecting with a reason keeps the campaign unpublished and shows the reason to the organizer | High | Pass |  | Pass | [#94](https://github.com/Trananhkhoa2929/ImpactHub/issues/94) |
| TC-F04-09 | UC-13 | Verify Reject cannot be confirmed without a reason | Medium | Pass |  | Pass | [#103](https://github.com/Trananhkhoa2929/ImpactHub/issues/103) |
| TC-F04-10 | UC-13 | Verify Approve is refused when the end date has passed | Medium | Pass |  | Pass |  |
| TC-F04-11 | UC-13 | Verify a decision is refused when the campaign is no longer Pending Approval | Medium | Pass |  | Pass |  |
| TC-F04-12 | UC-13 | Verify a non-administrator cannot approve or reject a campaign | High | Pass |  | Pass |  |
| TC-F04-13 | UC-13 | Verify cancelling the decision leaves the campaign Pending Approval | Low | Fail | [#109](https://github.com/Trananhkhoa2929/ImpactHub/issues/109) | Pass |  |
| TC-F04-14 | UC-13 | Verify the previous status is kept when the decision cannot be saved | Low | Pass |  | Pass |  |

## Actual results of the failed cases on `main` 1bbb7d5

- **TC-F03-01** (expected result from PA4 Table 4.2.9; Table 3.2.7 R4): Step 4: SCR-02_UC-10 is not shown; the app shows the message “Campaign submitted for approval.” and opens My campaigns. Step 5: the goal is not shown in My campaigns. Step 5: the end date is not shown in My campaigns.
- **TC-F03-03** (expected result from PA4 Table 3.2.7 R5, R6 (A3); PA3 Table 6.2.3 #1–#6, #8): Empty title: refused, but no field shows an error; only the message “Enter a campaign title.” appears. Empty summary: refused, but no field shows an error; only the message “Summary is invalid (max 200 characters).” appears. Empty story: refused, but no field shows an error; only the message “Add your campaign story.” appears. No cover: refused, but no field shows an error; only the message “Choose a PNG or JPG cover image.” appears. Empty goal: refused, but no field shows an error; only the message “Goal is invalid.” appears. Empty end date: refused, but no field shows an error; only the message “Enter a valid end date.” appears. Title of spaces: refused, but no field shows an error; only the message “Enter a campaign title.” appears. Summary of spaces: refused, but no field shows an error; only the message “Summary is invalid (max 200 characters).” appears. Story of spaces: refused, but no field shows an error; only the message “Add your campaign story.” appears.
- **TC-F03-04** (expected result from PA4 Table 3.2.7 R2, R3 (A3), note 1; PA3 Table 6.2.3 #7): Step 1, no title: refused, but no field shows an error; only the message “Title is invalid (max 150 characters).” appears. Step 2, goal 0: refused, but no field shows an error; only the message “Goal is invalid.” appears. Step 3, summary of 201 characters: refused, but no field shows an error; only the message “Summary is invalid (max 200 characters).” appears.
- **TC-F03-07** (expected result from PA4 Table 3.2.7 R7 (A3); Table 3.1.3 (goal); PA3 Table 6.2.3 #4): Goal 0: refused, but no field shows an error; only the message “Goal is invalid.” appears. Goal -1: refused, but no field shows an error; only the message “Goal is invalid.” appears. Goal 1.5: refused, but no field shows an error; only the message “Goal is invalid.” appears. Goal abc: refused, but no field shows an error; only the message “Goal is invalid.” appears.
- **TC-F03-14** (expected result from PA4 title; Table 3.2.8 and its note (UC-11 step 4)): Draft: Edit offered, Close shown but disabled. Rejected: Edit offered, Close shown but disabled. Pending: Edit shown but disabled, Close shown but disabled. Closed: Edit shown but disabled, Close shown but disabled.
- **TC-F03-17** (expected result from PA4 Table 3.2.8 R2 (field errors, UC-11 E2); PA3 Table 6.2.3): Step 1, every other field empty: refused, but no field shows an error; only the message “Add your campaign story.” appears. Step 2, goal 0: refused, but no field shows an error; only the message “Goal is invalid.” appears.
- **TC-F03-19** (expected result from PA4 Table 4.2.10; Table 3.2.8 R10): Step 3: My campaigns does not show the goal.
- **TC-F03-21** (expected result from PA4 note under Table 3.2.8 (field errors of Table 3.2.7); UC-11 E2): Step 2, goal 0: refused, but no field shows an error; only the message “Goal is invalid.” appears. Step 3, end date D: refused, but no field shows an error; only the message “End date must be in the future.” appears.
- **TC-F03-23** (expected result from PA4 Table 4.2.11; Table 3.2.8 R12): Step 3: Edit shown but disabled, Close shown but disabled. Step 4: Donate now is shown as a disabled button.
- **TC-F03-26** (expected result from PA4 Table 3.2.8 R13–R15 and its note): Step 1: Edit shown but disabled, Close shown but disabled.
- **TC-F03-27** (expected result from PA4 Table 3.2.8 R3, R5–R9, R11 and its note): Draft: Close is shown but disabled. Rejected: Close is shown but disabled. Pending: Edit is shown but disabled, Close is shown but disabled.
- **TC-F03-32** (expected result from PA4 title; PA4 Table 4.2.11 step 4; PA3 Table 6.2.6 #3; BR-09, BR-10): Donate now is shown as a disabled button.
- **TC-F04-13** (expected result from PA4 Table 3.2.9 R7 and its note; UC-13 A1): Step 2: the page goes to the review queue instead of the review detail of the campaign.
