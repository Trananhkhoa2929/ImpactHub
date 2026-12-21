# Run the F03 / F04-campaign checks again

| File | Purpose |
|---|---|
| `run.mjs` | Runs the 49 PA4 cases of UC-04 and UC-10 to UC-13 in Chrome |
| `cases.mjs` | Steps and expected results of each case; `source` names the PA4 or PA3 table that the expected result comes from |
| `screens.mjs` | Actions and observations on the campaign screens |
| `harness.mjs` | Test files, seeded database, API processes, proxy and browser |
| `planted-errors.mjs` | Puts 16 errors, one at a time, into a copy of the services and checks that the unit tests fail |

## Environment

This is **E1 (local)** of PA4 Table 2.3, with one difference: the database is the embedded PGlite, not a PostgreSQL server. Images go to a local folder instead of Cloudinary. It is **not E2**, the deployed environment, in which PA4 plans the system tests. A result of this script is therefore not a manual result, not an E2 result and not enough for the PA4 exit criteria.

## Run

Needs Node.js and Google Chrome. The recorded runs used Node.js 25.2.1 and Chrome 159 on macOS.

```
cd server && npm ci
cd ../demo-ui && npm ci && npm run build
cd ../docs/PA5/evidence/f03-f04-campaign/run
node run.mjs                         # all 49 cases, about 3 minutes
node run.mjs TC-F03-32 TC-F04-13     # selected cases
node planted-errors.mjs              # about 10 seconds
```

The exit code is 0 only when every case passes. Stop other programs on the ports below, or choose other ports.

| Variable | Default | Meaning |
|---|---|---|
| `OUT_DIR` | `impacthub-f03-f04` in the temporary folder | Results |
| `REPO_DIR` | this repository | Checkout to test; it needs its own `npm ci` and build |
| `UI_PORT` | 3101 | `next start` of the build |
| `BASE_PORT` | 4110 | Proxy of the first worker; its API uses the next port, and each further worker adds 10 |
| `WORKERS` | 4 | Cases run at the same time |
| `CHROME_PATH` | installed Chrome | Another Chrome or Chromium program |

No `.env` file or secret is needed. The script sets `IMPACTHUB_DATA_DIR`, `PORT`, `CLIENT_ORIGIN`, `PUBLIC_API_URL` and a test-only `JWT_SECRET` itself, and leaves `DATABASE_URL` empty.

## Seed, proxy and simulated failures

- **Seed.** `server/scripts/seed-dev.js` fills a database once; every case starts from a fresh copy of it with its own API process. The script adds three campaigns that the seed does not have: one Closed, one complete Draft and a second Approved. It also restores the name “Clean water for Ha Giang schools” of PA4 Table 2.5, which the demo seed changed in #90.
- **Proxy.** The browser uses one address. `/api` and `/uploads` go to the API of the case, everything else goes to `next start`. The proxy opens a new connection for each request.
- **Cannot be saved or loaded** (TC-F03-13, TC-F03-34, TC-F04-05, TC-F04-14): the API process is stopped before the request and started again to read what is stored.
- **Cover upload fails** (TC-F03-11): writing a file to the upload folder is made to fail.
- **Other start data** (TC-F03-33, TC-F04-02, TC-F04-03, TC-F04-10): statuses, a summary or end dates are set in the database before the case.

## Results

| File in `OUT_DIR` | Content |
|---|---|
| `assertions.log` | Every check of every case, with the expected and the actual result when it fails |
| `results.json` | The same data for a program |
| `screenshots/` | Screens at the main steps; not stored in the repository |

`Fail` means that at least one check differs from the expected result. `Blocked` means that the case could not be completed.
