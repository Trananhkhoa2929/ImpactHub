# F05 local verification — 2026-12-21

Base: `c4350c3` on `feat-change-overall-ui`; test additions were present in the working tree. This is not evidence of a final integrated commit or a personal run by the named student. Runtime: Node v24.17.0, npm 11.13.0; Windows; local PGlite and Chromium via Playwright.

- `cd server; npm run lint`: passed (JavaScript syntax check).
- `cd server; npm run test:unit`: 34 passed, 0 failed, 0 skipped; project-wide suite.
- `node --test server/test/donation.test.js server/test/donation-service.unit.test.js`: 7 passed, 0 failed, 0 skipped (mandatory donation model/service).
- `cd server; npm run test:coverage`: 105 passed, 0 failed, 0 skipped; combined unit + PGlite integration, whole backend: statements 2,228/2,510 (88.76%), branches 804/964 (83.40%). This is not business-layer-only or unit-only coverage. Native PostgreSQL was not selected.
- `cd server; npx c8 --all --include 'src/modules/donation/donation.model.js' --include 'src/modules/donation/donation.service.js' --reporter=text --reporter=json-summary --reports-dir=coverage-f05-unit node --test test/donation.test.js test/donation-service.unit.test.js`: 7 passed; unit-only, listed two files: statements 92/110 (83.63%), branches 58/63 (92.06%). This scope excludes campaign progress business logic and is not complete F05 coverage.
- `cd demo-ui; npm run lint`: passed (ESLint).
- `cd demo-ui; npm run build`: passed.

No screenshot was captured for these runs. PostgreSQL requires two separately verified disposable test databases; final CI, project-wide business-logic coverage and full PA4 results remain pending team integration.
- `cd demo-ui; npx playwright test e2e/campaign-donation.spec.ts e2e/donation-insufficient.spec.ts e2e/wallet-top-up.spec.ts --workers=1`: 7 passed, 0 failed (2 UC-16 scenarios and 5 top-up extension scenarios), Chromium, 3.6 minutes. The new insufficient-balance test initially failed because a broad alert locator also matched Next.js's route announcer; after narrowing the locator the suite passed. No screenshots were retained as evidence for the passing run.
