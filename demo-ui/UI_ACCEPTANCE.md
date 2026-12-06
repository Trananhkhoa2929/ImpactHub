# Full browser acceptance — ImpactHub

Checklist: 113 numbered cases T01.01–T08.14, covering registration, RBAC, post and campaign approval, moderation, simulated donation, persistence and responsive UI.

## Reproduce

Use PowerShell in demo-ui after installing dependencies in both server and demo-ui. Chrome must be installed; override CHROME_PATH if necessary.

```powershell
cd D:\Impact_Hub\demo-ui
$env:IMPACTHUB_API_URL = 'http://127.0.0.1:4017'
$env:IMPACTHUB_DIST_DIR = '.next-qa'
npm.cmd run build
if ($LASTEXITCODE -eq 0) { npm.cmd run test:ui:full }
Remove-Item Env:IMPACTHUB_API_URL
Remove-Item Env:IMPACTHUB_DIST_DIR
```

The runner starts a dedicated frontend at port 3017 and API at port 4017. It refuses occupied test ports. Each run creates a new persistent PGlite database inside .qa-artifacts. The existing local demo is not used or reset. Set QA_HEADED=1 to display browser windows. The script stops its own test services on completion.

## Result, 2026-12-06

| Group | PASS | Total |
|---|---:|---:|
| T01 Registration | 14 | 14 |
| T02 Role and authorization | 9 | 9 |
| T03 Post approval | 19 | 19 |
| T04 Campaign approval | 24 | 24 |
| T05 Community and moderation | 14 | 14 |
| T06 Donation and wallet | 12 | 12 |
| T07 Profile and persistence | 7 | 7 |
| T08 Responsive and error handling | 14 | 14 |
| Total | 113 | 113 |

Final report: .qa-artifacts/2026-12-06T13-57-50-656Z/results.json and results.md. 317 browser API responses, zero uncaught page errors, zero unexpected HTTP 5xx. Intentional negative tests and the API outage produce expected HTTP errors. Screenshot evidence includes the homepage, drawer, sheet and populated tables at both 360 and 390px.

First completed run: 109/113. Its retained report is .qa-artifacts/2026-12-06T13-55-37-622Z/results.json. Four harness defects were corrected: mixed title/author cell locator (T05.11), multiple matching donation rows (T07.05), shadowed navigation variable (T08.08), empty-history fixture (T08.09). The entire suite was rerun. An earlier setup-only run was blocked by a CORS initialization issue; no cases passed on that run.

The tests use real UI actions and database readback, with isolated SQL fixtures for setup. Auth rate limiting is disabled in this test instance to allow repeated negative cases. Browser checks do not constitute pixel-perfect design review, complete accessibility certification, load testing, or production PostgreSQL certification. Only the specified test scenarios are accepted. No real payments occur.
