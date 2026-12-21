# PA5 assignments - Team T04

Prepared from the existing [PA4 allocation](../ai-usage/pa4/04-ai-usage.md) and the supplied PA5 document and feature template. This is a proposed handoff allocation for the existing four-member team, not evidence of completed work or past authorship. The five blank student rows in PA5.docx are template placeholders.

## Feature owners and reviewers

| Member | Student ID | Scope | Use cases | Reviewer | Feature report |
| --- | --- | --- | --- | --- | --- |
| Trần Anh Khoa | 24127424 | F01 | UC-01, UC-02, UC-03, UC-15 | Hồng Gia Bảo | [Report](features/f01-account.md) |
| Hồng Gia Bảo | 24127328 | F02 / F04-forum | UC-05, UC-06, UC-07, UC-08, UC-09, UC-14, UC-19, UC-20 | Trần Anh Khoa | [Report](features/f02-forum.md) |
| Lê Nho Duy Phước | 24127508 | F03 / F04-campaign | UC-04, UC-10, UC-11, UC-12, UC-13 | Nguyễn Trần Phương Thúy | [Report](features/f03-f04-campaign.md) |
| Nguyễn Trần Phương Thúy | 24127248 | F05 | UC-16, UC-17, UC-18 | Lê Nho Duy Phước | [Report](features/f05-donation.md) |

## Work each member owns

Each owner reviews the integrated code, fills their feature status/source/design-deviation sections, maps PA4 test cases, adds missing meaningful unit tests, runs their own checks, saves evidence, records defects and significant AI use, submits a PR and reviews the assigned partner. Owners keep actual results separate from planned work. Existing tests may be reused; existing assistant runs are not personal execution evidence for another member.

Keep source changes coordinated in shared files: `server/src/auth.js`, `server/src/web.js`, `demo-ui/src/rebuild/Workspace.tsx`, `Campaigns.tsx`, `Shell.tsx`, migrations, package scripts and CI/test configuration. Documentation and feature test files can be prepared independently. Do not have each owner recreate the shared application or edit global tooling in parallel.

## Shared PA5 work - one owner per artifact

| Owner | Shared deliverable |
| --- | --- |
| Trần Anh Khoa | CI configuration/runtime/trigger alignment; actual successful PR build and unit-test evidence; release tag/notes, deployment URL/test accounts and build/start guide. |
| Hồng Gia Bảo | Coordinate manual PA4 case execution and manual/system/acceptance records outside the feature automation checklist; each feature owner supplies their own results. Coordinate isolated native PostgreSQL setup and clearly identify unexecuted suites. |
| Lê Nho Duy Phước | Consolidate PA5, feature status, deviations, traceability and PA4 exit-criteria assessment; collect contribution evidence, retrospective notes and presentation structure. |
| Nguyễn Trần Phương Thúy | Consolidate final automated counts, defects and business-logic coverage on the final integrated commit; coordinate the <=10-minute Must-feature demonstration video. |

Every member supplies their actual contribution/effort, retrospective and AI-use notes and prepares their own presentation section. The supplied rubric asks each member to speak for at least two minutes. The presentation is 15 minutes plus up to 10 minutes of Q&A; coordinate transitions and a shared demo.

## Minimum automated system-test matrix

This minimum is per project, not per developer and not per test file. Additional scenarios remain useful but do not replace explicit UC mapping.

| Owner | UC | Scenario | Existing evidence / gap |
| --- | --- | --- | --- |
| Trần Anh Khoa | UC-02 | Correct password creates an authenticated session | Existing `demo-ui/e2e/auth.spec.ts`; rerun and document. |
| Trần Anh Khoa | UC-02 | Wrong password is rejected without an authenticated session | Existing `demo-ui/e2e/auth.spec.ts`; rerun and document. |
| Nguyễn Trần Phương Thúy | UC-16 | Successful demo-wallet donation persists history, debit and campaign progress | Existing happy path in `demo-ui/e2e/campaign-donation.spec.ts`; coordinate campaign setup with Lê Nho Duy Phước. |
| Nguyễn Trần Phương Thúy | UC-16 | Insufficient balance is rejected without changing wallet/history/progress | Add/verify a dedicated browser scenario; do not claim API coverage as browser coverage. |

Forum browser scenarios and campaign rejection tests may be added/reused as extra evidence. The five wallet top-up scenarios are an extension and are recorded separately. Assign one owner to each test-case result; count a shared end-to-end run only once in project totals.

## Execution and evidence agreement

1. Confirm one base commit and the target PR branch. Current reference: `a64a8c4` on `feat-change-overall-ui`. Each report records its tested commit; run final integration/coverage on one final merged commit.
2. Follow [testing setup](../testing.md): Node 24, dependencies in both `server/` and `demo-ui/`, isolated test databases and existing test runners. Each developer uses their own checkout/database. On one machine, Playwright owns ports 34101/34102/34103 and `.next-playwright/`; run one suite at a time. Use installed Edge via `PLAYWRIGHT_CHANNEL=msedge` if appropriate.
3. Each feature owner writes into `docs/PA5/evidence/<feature>/`. Keep a tested commit, exact command, dated final run, case IDs, test counts, statement/branch totals and file scope. Check screenshots/links before handoff. Never fabricate screenshots or numbers.
4. Backend `npm run lint` is a syntax check; frontend uses ESLint. Report them accurately. PostgreSQL suites are distinct from in-memory PGlite and cannot be marked passed just because `npm test` passed without PostgreSQL configured.
5. Agree feature unit-test selection and coverage source paths centrally. Current `npm run test:coverage` combines unit/integration and reports all backend sources. Label it accurately; collect business-layer statement/branch coverage over the complete agreed source set, including untested files. Do not average percentages or relabel integration coverage as unit-only coverage.
6. CI currently uses Node 20 while the repo guide specifies Node 24, and triggers on `main` / `feature-integration`. Trần Anh Khoa coordinates these changes and captures an actual PR run. A local pass does not prove CI passed.
7. Record deviations: Next.js UI versus the PA3 Vite UI, pre-publication post review, Google login, optional gateway and wallet top-up as applicable. PA3 BR-21 explicitly had no top-up; describe the intentional demo extension rather than changing the baseline silently.
8. Submit feature reports/PRs with actual review evidence. After integration, rerun shared checks, consolidate manual/automated results separately, assess PA4 exit criteria and release the tested revision.

## Shared deliverables still requiring execution

- [ ] Four completed feature reports and evidence; results currently unfilled.
- [ ] Two UCs with two automated system scenarios each, executed and mapped.
- [ ] Separate manual/acceptance case results with actual statuses.
- [ ] Final business-logic statement/branch coverage with explicit scope and suite type.
- [ ] Actual PR review examples and successful CI build/unit-test run.
- [ ] Final release/deployment, accessible URL/test accounts and user guide.
- [ ] <=10-minute video covering all Must features.
- [ ] Contribution percentages based on evidence and summing to 100%, retrospective, AI logs and presentation.
