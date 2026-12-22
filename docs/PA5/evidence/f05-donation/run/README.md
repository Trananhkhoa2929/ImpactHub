# PA4 F05 cases as an automated run

`cases.mjs` holds the 32 cases of PA4 Table 4.1.5 with their expected results; `source` names the PA4 or PA3 table. `harness.mjs` creates the fixtures of PA4 Table 2.5 and resets the database before every case.

```bash
cd server && npm ci
cd ../demo-ui && npm ci && npm run build
cd ../docs/PA5/evidence/f05-donation/run
node run.mjs                  # all cases, about one minute
node run.mjs TC-F05-05        # one case
```

The script needs Google Chrome. It uses embedded PGlite databases, starts its own servers, and writes the results and screenshots to `OUT_DIR`. A case passes only if every check passes.

| Log | Build | Result |
|---|---|---|
| [pa4-cases-before-fixes.log](pa4-cases-before-fixes.log) | 4287a1a merged locally with `main` 6366332 | 23 Pass, 9 Fail |
| [pa4-cases-de437f1.log](pa4-cases-de437f1.log) | de437f1 | 32 Pass, 0 Fail |

Both runs were started by Phước during the review of #104. They are not manual runs and not runs by Thúy.

Limits: PGlite runs transactions one after another, so TC-F05-21 does not prove row locking on a PostgreSQL server. TC-F05-30 changes the goal in the API answer, because the database does not allow a goal of 0.
