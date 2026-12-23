# F05 after the VNPay choice was hidden, 23/12/2026

Pull request #160 hides the VNPay choice in the donation form. These checks were made in E1 (local) on its commit `2a2addd`: Chrome 159, embedded PGlite. Phước started the scripts with Claude Code.

| Check | Result |
|---|---|
| The 32 PA4 cases TC-F05-01 to TC-F05-32 | 32 Pass, 0 Fail ([log](pa4-f05-donation.log)) |
| Playwright tests for donations, wallet top-ups and VNPay, in three runs | 23 Pass, 0 Fail ([log](playwright-payments.log)) |

- The two tests in `donation-vnpay.spec.ts` ran on a build with `NEXT_PUBLIC_SHOW_VNPAY_DONATION=true`. All other tests ran on the default build.
- The other PA4 cases were not repeated on this commit.
