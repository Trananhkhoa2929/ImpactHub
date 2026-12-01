# ImpactHub — UI Engineering Rules
The current product direction is modern, warm, calm and accessible. Preserve the existing UC and local-only business behavior; do not reintroduce the old Bootstrap/SaveLives theme.

## Architecture
- Use the App Router with route-specific page, loading, error and not-found boundaries. Default to server-rendered static composition; keep browser state, Radix and Motion in client modules.
- Keep persistent demo state behind the shared controller/context and storage abstraction. All mutations are local, with immediate UI updates; do not invent a backend or real payment processing.
- Store search, category, sorting, tabs and pagination in URL query state (nuqs). Keep detail URLs reloadable and use parallel/intercepting routes when a preview preserves list context.
- Match skeleton geometry to the actual UI. Use next/image with correct sizes, reserved aspect ratios and priority for the hero.

## Design
- Geist Sans + Geist Mono loaded through local next/font package integration. Use restrained tracking, text-balance for headings, text-pretty for copy, tabular numeric alignment.
- Tailwind CSS v4 with semantic OKLCH tokens; forest green, warm canvas, tinted neutrals and subtle borders. Respect spacing rhythm and concentric radius.
- Favor meaningful editorial/asymmetric compositions, not excessive decorative cards. Maintain readable widths, min-width:0 and responsive grids.
- Use supplied real campaign photos only when relevant; current illustrations are demo artwork, not photographs of beneficiaries.

## Motion & interaction
- Motion/react via LazyMotion and reducedMotion=user; spring settings 300/25, restrained stagger and shared layout indicators. Keep initial content visible and do not animate transform simultaneously with CSS transform transitions.
- Radix for dialog/dropdown focus management; cmdk for Ctrl/Cmd+K; keyboard-accessible navigation and visible focus.
- Default, loading, empty, error and partial states should be implemented and tested for new features; no hidden controls or fabricated success states.
- Mobile touch targets 44px where practical; prevent horizontal page overflow and account for safe areas.
- Use hydration-safe external store snapshots; never read browser-only values during server rendering. Prefer CSS media queries.

## Evidence required
- Production build, type checking, ESLint, regression tests and desktop/mobile screenshots.
- No claim of zero CLS, complete accessibility, all-state coverage or production-ready security without specific measurements/tests.
- For future server mutations, use React 19 useOptimistic when appropriate. Native View Transitions may be adopted after stability and browser support testing.
