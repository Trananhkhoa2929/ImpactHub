# Playwright tests for #160, 23/12/2026

Commit `2a2addd`, E1 (local), new builds of this commit, Chrome 159. Phước started the runs with Claude Code.

23 tests for donations, wallet top-ups and VNPay, in three runs: 23 Pass, 0 Fail ([log](playwright-payments.log)). The two tests in `donation-vnpay.spec.ts` ran on a build with `NEXT_PUBLIC_SHOW_VNPAY_DONATION=true`, the others on the default build.

The F05 log that was here before was removed, see the correction in [final-43f901a](../final-43f901a/README.md).
