# PA4 test case results - F03 / F04-campaign

49 cases of UC-04 and UC-10 to UC-13, run on 21/12/2026 by Claude Code on behalf of Lê Nho Duy Phước with an automated browser script (Chrome) against the real API and an embedded PGlite database. The seed was restored before each case. These are not manual results.

- First run: `main` 08d9250. 38 Pass, 11 Fail.
- Retest: PR #93 (`b258fc0`), after the fixes and after merging `main` dfa7c65. 49 Pass, 0 Fail.
- Retest after the merge: `main` 1bbb7d5. 49 Pass, 0 Fail. The Retest column holds for both retests.

| Test case | UC | Name | Priority | First run | Retest | Defect |
|---|---|---|---|---|---|---|
| TC-F03-30 | UC-04 | Verify the public campaign list shows only Approved/Active and Closed campaigns | High | Pass | Pass |  |
| TC-F03-31 | UC-04 | Verify the campaign detail page shows the title, story, goal, deadline and progress to a guest | Medium | Fail | Pass | [#101](https://github.com/Trananhkhoa2929/ImpactHub/issues/101) |
| TC-F03-32 | UC-04 | Verify a Closed campaign is shown read-only without Donate now | Medium | Pass | Pass |  |
| TC-F03-33 | UC-04 | Verify an empty-state message is shown when no campaign is public | Low | Pass | Pass |  |
| TC-F03-34 | UC-04 | Verify an error with a retry option is shown when the campaigns cannot be retrieved | Low | Pass | Pass |  |
| TC-F03-35 | UC-04 | Verify a Draft, Pending Approval or Rejected campaign cannot be opened through its link | High | Pass | Pass |  |
| TC-F03-01 | UC-10 | Verify a campaign is sent for review when all BR-02 fields are valid | High | Pass | Pass |  |
| TC-F03-02 | UC-10 | Verify a campaign is saved as Draft when Save Draft is selected with only a title | Medium | Pass | Pass |  |
| TC-F03-03 | UC-10 | Verify submission fails when a required BR-02 field is empty | Medium | Fail | Pass | [#100](https://github.com/Trananhkhoa2929/ImpactHub/issues/100) |
| TC-F03-04 | UC-10 | Verify Save Draft fails when the title is missing or a filled field is invalid | Medium | Fail | Pass | [#96](https://github.com/Trananhkhoa2929/ImpactHub/issues/96) |
| TC-F03-05 | UC-10 | Verify the title is accepted only with 1 to 150 characters | Medium | Pass | Pass |  |
| TC-F03-06 | UC-10 | Verify the short summary is accepted only with up to 200 characters | Medium | Pass | Pass |  |
| TC-F03-07 | UC-10 | Verify submission fails when the goal is not a whole number above 0 VND | Medium | Pass | Pass |  |
| TC-F03-08 | UC-10 | Verify submission fails when the end date is not after today | Medium | Pass | Pass |  |
| TC-F03-09 | UC-10 | Verify a cover file that is not PNG or JPG or is larger than 2 MiB is refused | Medium | Fail | Pass | [#97](https://github.com/Trananhkhoa2929/ImpactHub/issues/97) |
| TC-F03-10 | UC-10 | Verify the last selected cover image is saved when the cover is changed before submission | Medium | Pass | Pass |  |
| TC-F03-11 | UC-10 | Verify the entered data is kept and nothing is saved when the cover upload fails | Low | Pass | Pass |  |
| TC-F03-12 | UC-10 | Verify campaign creation is denied when the user is a guest or has no Organizer role | High | Pass | Pass |  |
| TC-F03-13 | UC-10 | Verify an error is shown and no change is stored when a campaign cannot be saved | Low | Pass | Pass |  |
| TC-F03-14 | UC-11 | Verify My Campaigns lists only the organizer’s own campaigns with their status and permitted actions | High | Pass | Pass |  |
| TC-F03-15 | UC-11 | Verify editing a Draft campaign keeps the Draft status | High | Pass | Pass |  |
| TC-F03-16 | UC-11 | Verify submitting a valid Draft campaign sets it to Pending Approval | Medium | Pass | Pass |  |
| TC-F03-17 | UC-11 | Verify submitting a Draft campaign fails when a BR-02 field is empty or invalid | Medium | Pass | Pass |  |
| TC-F03-18 | UC-11 | Verify editing a Rejected campaign saves it as Draft | Medium | Pass | Pass |  |
| TC-F03-19 | UC-11 | Verify changing a BR-02 field of an Approved/Active campaign returns it to Pending Approval | High | Pass | Pass |  |
| TC-F03-20 | UC-11 | Verify an Approved/Active campaign saved without changes stays Approved/Active | Low | Pass | Pass |  |
| TC-F03-21 | UC-11 | Verify an edit with an invalid field shows errors and keeps the stored data | Medium | Pass | Pass |  |
| TC-F03-22 | UC-11 | Verify cancelling an edit saves no change | Low | Pass | Pass |  |
| TC-F03-23 | UC-11 | Verify an organizer closes their Approved/Active campaign after confirmation | High | Pass | Pass |  |
| TC-F03-24 | UC-11 | Verify the campaign stays Approved/Active when the close confirmation is cancelled | Low | Pass | Pass |  |
| TC-F03-25 | UC-11 | Verify an organizer cannot edit or close another organizer’s campaign | High | Pass | Pass |  |
| TC-F03-26 | UC-11 | Verify edit and close are refused for a Closed campaign | Medium | Pass | Pass |  |
| TC-F03-27 | UC-11 | Verify actions that BR-09 does not allow are refused for Draft, Rejected, Pending Approval and Approved/Active campaigns | Medium | Fail | Pass | [#95](https://github.com/Trananhkhoa2929/ImpactHub/issues/95) |
| TC-F03-28 | UC-11 | Verify an edit or close is refused when the status changed after the page was opened | Medium | Pass | Pass |  |
| TC-F03-29 | UC-11 | Verify a campaign follows the BR-09 life cycle from Draft to Closed | Medium | Pass | Pass |  |
| TC-F04-01 | UC-12 | Verify the review queue lists only Pending Approval campaigns | Medium | Fail | Pass | [#102](https://github.com/Trananhkhoa2929/ImpactHub/issues/102) |
| TC-F04-02 | UC-12 | Verify the review page shows the submitted details and keeps the status Pending Approval | Medium | Fail | Pass | [#98](https://github.com/Trananhkhoa2929/ImpactHub/issues/98) |
| TC-F04-03 | UC-12 | Verify an empty review queue is shown when no campaign is pending | Low | Pass | Pass |  |
| TC-F04-04 | UC-12 | Verify the queue is refreshed when the selected campaign is no longer pending | Medium | Fail | Pass | [#99](https://github.com/Trananhkhoa2929/ImpactHub/issues/99) |
| TC-F04-05 | UC-12 | Verify an error is shown when the campaign details cannot be retrieved | Low | Pass | Pass |  |
| TC-F04-06 | UC-12 | Verify a non-administrator cannot open the review queue or a review page | High | Pass | Pass |  |
| TC-F04-07 | UC-13 | Verify approving a pending campaign makes it Approved/Active and public | High | Fail | Pass | [#94](https://github.com/Trananhkhoa2929/ImpactHub/issues/94) |
| TC-F04-08 | UC-13 | Verify rejecting with a reason keeps the campaign unpublished and shows the reason to the organizer | High | Fail | Pass | [#94](https://github.com/Trananhkhoa2929/ImpactHub/issues/94) |
| TC-F04-09 | UC-13 | Verify Reject cannot be confirmed without a reason | Medium | Fail | Pass | [#103](https://github.com/Trananhkhoa2929/ImpactHub/issues/103) |
| TC-F04-10 | UC-13 | Verify Approve is refused when the end date has passed | Medium | Pass | Pass |  |
| TC-F04-11 | UC-13 | Verify a decision is refused when the campaign is no longer Pending Approval | Medium | Pass | Pass |  |
| TC-F04-12 | UC-13 | Verify a non-administrator cannot approve or reject a campaign | High | Pass | Pass |  |
| TC-F04-13 | UC-13 | Verify cancelling the decision leaves the campaign Pending Approval | Low | Pass | Pass |  |
| TC-F04-14 | UC-13 | Verify the previous status is kept when the decision cannot be saved | Low | Pass | Pass |  |

## Actual results of the failed cases (first run)

- **TC-F04-07**: Step 2: the status has not changed yet, but no confirmation “Pending Approval → Approved” is shown; Confirm decision acts at once.
- **TC-F04-08**: Step 2: no confirmation “Pending Approval → Rejected” is shown; Confirm decision acts at once.
- **TC-F03-27**: Step 2: POST /submit is refused (HTTP 409), but sending the unchanged Rejected campaign for review (as Edit → Send for review does) is accepted (HTTP 200); the status becomes Pending.
- **TC-F03-04**: Step 2: goal 0 is accepted and the draft is saved (“Campaign saved.”). Step 4: 1 campaign was saved.
- **TC-F03-09**: JPG of 2,097,151 bytes: refused with “Please select an image smaller than 2 MB.”. JPG of 2,097,152 bytes: refused with “Please select an image smaller than 2 MB.”. WebP: accepted and saved.
- **TC-F04-02**: The summary is not shown. The end date is not shown.
- **TC-F04-04**: The review page opens with the outdated status Pending and no message. Only Confirm decision reports “This campaign is no longer pending. Refresh the list.” The queue is not refreshed; the user stays on the review page.
- **TC-F03-03**: Empty cover: refused, but the message does not name the field: “Some campaign information is missing or invalid. Correct the fields below.”
- **TC-F03-31**: The deadline date is not shown; only the number of days left is.
- **TC-F04-01**: The queue also lists 10 campaigns that are not Pending (their Review button is disabled). With the Status filter set to Pending, 1 row is listed.
- **TC-F04-09**: Step 1: the message is “Rejection reason is required.” instead of “Explain what must be corrected before resubmission.” Step 2: the message is “Rejection reason is required.” instead of “Explain what must be corrected before resubmission.”
