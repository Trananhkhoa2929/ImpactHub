# ImpactHub Playful Minimalism UI

Branch: `feat/playful-minimalism`.

## Baseline and scope

The redesign uses the existing integrated application from `chore/setup-testing` (`588a19d`), which includes `main` (`46556ce`). The experimental external template remains on `demo/nonprofit-template`; it is not the foundation of this redesign.

The application remains Next.js App Router + React, the existing shared CSS layouts, Motion provider, Radix dialogs and Lucide icons. Campaigns, community posts, wallet, profile and administrative screens still use `src/rebuild/model.ts`, the context and the existing API client. The API endpoint/payload/response definitions, role guards, form validation, handlers and navigation destinations were not changed.

All tracked changes are inside `demo-ui/`. Backend, database/migrations, CI, Playwright config and existing tests remain unchanged. No mock data was introduced into the application. Browser checks use disposable fixtures through the actual API and a separate in-memory PGlite database.

## Visual changes

- White and warm-neutral surfaces with black typography/actions. The semantic error, warning and success palette remains distinct.
- Plus Jakarta Sans headings, DM Sans body text, 1200px content measure and an 8px spacing rhythm.
- Centered landing hero with the existing headline and two original CTA destinations, surrounded by four original flat SVG characters. Two characters are used on smaller screens, below the controls.
- Pill buttons, restrained cards, neutral inputs, clear focus rings, minimal navigation and organized footer.
- The existing campaign imagery remains central. Feature tabs, disclosures, campaign cards and every landing section are retained.
- Consistent styles for authentication, campaign discovery/detail/progress/create/edit, donation, community, profile, donation history and personal/admin workspaces.
- Decorative artwork is limited to hero, auth and empty states. No floating mascots in management screens.
- Gentle CSS floating, 600ms hero entrances with 80ms stagger, light hover transforms and reduced-motion handling. Native scrolling is retained.

The reference image mentioned in the request was not attached. The supplied Family.co website and written design specifications informed the composition. No Family branding, artwork or source code was copied.

## Fonts and dependencies

No application dependencies were added. Both fonts use the existing `next/font/google` loader and are self-hosted after build. First-time builds need access to Google Fonts.

Plus Jakarta Sans includes its Vietnamese subset. The installed Google DM Sans font lacks some Vietnamese glyphs, verified from the built WOFF2 cmap. Those glyphs fall back to Plus Jakarta Sans through the explicit CSS font stack; automatic Arial fallback was disabled for DM Sans so this ordering is respected. The Vietnamese sample includes words for donations, community, fundraising, campaigns, organizers and administrators.

## Files

| File | Purpose |
| --- | --- |
| `src/app/layout.tsx` | Font variables and shared visual stylesheet import; layout/provider interfaces retained |
| `src/rebuild/playful.css` | Centralized tokens, shared components, page styling, responsive rules and motion |
| `src/rebuild/PlayfulIllustrations.tsx` | New `Friend`, `HeroFriends`, `WelcomeIllustration` SVG components |
| `src/rebuild/Marketing.tsx` | Presentational hero composition; all sections/data/feature-tab logic retained |
| `src/rebuild/Workspace.tsx` | Decorative authentication illustration only |
| `src/rebuild/primitives.tsx` | Original decorative character in shared empty state; props unchanged |
| `src/rebuild/design.css` | Removed unused proprietary Matter/Gooddog font-face declarations |
| `.gitignore` | Ignore local screenshots/audit artifacts |
| `package.json`, `scripts/dev.mjs` | Carry forward the previously requested dev launcher, unchanged from the preview branch; no dependency changes |
| `README.md`, `PLAYFUL_UI_HANDOFF.md` | Startup and visual handoff |

The new SVG components have no hooks, event handlers or data fetching. All mascot artwork was created for this implementation.

## Run the integrated application

Use Node 24 and install dependencies with `npm ci` in the appropriate package after switching branches.

The UI still needs the existing backend. Follow `../server/README.md` for its normal setup; migrations and seeds already exist. When using the default IPv4 frontend URL, the backend's existing origin configuration must include it:

```powershell
# Backend terminal, from server/
$env:CLIENT_ORIGIN='http://127.0.0.1:5173,http://localhost:5173'
npm run dev
```

```powershell
# Frontend terminal, from demo-ui/
npm run dev
```

Open the exact `127.0.0.1` URL printed in the terminal. The previously authorized launcher prefers 5173 and chooses another free port when needed; update CLIENT_ORIGIN through the existing backend configuration if a different port is selected. This does not change the backend's CORS implementation.

## Validation

Executed on the final visual code with Node 24:

