# Main flows that need an administrator on the deployed system (E2), 23/12/2026

- Address: https://impacthub-khoa-web.vercel.app, commit `43f901a` of `main`, Chrome 159.
- Time: 19:53 to 19:55 (Vietnam). The log uses UTC.
- Phước started the run with Claude Code. It is a scripted run in a real browser, not a manual run.
- This is part B of the script. Part A (22 steps of a guest and two test accounts) is in [e2-main-flows-46a737f](../e2-main-flows-46a737f/README.md). The same two accounts and the campaign of part A were used.
- Parts A and B were first tried together on a local build of `43f901a`: 33 of 33 steps passed.

| Use case | What was done | Result |
|---|---|---|
| UC-15, UC-02 | The Organizer role was removed from a user and given back. With the Donor role only, the user was refused in My campaigns and in User management. | Pass |
| UC-12, UC-13 | A Pending campaign was reviewed and approved. Later it was rejected with a reason, corrected by the organizer and approved again. | Pass |
| UC-16 | A donor gave 10,000 VND to the approved campaign. | Pass |
| UC-11 | A change of the goal returned the campaign to Pending. At the end, the organizer closed it. | Pass |
| UC-14, UC-20 | One reported post was hidden, one was kept and one was removed. | Pass |

Result: 11 Pass, 0 Fail, 0 Blocked, no HTTP 5xx answer ([log](part-B.log)).

**First run.** In a first run at 19:52, the test browser closed after step 1, so the other 10 steps were blocked ([log](part-B-interrupted.log)). The reason is not known. No server error was recorded. Before the second run, the script gave the Organizer role back to the test user.

**Limits**

- The steps cover the main path and some refusals of the PA4 cases named in the log. They do not repeat every value of these cases, so they are not counted as executed PA4 cases.
- TC-F01-26 was not run in E2, because its check of the stored password needs access to the database.

**Data left in E2:** the two test accounts, the campaign “[Demo] Reading Corner for Riverside Village School” (Closed, 10,000 VND raised) and two moderated posts (one hidden, one removed; not public). The two posts of the first run and the kept post were deleted.

Two screenshots of User management are cropped, because the list behind the panel shows other users. Passwords are not stored here.
