# ImpactHub Next.js frontend

The Next.js 16 / React 19 frontend uses the Express REST API in `../server`. Account state, permissions, moderation, campaigns and simulated wallet transactions are now persisted by the backend, not localStorage.

## Run locally

Follow [the backend setup](../server/README.md) to install dependencies, create the first administrator and start the API on port 4000. Then, in a separate PowerShell window:

```powershell
cd D:\Impact_Hub\demo-ui
npm.cmd ci
npm.cmd run dev -- --port 3014
```

Open http://localhost:3014. Next.js proxies `/api/*` to `http://127.0.0.1:4000` by default. The backend authorizes all actions. A new account is a Donor; an Admin assigns the Organizer role. Pending or rejected posts and campaigns are not public. All donations remain simulated.

## Verification

```powershell
npm.cmd run build
npm.cmd run lint
node backend-ui-test.mjs
```

Run the isolated browser test only when ports 4000 and 3014 are free. It uses a separate in-memory database and creates its own test users. For API tests, run `npm.cmd test` in `../server`. See the backend README for API contracts, configuration and scope.

The original public/editorial and account/admin workspace UI is preserved. The admin post approval queue is available at `/admin/posts`.
