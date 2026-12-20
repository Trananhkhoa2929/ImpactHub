# PR #85: UI review evidence

## Scope

The interface refresh covers the landing and about pages; login and registration; campaign discovery, detail, progress, creation and personal campaign management; donation checkout/history; community browsing, search and posting; profile/settings; and the admin campaign, post, report and user screens.

The existing Platform / Community / Resources / About navigation is retained, with functional destinations in its dropdowns and role checks on private/admin screens. The change also makes automatic development insights opt-in.

## Before and after

Before: `main` at `294ca87`, after the merge of testing infrastructure PR #83. After: UI source at `e7a8deb` on `feat-change-overall-ui`; the review fixes change local startup/configuration and do not alter these screens. Screenshots were captured on 2026-12-20 in Chromium at 1440 x 1000 (desktop) and 375 x 1000 (mobile), using the same isolated in-memory API and disposable campaign fixtures. These images show the first viewport, not the full page.

Only the temporary preview checkouts' Turbopack root was adjusted to use the existing shared dependencies; its UI source was unchanged.

| Screen | Before | After |
| --- | --- | --- |
| Home, desktop | ![Home before](before-home-desktop.png) | ![Home after](after-home-desktop.png) |
| Home, mobile | ![Mobile home before](before-home-mobile.png) | ![Mobile home after](after-home-mobile.png) |
| Login, desktop | ![Login before](before-login-desktop.png) | ![Login after](after-login-desktop.png) |
| Campaign discovery, desktop | ![Campaigns before](before-campaigns-desktop.png) | ![Campaigns after](after-campaigns-desktop.png) |

## Duy Phuoc's requested fix

- The development launcher defaults to `http://127.0.0.1:3001`, consistent with the backend setup and VNPay sandbox return URL.
- `server/.env.example` includes that exact origin in `CLIENT_ORIGIN`. Existing local `.env` files need the same addition and an API restart.
- If the launcher selects another port, including a custom `PORT`, it prints the exact origin to add and reminds the developer to restart the API.
- The frontend README and startup instructions in the UI handoff use port 3001.
- PR #83 is already merged into `main`; its test infrastructure is no longer part of this PR's diff against `main`.

## Verification

- `cd server && npm test`: 83/83 tests passed, using isolated PGlite for local integration. PostgreSQL-specific suites were not selected.
- `cd demo-ui && npm run lint`: passed.
- `cd demo-ui && npm run build`: passed, including TypeScript checking.
- Direct API checks with `CLIENT_ORIGIN` read from `server/.env.example`: registration returned 201 and login returned 200 from `http://127.0.0.1:3001`; an unlisted origin remained blocked with 403.
- Launcher checks: default port selection, occupied-port fallback and warning, custom `PORT` warning, invalid `PORT` rejection.
- The eight before/after browser captures completed without uncaught JavaScript errors.

Render deployment, real PostgreSQL, VNPay sandbox payments and browsers other than Chromium were not rechecked for this review follow-up.