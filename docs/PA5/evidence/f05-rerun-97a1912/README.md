# F05 after pull request #158, 23/12/2026

Pull request #158 changed the donation form and the payment pages after the final run on `0b367c4`. These checks were made on the merge commit `97a1912` of `main`. Phước started both scripts with Claude Code.

| Check | Environment | Result |
|---|---|---|
| The 32 PA4 cases TC-F05-01 to TC-F05-32 | E1, local build, Chrome 159, embedded PGlite | 32 Pass, 0 Fail ([log](pa4-f05-donation.log)) |
| The demo wallet is shown, preselected and limits the amount | E2, 18:31 (Vietnam) | Pass ([log](e2-wallet-check.log)); no donation was made |

The other PA4 cases were not repeated on this commit.
