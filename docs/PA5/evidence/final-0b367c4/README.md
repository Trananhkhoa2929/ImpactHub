# Final test run, 23/12/2026

All suites and the 141 functional cases of PA4 were run on commit `0b367c4`: `main` af5c9dd with the changes of this pull request. The environment is E1: macOS, production build of the web application, Chrome 159, and embedded PGlite unless the table says otherwise. The expected results of PA4 were not changed.

Phước started the runs with Claude Code. They are scripted runs, not manual runs.

| Suite | Result | Log |
|---|---|---|
| Lint and build | 0 errors, 0 warnings; build passes | [web lint](web-lint.log), [web build](web-build.log), [server lint](server-lint-unit-integration-postgresql.log) |
| Unit | 116 of 116 pass | [log](server-lint-unit-integration-postgresql.log) |
| Integration, PGlite | 130 of 130 pass | same log |
| Integration, native PostgreSQL | 22 of 22 pass | same log |
| Unit test coverage of the business logic | 99.43% statements, 97.2% branches | [log](unit-coverage.log) |
| Playwright | 69 of 69 pass: 67 in the standard run and 2 for the hosted payment page, which need another setting | [standard run](playwright.log), [hosted payment page](playwright-hosted-payment.log) |
| F01 accounts, TC-F01 | 35 of 35 pass | [log](pa4-f01-account.log) |
| F02 forum and F04 moderation, TC-F02 and TC-F04-15 to TC-F04-21 | 25 of 25 pass | [log](pa4-f02-forum-moderation.log) |
| F03 campaigns and F04 approval, TC-F03 and TC-F04-01 to TC-F04-14 | 49 of 49 pass | [log](pa4-f03-f04-campaign.log) |
| F05 donations, TC-F05 | 32 of 32 pass | [log](pa4-f05-donation.log) |
| Layout and accessibility on 24 pages (parts of TC-NFR-06 and TC-NFR-07) | No horizontal scrolling at 360 px and 1440 px, no cut-off text, no axe-core violation, visible focus at all 436 checked Tab stops | [layout, axe-core and focus](nfr-layout-accessibility-focus.log), [cut-off text](nfr-cut-off-text.log) |

**Notes on the logs**

- Local paths are replaced by `<repository>`, `<output>` and `<home>`.
- The first line of the F01 log says "headed Edge". This text is fixed in the script; the run used Chrome without a window.
- After #152, the button of a post with one reaction says "1 reaction" and no longer "1 reactions". The script of TC-F02-07 accepts both texts. The number itself is checked as before.
- axe-core could not measure the contrast of the word "together." in the title "Good grows together." on the home page, because a drawing overlaps it. This word needs a manual check.
- Not covered here: the deployed system (E2), manual and acceptance tests, other browsers, and TC-NFR-01 to TC-NFR-05.
