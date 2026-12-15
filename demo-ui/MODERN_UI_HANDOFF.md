# ImpactHub Modern Frontend
Next.js 16.4.6 / React 19.3.0 / Tailwind CSS 4.3.5. Frontend only; no backend or real transactions.

Run: npm.cmd install; npm.cmd run dev -- --port 3110
Production: npm.cmd run build; npm.cmd run start -- --port 3110

- App Router: explicit route files, server layouts/static home content, screen modules and shared client controller.
- Modal detail: @modal/(.)community/[id] preserves the list on soft navigation; direct URL/reload renders the full post.
- Geist fonts, OKLCH tokens, Motion spring and stagger, Radix accessible dialogs/menus, cmdk search, URL state via nuqs.
- Old UI archived; original demo data and localStorage keys retained. Hero/category SVGs are illustrative.
- Audit: 23 routes x 2 viewport sizes, desktop 1440 and mobile 360. See modern-ui-audit/results.json.
- Regression scripts: smoke-ui.mjs, test-interactions.mjs, admin-smoke.mjs, mobile-interactions.mjs. New: modern-feature-test.mjs and modern-ui-audit.mjs. Set TEST_BASE_URL to the running local address.
- Scope: interactive state uses synchronous local storage, not useOptimistic/server actions. Static elements are server-rendered where practical; the central client provider still owns mutable demo state. Native View Transitions, exhaustive five-state audits, measured CLS and full accessibility certification are not claimed.
