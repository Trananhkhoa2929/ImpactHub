# Checks on the final version, 23/12/2026

Commit `43f901a` of `main` (merge of #160). E1 is a local production build of this commit, Chrome 159, embedded PGlite. Phước started the scripts with Claude Code. They are scripted runs, not manual runs.

| Check | Environment | Result |
|---|---|---|
| The 32 PA4 cases TC-F05-01 to TC-F05-32 | E1 | 32 Pass, 0 Fail ([log](pa4-f05-donation.log)) |
| Main flows with the keyboard only, 12 flows (part of TC-NFR-07) | E1 | All flows can be completed. 11 Pass, 1 Fail ([log](keyboard.log), [script](keys.mjs)) |
| Donation form: demo wallet, no VNPay choice, balance limit | E2, 19:31 (Vietnam) | Pass ([log](e2-donation-form.log)); no donation was made |

- **First F05 run on this build:** 31 Pass and 1 Blocked ([log](pa4-f05-donation-first-run.log)). In TC-F05-21, a page did not load within 9 seconds. The complete second run passed.
- **Failed keyboard check:** after the report dialog is closed with Escape, the focus is on the page and not on the Report button. The user can still reach every control with Tab.
- The other 109 functional cases were not repeated on this commit. Their last run is in [final-0b367c4](../final-0b367c4/README.md).

**Correction:** the F05 logs for `97a1912` and `2a2addd`, added with #159 and #160, were removed. Those two runs used an older build of the web application by mistake, so they did not test the changes. The runs above replace them.
