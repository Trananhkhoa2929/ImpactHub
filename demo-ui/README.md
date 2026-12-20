# ImpactHub frontend

The integrated ImpactHub application with a Playful Minimalism visual system. Existing campaign, community, authentication, donation and administrative flows remain connected to the Express API.

## Run locally

Install dependencies once after checkout or after dependency changes:

```sh
npm ci
```

Start the frontend:

```sh
npm run dev
```

Open the `http://127.0.0.1:3001` URL printed by the terminal (or the next free port). Run the existing backend separately on port 3002 and include the frontend origin in its existing CLIENT_ORIGIN setting. The sample `server/.env.example` already allows `http://127.0.0.1:3001`; add it to existing `server/.env` files and restart the API. If port 3001 is busy, or you set `PORT` to another value, the launcher prints a reminder to add the selected origin to `CLIENT_ORIGIN` and restart the API before logging in or submitting forms. Port 5173 is reserved for the separate Vite `client/`. See [backend setup](../server/README.md).

On Windows, use `npm.cmd` if PowerShell blocks the npm shim.

## UI implementation and verification

See [PLAYFUL_UI_HANDOFF.md](PLAYFUL_UI_HANDOFF.md) for design tokens, changed files, original SVG components, font/Vietnamese fallback, validation evidence and scope boundaries.

```sh
npm run lint
npx tsc --noEmit
npm run build
npm run test:e2e
```

The API client, shared controller, route definitions, role guards and form behavior are unchanged. The previous template experiment is retained on branch `demo/nonprofit-template`.

## Functional modules

The original **Platform / Community / Resources / About** navbar is retained. Functional screens are linked inside its existing dropdowns; there is no secondary module bar or extra row of module links.

- Platform: discover campaigns, start a fundraiser, my campaigns, donation history and profile.
- Community: forum, share a story and find a conversation.
- Resources: about, account settings, donations and role-filtered administration.

Private screens retain their sign-in requirements. Campaign creation requires Organizer or Admin; administration links appear only for Admin accounts. The home-page directory also links to the same existing screens.

Automatic Next Instant Insights are opt-in in development, and the normal dev indicator is disabled. Compile/runtime errors are still reported.
