# Additional checks, 23/12/2026

These checks cover functions that have no PA4 case or were only partly tested in the browser. They are not PA4 cases, and PA4 was not changed.

- `cases.mjs` (with `harness.mjs`, `screens.mjs`, `run.mjs`): 12 browser checks in E1 (Chrome 159, embedded PGlite). The application code is that of commit `0b367c4`; `main` 46a737f has the same code. Result: 12 of 12 pass, see `assertions.log`. Phước ran the script.
- The first run had one failed and one blocked check. Both were errors in the script (a wrong value in a request and a wrong locator), not in the application. The script was corrected and both checks were repeated.
- `e2-token-checks.mjs`: read-only requests to the deployed system (E2). No account and no data is created. Requests without a token, with a malformed token and with a forged signature get 401 on five routes. A token without a signature gets 403 from the Vercel firewall (`x-vercel-mitigated: deny`) before it reaches the API; the API itself answers 401 in E1. For this reason the last line of the log says "NOT all 401".
