# PA4 forum and moderation cases as an automated run

`cases.mjs` holds the 25 cases TC-F02-01 to TC-F02-18 (PA4 Table 4.1.2) and TC-F04-15 to TC-F04-21 (Table 4.1.4) with their expected results; `source` names the PA2, PA3 or PA4 text. `harness.mjs` creates the posts, reports and accounts of PA4 Table 2.5 and resets the database before every case.

```bash
cd server && npm ci
cd ../demo-ui && npm ci && npm run build
cd ../docs/PA5/evidence/f02-forum/run
node run.mjs                  # all cases, about two minutes
node run.mjs TC-F04-18        # one case
```

The script needs Google Chrome. It uses embedded PGlite databases, or a local disposable PostgreSQL server when `PG_URL` is set (it drops and creates databases named `impacthub_test_…` there), starts its own servers, and writes the results and screenshots to `OUT_DIR`. A case passes only if every check passes.

| Log | Build | Result |
|---|---|---|
| [pa4-cases-main-5c8aefb.log](pa4-cases-main-5c8aefb.log) | `main` 5c8aefb, first run | 21 Pass, 4 Fail |
| [pa4-cases-4f515b5.log](pa4-cases-4f515b5.log) | 4f515b5, with the fixes | 25 Pass, 0 Fail |
| [pa4-cases-4f515b5-postgresql.log](pa4-cases-4f515b5-postgresql.log) | 4f515b5, on native PostgreSQL 17.12 | 25 Pass, 0 Fail |
| [pa4-cases-main-1bbe539.log](pa4-cases-main-1bbe539.log) | `main` 1bbe539, after the merge | 25 Pass, 0 Fail |

The runs were started by Phước on 2026-12-22. They are scripted runs, not manual runs and not runs by Bảo. On the first build TC-F04-18 was run a second time after its checks were extended to the full text of PA3 Figure 4.5.2; it failed both times, and the log shows the second run.

How failures are produced: a database trigger or a renamed table (TC-F02-13 to TC-F02-16, TC-F04-20), a failing image storage (TC-F02-05) and a browser that refuses the clipboard (TC-F02-17, where no server call exists that could fail).
