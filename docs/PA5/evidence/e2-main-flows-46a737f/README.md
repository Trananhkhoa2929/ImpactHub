# Main flows on the deployed system (E2), 23/12/2026

- Address: https://impacthub-khoa-web.vercel.app, commit `46a737f` of `main`, Chrome 159.
- Time: 14:47 to 14:51 (Vietnam). The log uses UTC.
- Phước started the run with Claude Code. It is a scripted run in a real browser, not a manual run.
- The script was first tried on a local build. One reading error of the script was corrected there (part B).

| Part | Content | Result |
|---|---|---|
| A | 22 steps of a guest and two new test accounts: UC-01 to UC-11 and UC-16 to UC-20 | 22 Pass, 0 Fail ([log](part-A.log)); no HTTP 5xx answer |
| B | Steps that need an administrator: UC-12, UC-13, UC-14, UC-15 | Run later on `43f901a`: 11 Pass, 0 Fail ([report](../e2-main-flows-43f901a/README.md)) |

**Limits**

- The steps cover the main path and some refusals of the PA4 cases named in the log. They do not repeat every value of these cases, so they are not counted as executed PA4 cases.
- The step “comments, reacts and replies” only comments and reacts. No reply was made.
- UC-11: a Draft was edited and submitted. Close was tested in part B.
- TC-F01-12 needs a user with the Donor role only. The test account had the Donor and Organizer roles in this run; the case was run in part B.

**Data left in E2 after part A:** two test accounts, one campaign with the status Pending (“[E2 Test] …”, not public) and one anonymous donation of 10,000 VND to “[Demo] Community Garden for a Greener Future”. The test post was deleted.

Passwords are random and are not stored here.
