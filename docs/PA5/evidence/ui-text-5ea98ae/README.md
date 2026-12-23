# Checks of the text and label fix, 23/12/2026

All 141 functional cases of PA4 and the layout and accessibility checks were run on commit `5ea98ae`: `main` 43f901a with the interface changes of this pull request. The environment is E1: macOS, production build of the web application, Chrome 159, and embedded PGlite. The expected results of PA4 were not changed.

Phước started the runs with Claude Code. They are scripted runs, not manual runs.

| Check | Result | Log |
|---|---|---|
| F01 accounts, TC-F01 | 35 of 35 pass | [log](pa4-f01-account.log) |
| F02 forum and F04 moderation, TC-F02 and TC-F04-15 to TC-F04-21 | 25 of 25 pass | [log](pa4-f02-forum-moderation.log) |
| F03 campaigns and F04 approval, TC-F03 and TC-F04-01 to TC-F04-14 | 49 of 49 pass | [log](pa4-f03-f04-campaign.log) |
| F05 donations, TC-F05 | 32 of 32 pass | [log](pa4-f05-donation.log) |
| Layout and accessibility on 24 pages (parts of TC-NFR-06 and TC-NFR-07) | No horizontal scrolling at 360 px and 1440 px, no axe-core violation, visible focus at all 435 checked Tab stops | [log](nfr-layout-accessibility-focus.log) |
| Keyboard only (part of TC-NFR-07) | 12 of 12 main flows pass, visible focus on all 45 controls used | [log](keyboard.log) |
| Text and labels on 147 pages, 8 screen widths (1,176 views), guest and 5 seed accounts | No broken word, no cut-off text, no field without a visible label, no focus lost after a dialog | [log](text-scan.log) |

On `main` 43f901a the text and label scan found 141 broken words and 275 fields without a visible label in 645 views (fewer widths than above). The fields are those of #161.

**Notes on the logs**

- Local paths are replaced by `<repository>`, `<output>` and `<home>`.
- The first line of the F01 log says "headed Edge". This text is fixed in the script; the run used Chrome without a window. The error traces in this log belong to cases that simulate a failure.
- In the text scan, `twolines` counts buttons and links whose label takes two lines. The words stay whole, so this is information and not a defect.
- The text scan skipped four views: the donation steps of the administrator and the volunteer, and two administrator dialogs (report a post, hide a post). Other accounts covered the donation steps and the report dialog.
- PGlite runs transactions one after another, so these runs do not test concurrent row locks.
- Not covered here: the deployed system (E2), manual and acceptance tests, and other browsers.
