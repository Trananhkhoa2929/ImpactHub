# Feature integration review

## Scope

Base main: 364eaae. Document: fe92bdf. Source refs: demo-ui e6f8540, feat-auth-approval 49d8778, feat-campaign-management 2ce9937, forum 80c88d2, donation 7c1104d. No merge to main is authorized by this work.

## Conflict resolution and preservation

- Retain e6f8540 design.css, layouts.css and public assets without changes; wire its screens to real API data instead of local mock state. Add post approval and sandbox return screens using the same primitives and layouts.
- Campaign, forum and donation share the existing PA3 UUID schema and their original service/repository modules. Add account cookie sessions, role/profile operations, audit and approval metadata with migration 0005.
- Original auth/approval numeric schema, content implementation and original workflow tests are archived under original-auth-approval and retained in Git history. They are not active duplicate migrations or a parallel database. The new integrated-workflows.test.js exercises the merged behavior.
- Conflicting business rules require a choice: the campaign module allows title-only drafts, editing approved campaigns with reapproval, and public historical closed campaigns; it does not close drafts. Use these PA3 lifecycle rules instead of the older auth branch variants. Posts use approval before public visibility and return to pending when edited, with the forum branch's reactions, comments, report queue and moderation retained.
- Use original donation module constraints (whole VND, minimum 10000, message up to 200 characters, atomic wallet/record/total, idempotency). VNPay is a local simulator only. Keep native API routes alongside the UI projection; the old numeric-ID / JSON content API contract is not guaranteed backward compatible.
- Source branch commits are merged into the review branch; no source branches are rewritten or deleted. PA4/W10/W11 and AI logs from main remain unchanged.

## Executed verification

| Check | Observed result |
|---|---|
| Six SQL migrations on isolated PGlite, reapplied through migration tracker | Pass |
| Server JavaScript syntax lint | Pass |
| Server test suite | 34 reported, 28 pass, 0 fail, 6 skipped |
| Integrated workflow subtests | Account/profile/authorization/origin; campaign submission/rejection/reapproval; wallet donation/replay/anonymous public donor list; signed sandbox IPN with duplicate protection; forum approval/reaction/comment/report/moderation; closing/audit/logout: all pass |
| Next.js lint | Pass, zero errors/warnings |
| Next.js production build / TypeScript | Pass, 34 generated static pages |
| Vite lint and build | Pass, zero lint errors/warnings |
| Edge browser smoke (isolated database, actual Next production server) | Seven checkpoints pass: guest list, cookie login, campaign creation, admin approval, donation/history, progress and unauthorized admin route; no page exceptions |

## Open acceptance items

- Native PostgreSQL suites: not completed. A private local PostgreSQL instance was initialized and started, but the follow-up test database setup was blocked by the tool environment. The instance was stopped. The 6 skipped tests include a donation integration suite with multiple nested cases. Do not treat PGlite as evidence for native PostgreSQL concurrency/locking or production database deployment.
- The signed sandbox IPN and adapter unit tests passed; full hosted simulator UI success/cancel/decline/expiry suite remains part of skipped native PostgreSQL tests.
- Forum and post approval were tested through the real API, not every browser interaction. No exhaustive screen-by-screen visual/accessibility comparison or hosted deployment was done.
- Database conversion for existing numeric-ID data is not implemented. Fresh development schema is verified. No real data, funds, deployment, or production services were touched.
- Review these conflicts and remaining test coverage before merging to main.
