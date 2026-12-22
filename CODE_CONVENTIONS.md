# ImpactHub — Code Conventions

Team T04 · Introduction to Software Engineering · PA5

These conventions apply to new and modified code in ImpactHub. They complement [CONTRIBUTING.md](CONTRIBUTING.md), the existing [.editorconfig](.editorconfig), [database guide](database/README.md), and [testing guide](docs/testing.md). Preserve existing public contracts and file paths; do not reformat or rename unrelated code merely to match this guide.

## 1. Naming

Use descriptive English identifiers. Avoid unexplained abbreviations and ambiguous names such as `data1`, `tmp`, or `x` outside short, obvious expressions.

| Item | Convention | Example |
| --- | --- | --- |
| Variables, parameters, functions and methods | camelCase; verbs for actions | `campaignId`, `getWallet`, `createDonation` |
| Booleans | is/has/can/should prefix where useful | `isApproved`, `hasPermission` |
| Classes, types, interfaces and React components | PascalCase | `CampaignController`, `CampaignStatus`, `WalletTopUp` |
| React hooks | camelCase starting with use | `useModel` |
| Fixed configuration constants and enum members | UPPER_SNAKE_CASE | `MAX_PAGE_SIZE`, `CampaignStatus.DRAFT` |
| Environment variables | UPPER_SNAKE_CASE | `DATABASE_URL`, `JWT_SECRET` |
| Database tables and columns | singular table names and snake_case | `user_account`, `campaign_id`, `updated_at` |
| CSS classes and route segments | kebab-case; preserve framework-required names | `hero-controls`, `campaign-details`, `page.tsx` |

For files, follow the local module pattern: existing backend classes such as `CampaignController.js` use PascalCase; feature modules such as `donation.controller.js` use lowercase role suffixes. Use PascalCase for named React component files (e.g. `WalletTopUp.tsx`), and retain Next.js special filenames such as `page.tsx` and `layout.tsx`. Tests use descriptive names and the existing test directory conventions.

## 2. Formatting and readability

- Follow .editorconfig: UTF-8, LF line endings, 2-space indentation, final newline, and no trailing whitespace (Markdown exception).
- Use consistent spacing, braces and semicolons for new statements; match the surrounding quote style (backend commonly uses single quotes, frontend varies). Avoid mixing formatting styles within a file.
- In demo-ui/, Prettier formats `src/`: run `npm run format` before committing, and `npm run format:check` to check without changing files.
- Prefer `const` unless reassignment is necessary; use `let` rather than `var`. Use strict equality (`===` / `!==`).
- Organize imports: platform and third-party dependencies, then shared and local modules. Use ES modules; retain explicit .js extensions in relative backend imports.
- Keep functions focused, reduce deeply nested conditions, and extract repeated logic when it improves clarity. Comment the reason for non-obvious behavior, not every line. Remove unused imports and temporary debug logs.

## 3. Backend (server/)

- Respect the existing Express controller → service → repository/adapter architecture. Controllers translate HTTP requests and responses; services enforce business rules; repositories encapsulate persistence. Wire dependencies through the existing composition root rather than constructing unrelated connections inside handlers.
- Validate untrusted input at the API boundary; enforce authorization on the server even when the UI hides an action. Use existing validation and error middleware; return appropriate HTTP status codes and consistent response shapes. Do not leak stack traces, tokens, credentials or personal data.
- Use async/await and handle expected failures; do not silently swallow unexpected errors. Preserve existing API contracts and document intentional changes with affected clients.
- Use parameterized SQL, not concatenated user input. Keep database writes inside a transaction when multiple changes must succeed or fail together (e.g. simulated donation, wallet debit and campaign total).

## 4. Frontend (demo-ui/)

- The canonical UI is Next.js + React + TypeScript. Follow the existing App Router and component structure; keep shared UI reusable and use existing styles/tokens. Keep the retained Vite client compatible if a shared API changes.
- Type props, API payloads and state; avoid unnecessary any. Use descriptive state pairs (`isOpen`, `setIsOpen`) and event handlers (`handleSubmit`). Use client components only where interactivity or browser APIs require them.
- Use the existing API/state layer rather than duplicating server rules in the UI. Provide loading, empty, error and success states; prevent accidental duplicate submissions. Use accessible labels, keyboard-friendly controls and responsive layouts.
- Do not modify unrelated screens or shared navigation without coordinating with the feature owner. Test the affected user flow, including invalid input and failure states.

## 5. Database (database/migrations/)

- The SQL migrations are the schema source of truth. Use lowercase snake_case identifiers and uppercase SQL keywords; consistent indentation and meaningful constraint/index names where applicable.
- Preserve existing UUID key and foreign-key conventions. Add CHECK, UNIQUE, NOT NULL and FK constraints where appropriate. Store monetary amounts using the established integer VND representation, not floating-point arithmetic.
- Add a new ordered SQL migration for schema changes; do not edit already-applied migrations. Follow the existing filename pattern (e.g. 0003_demo_wallet.sql) and use the next available migration number. Update the database guide when schema or setup changes.
- Use explicit transactions for related writes. Map SQL snake_case fields to the established camelCase application contract. Demo seeds should be safe to rerun; use isolated development/test databases, never production. Follow the database guide for PostgreSQL and PGlite checks.
- Do not commit .env files, real secrets, database dumps, local PGlite data or production records. Document new variables with safe placeholders in .env.example.

## 6. Git branches and commits

Follow [CONTRIBUTING.md](CONTRIBUTING.md) as the source of truth for workflow. Create a focused branch from the current main (or active integration branch). Use lowercase, hyphen-separated names after the prefix.

| Prefix | Purpose | Example |
| --- | --- | --- |
| feat/ | New feature | feat/campaign-search |
| fix/ | Bug fix | fix/donation-validation |
| docs/ | Documentation | docs/code-conventions |
| chore/ | Tooling/configuration | chore/pa5-database-setup |

Use Conventional Commits: type(scope): short imperative description. Existing types include feat, fix, docs, test and chore. Examples:

- feat(campaign): add category filter
- fix(donation): reject invalid amounts
- docs(db): clarify environment setup
- test(server): cover empty wallet

Keep each commit and PR focused. Do not push directly to main, rewrite a shared branch, or commit generated artifacts, node_modules, credentials or unrelated changes. Open a PR using the template, request at least one reviewer, respond to meaningful review comments, and obtain at least one approval and passing required CI before merging into main or the integration branch.

## 7. Tests and pre-PR checklist

Use the existing Node test runner in server/ and Playwright for browser E2E in demo-ui/. Follow the [testing guide](docs/testing.md); use descriptive test cases, arrange/act/assert where helpful, and isolate test data. Add or update tests for changed behavior, including failure and boundary cases.

Run the relevant checks from the repository root (each subshell starts from the root):

```sh
(cd server && npm ci && npm run lint && npm test)
(cd demo-ui && npm ci && npm run lint && npm run build)
```

Use the equivalent sequential commands in Windows PowerShell. For database changes, also run the appropriate db:check, db:migrate and db:seed commands on an isolated database; for UI flows, run relevant E2E tests. Report skipped tests and any unverified deployment behavior honestly. The required CI jobs are Server Tests and Web Lint & Build; do not bypass failing checks.

- [ ] Names, formatting and architecture match the affected module.
- [ ] No secrets, unrelated changes or generated artifacts are included.
- [ ] Relevant tests, lint and build have been run; results are recorded in the PR.
- [ ] Documentation and configuration examples are updated if needed.
- [ ] Required reviewers and CI checks are requested; review feedback is addressed before merge.
