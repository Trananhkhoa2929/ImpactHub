# ImpactHub Frontend Review

Next.js 16 / React 19 / TypeScript frontend based on the ImpactHub Figma All-Screen use cases. Login and the campaign screens (UC-04 list and detail, UC-10 to UC-13) use the ImpactHub API (`server/`, see the root README); the other screens still use browser data. No external payment connection is used.

## Run locally

```powershell
cd demo-ui
npm.cmd install
npm.cmd run dev
```

Visit http://127.0.0.1:3001/campaigns. The API URL defaults to http://localhost:3000; set `NEXT_PUBLIC_API_URL` in `.env.local` to change it. On Windows PowerShell, use `npm.cmd` if the npm PowerShell shim is blocked by execution policy.

## Rebuilt UI

The active Next.js pages use the independent design system in `src/rebuild/`, with distinct public, workspace and focused-task layouts.

The reference typography uses Matter (400, 500, 600) and Gooddog New. Font binaries are not distributed with the repository. If you have the appropriate webfont licenses, install them locally in `public/reference-fonts/` using the following filenames:

- `matter-400.woff2`
- `matter-500.woff2`
- `matter-600.woff2`
- `gooddog.ttf`

Without these files, the browser uses the configured Arial/sans-serif fallbacks. The local font directory is ignored by Git.

## Main flows

- UC-01/02/03: Register, log in, view and edit profile
- UC-04/10/11/12/13/16/17/18: Browse and manage campaigns, admin review, simulated donation, progress, donation history
- UC-05/06/07/08/09/19/20: Browse/search/create forum posts, comment, react, share, edit, delete and report
- UC-14/15: Moderate reported posts and manage account roles

Use the avatar menu or workspace navigation to reach organizer/admin demo screens. Data is stored in browser localStorage; clearing site data resets the demo. Image uploads are local previews/data URLs (max 2 MB), not uploaded to a server. Donations deduct only the simulated wallet.

## Checks

```powershell
npm.cmd run build
npm.cmd run lint
node smoke-ui.mjs
node test-interactions.mjs
node admin-smoke.mjs
node mobile-interactions.mjs
```

The UI reproduces the Figma structure and core styling, including 1440px desktop and 360px mobile layouts; visual parity has been checked for selected screens, but it is **not** a fully pixel-perfect 1:1 reproduction of every screen/state. Some less common error/loading/empty states remain approximated.