| Check | Result |
| --- | --- |
| `npm run lint` | Pass |
| `npx tsc --noEmit` | Pass |
| `npm run build` | Pass, existing App Router routes compile |
| Existing `scripts/integration-browser-smoke.mjs` | 7 checks pass: guest campaign list, login, campaign creation, admin approval, wallet donation/history, progress, donor admin denial |
| `npm run test:e2e` | Latest default run: 2 auth scenarios pass with 2 workers |
| Production browser layout audit | 104 route/role/viewport checks: 26 combinations at 375, 768, 1024 and 1440px; campaign-image follow-up at the same four widths after reserving a responsive 3:2 ratio |
| Horizontal overflow / mascot-content overlap | None in tested layouts |
| Production page/hydration errors | None in tested layouts |
| Feature tabs, keyboard navigation, quick search/Escape, mobile menu | Pass |
| Reduced motion | Mascot duration reduced to 0.00001s; animation delays removed |
| Semantic palette text contrast | Six sampled pairs meet 4.5:1; lowest sampled ratio 4.74:1 |
| Behavior-sensitive JSX bindings | 119 event/value/disabled/href/type bindings unchanged in edited components |
| Protected source comparison | Controller, API client, context/types, route definitions, backend, DB, CI and test configurations unchanged |
| Vietnamese font sample | Plus Jakarta Sans covers the sampled codepoints; DM Sans uses the documented fallback |

Screenshots and machine-readable results are in `.visual-check/` (ignored). In particular:

- `.visual-check/screenshots/guest-_-1440.png`: desktop landing.
- `.visual-check/screenshots/guest-_-375.png`: mobile landing.
- `.visual-check/screenshots/guest-_login-1440.png`: authentication.
- `.visual-check/screenshots/donor-_profile-1440.png`: profile and wallet.
- `.visual-check/screenshots/admin-_admin_campaigns-375.png`: mobile administration.
- `.visual-check/results.json`: all responsive checks.
- `.visual-check/fonts.json`, `.visual-check/contrast.json`: sampled glyph/contrast audits.

Test fixtures are not deployment data or measured project impact statistics. These checks establish the exercised UI behavior, not complete coverage of every business case or full WCAG conformance.

## Remaining limitations / existing issues

- Automatic Instant Insights validation is now opt-in (`manual-warning`) by user request. Standard dev indicators and Request Insights are disabled; compile/runtime errors remain available. Browser checks confirmed no Insight badge after navigation.
- Earlier parallel dev runs timed out while automatic Instant Insights validation was active. After opting out of automatic validation, the latest unchanged auth E2E suite passed both scenarios with its default two workers.
- Real PostgreSQL, hosted deployment, VNPay sandbox settlement, other browser engines and physical mobile devices were not verified in this change.
- Navigation/rendering of the existing internal pages was checked. All profile, forum, reporting, role-management, failure/retry and edge-case mutations were not exhaustively exercised; their implementation and handlers were preserved.
- The supplied reference screenshot was absent; the website reference and written brief were used.

## Module-access follow-up

The existing functional screens are now discoverable directly through links integrated into the primary navbar and a six-item directory on the home page, without a secondary bar. `ModuleNavigation.tsx` adds the presentational `ModuleNavigation`, `ModuleDirectory` and `ModuleGate` components; `Shell.tsx` integrates the module links into its existing primary navbar and includes contextual titles on sign-in/role gates, and `Marketing.tsx` includes the directory. Auth/role predicates and all route destinations remain unchanged. Admin links remain Admin-only.

Additional updated files: `next.config.ts` for development diagnostics, `eslint.config.mjs` to ignore generated local visual artifacts, and the existing visual stylesheet/docs. No backend, API, route definition, auth implementation or test configuration changed.

Follow-up verification: lint, type-check and build pass; default `npm run test:e2e` passes 2/2. Actual live-page checks clicked all six module links at 375/768/1024/1440px (24 checks), with zero horizontal overflow, runtime errors or visible Insight badges. Auth/role condition initializers were compared to the prior commit and are unchanged.

Screenshots: `.visual-check/modules-live-desktop.png`, `.visual-check/modules-live-mobile.png`, `.visual-check/modules-directory.png`. Detailed navigation results: `.visual-check/module-routes-results.json`.

## Single-navbar consolidation

The secondary module navigation row was removed. Core module links are inside the primary navbar; the existing fundraiser CTA retains its authentication handler. At widths below 1280px all six links are available in the existing hamburger menu. More contains the remaining community, account-settings and role-filtered administrative tools. Quick search retains the original complete destination list.

Validation: lint and production build/type-check pass. Browser checks exercised six module actions at 375/768/1024/1440px (24 checks), verified no secondary module bar, tested More/Escape, and found no page overflow or runtime errors. Evidence: `.visual-check/navbar-desktop.png`, `.visual-check/navbar-mobile.png`, `.visual-check/navbar-results.json`.
