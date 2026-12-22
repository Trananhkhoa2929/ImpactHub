# Final test run, 22/12/2026

All suites and the 141 functional cases of PA4 were run on commit `af85ff5`: `main` 10cf25a with the two accessibility fixes of this pull request. The environment is E1: macOS, production build of the web application, Chrome 159, and embedded PGlite unless the table says otherwise. The expected results of PA4 were not changed.

Phước started the runs with Claude Code. They are scripted runs, not manual runs.

| Suite | Result | Log |
|---|---|---|
| Lint and build | 0 errors, 0 warnings; build passes | [web lint](web-lint.log), [web build](web-build.log), [server lint](server-lint-unit-integration-postgresql.log) |
| Unit | 101 of 101 pass | [log](server-lint-unit-integration-postgresql.log) |
| Integration, PGlite | 123 of 123 pass | same log |
| Integration, native PostgreSQL | 22 of 22 pass | same log |
| Unit test coverage of the business logic | 87.26% statements, 96.49% branches | [log](unit-coverage.log) |
| Playwright | 55 of 55 pass | [log](playwright.log) |
| F01 accounts, TC-F01 | 35 of 35 pass | [log](pa4-f01-account.log) |
| F02 forum and F04 moderation, TC-F02 and TC-F04-15 to TC-F04-21 | 25 of 25 pass | [log](pa4-f02-forum-moderation.log) |
| F03 campaigns and F04 approval, TC-F03 and TC-F04-01 to TC-F04-14 | 49 of 49 pass | [log](pa4-f03-f04-campaign.log) |
| F05 donations, TC-F05 | 31 of 32, then 32 of 32 pass | [first run](pa4-f05-donation-first-run.log), [second run](pa4-f05-donation-second-run.log) |
| Layout and accessibility on 23 pages (parts of TC-NFR-06 and TC-NFR-07) | No horizontal scrolling at 360 px and 1440 px, no cut-off text, no axe-core violation, visible focus at all 413 checked Tab stops | [layout, axe-core and focus](nfr-layout-accessibility-focus.log), [cut-off text](nfr-cut-off-text.log) |

**The failed run of TC-F05-11.** The wallet, the amount raised and the number of donations were unchanged, as PA4 expects. The script also counts the rows of the donor list, but it does not wait until the list has loaded, and the computer was busy. The case then passed three times alone and in the second complete run. No code was changed in between.

**Notes on the logs**

- Local paths are replaced by `<repository>`, `<output>` and `<home>`.
- The first line of the F01 log says "headed Edge". This text is fixed in the script; the run used Chrome without a window.
- axe-core could not measure the contrast of the word "together." in the title "Good grows together." on the home page, because a drawing overlaps it. This word needs a manual check.
- Not covered here: the deployed system (E2), manual and acceptance tests, other browsers, and TC-NFR-01 to TC-NFR-05.
