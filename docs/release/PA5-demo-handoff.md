# PA5 release candidate — demo and final handoff

## Local release procedure

Use Node.js 24, install locked dependencies with `npm ci` in `server/` and `demo-ui/`. Start with an isolated local database. Follow `server/README.md` to provision the first admin; never commit credentials. Start `npm run dev` in server and `npm run dev -- --port 3014` in demo-ui. Open http://localhost:3014 and check http://127.0.0.1:4000/api/health. For a production frontend build, run `npm run build` and `npm start -- --port 3014` from demo-ui. Set IMPACTHUB_API_URL at build time if the API is not at its default address. For public deployment use a real PostgreSQL instance, explicit CLIENT_ORIGIN, HOST=0.0.0.0, HTTPS and a securely provisioned JWT_SECRET; do not reuse demo credentials.

## Demonstration script (target 7–9 minutes)

1. 0:00–0:45: introduce scope and simulated donations only; show public homepage and campaign list.
2. 0:45–2:00: register a donor, log in and inspect the profile; demonstrate role restrictions.
3. 2:00–3:30: submit a forum post, review it as administrator, show public visibility and comments/search.
4. 3:30–5:30: assign Organizer role, create a draft campaign, submit it, reject with reason, resubmit and approve as a separate admin.
5. 5:30–7:00: make a simulated donation, inspect wallet/history/progress, demonstrate insufficient balance and closed campaign restrictions.
6. 7:00–8:30: show test results, limitations and architecture; close with release and next steps.

For the demo, prepare separate administrator, organizer and donor accounts; register/assign roles via the UI, create synthetic campaigns and confirm the wallet balance. The automated browser suite independently seeds equivalent QA fixtures in a unique local database. Do not use its credentials or database in production.

## Final submission gate (WBS 5.11.5, 5.12.3, 6.1–6.3)

- Review and merge the integration PR; verify GitHub Actions checks.
- Verify actual hosted frontend/API/database URLs and smoke test all five flows.
- Prepare final slides (problem, scope, architecture, implementation, testing evidence, limitations, contributions); record a working software video <=10 minutes, then verify playback.
- Record final PA5 contribution/AI usage evidence, attach final report PDF/source and check submission links.
- Rehearse the presentation with the team; retain local build and screenshots as fallback. Final presentation planned 17 December 2026.

## Release decisions and known limitations

The integrated candidate uses the coherent `feat-auth-approval` API/UI with PGlite locally and a PostgreSQL production option. Other feature branches and the 15 December demo-ui redesign use different contracts; preserve them for review rather than blindly merging incompatible code. Real payment transfers, external identity verification, production load testing and accessibility certification are outside the verified scope. The public deployment and final presentation are not claimed completed.
