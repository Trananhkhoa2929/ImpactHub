# NFR-01 / NFR-04 / NFR-06 — commit 390efb0 (environment E1)

- Tester: Run by script (Claude Code) for Lê Nho Duy Phước
- Date/time: 23 December 2026, 00:39–01:12 (+07:00)
- Commit: `390efb0` (branch `chore/final-polish`, detached). Earlier load run on `aa2dd34`: `../nfr-aa2dd34/`.
- **Limit:** measured in E1 (one laptop, localhost), not on the deployed build as PA4 plans. Nothing was sent to the live site.

## TC-NFR-01 and TC-NFR-04 (load), both runs

| Run | Test | Users | Samples | Errors | Server errors | OK within 3 s | avg ms | p50 | p95 | p99 | max | req/s |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 (`aa2dd34`, 00:11) | NFR-01 | 20 | 6,481 | 0 | 0 | 100 % | 448 | 374 | 969 | 1,267 | 2,245 | 43.1 |
| 2 (`390efb0`, 00:40) | NFR-01 | 20 | 16,032 | 0 | 0 | 100 % | 181 | 174 | 294 | 380 | 657 | 106.9 |
| 1 (`aa2dd34`, 00:14) | NFR-04 | 50 | 9,877 | 0 | 0 | 99.67 % | 722 | 609 | 1,632 | 2,112 | 3,466 | 65.8 |
| 2 (`390efb0`, 00:43) | NFR-04 | 50 | 21,505 | 0 | 0 | 100 % | 332 | 346 | 413 | 435 | 521 | 143.1 |

Targets (unchanged): NFR-01 ≥ 95 % of requests within 3 s with 20 users: **met in E1** in both runs. NFR-04 ≥ 99 % served without server error with 50 users: **met in E1** in both runs (100 %).

Run 2 was made because run 1 was disturbed (load average 16–20). Run 2 started at load 8.8 and 13.7 (`*.env`), still not an idle machine. The two runs differ in both commit and machine load, so the speed difference cannot be attributed to the code change.

Method, data set, environment, commands and deviations are the same as in `../nfr-aa2dd34/README.md`; for run 2, `next build` was repeated at `390efb0` and migration `0010_comment_threads.sql` was applied to `impacthub_load` (data check: 0 invariant violations, `data-check.txt`). Per-label figures: `*.summary.txt`; raw samples: `*.jtl.gz`; plan: `nfr-load.jmx`.

## TC-NFR-06 (layout at 360 px and 1440 px)

Browsers truly tested, one version each:

| Name | Version | What it is |
|---|---|---|
| Firefox | 162.0.1 | Playwright's build of Firefox (v1589), headless; not the retail application |
| WebKit | 27.2 | Playwright's WebKit (v2413), headless; **this is not Safari** |
| Microsoft Edge | 159.0.4402.72 | Official macOS package (SHA-256 matched Microsoft's release feed, code signature verified), unpacked into a scratch folder, not installed; headless |

Checks per page and width: a visible `h1`/`h2` and no "This item is unavailable"; no horizontal overflow and no horizontal scroll; no text element outside the viewport (except inside a horizontal scroll container); no uncaught page error; console errors recorded.

Result: in all three browsers the 24 pages passed the layout and rendering checks at both widths (48 results per browser), and so did the two extra payment pages. 

| Page | Role | Firefox 360 | Firefox 1440 | WebKit 360 | WebKit 1440 | Edge 360 | Edge 1440 | Edge rerun 360/1440 |
|---|---|---|---|---|---|---|---|---|
| `/` | guest | Pass | Pass | Pass | Pass | Pass | Pass | Pass / Pass |
| `/about` | guest | Pass | Pass | Pass | Pass | Pass | Pass | Pass / Pass |
| `/login` | guest | Pass | Pass | Pass | Pass | Pass | Pass | Pass / Pass |
| `/register` | guest | Pass | Pass | Pass | Pass | Pass | Pass | Pass / Pass |
| `/campaigns` | guest | Pass | Pass | Pass | Pass | Pass | Pass | Pass / Pass |
| `/campaigns/{id}` | guest | Pass | Pass | Pass | Pass | Pass | Pass | Pass / Pass |
| `/community` | guest | Pass | Pass | Pass | Pass | Pass | Pass | Pass / Pass |
| `/community/{id}` | guest | Pass | Pass | Pass | Pass | Pass | Pass | Pass / Pass |
| `/donations` | donor1 | Pass | Pass | Pass | Pass | Pass | Pass | Pass / Pass |
| `/profile` | donor1 | Pass | Pass | Pass | Pass | Pass | Pass | Pass / Pass |
| `/profile/edit` | donor1 | Pass | Pass | Pass | Pass | Pass | Pass | Pass / Pass |
| `/community/create` | donor1 | Pass | Pass | Pass | Pass | Pass | Pass | Pass / Pass |
| `/my-posts` | donor1 | Pass | Pass | Pass | Pass | Pass | Pass | Pass / Pass |
| `/community/search?q=Post` | donor1 | Pass | Pass | Pass | Pass | Pass (console: HTTP 500) | Pass (console: HTTP 500) | Pass / Pass |
| `/campaigns/{id}/donate` | donor1 | Pass | Pass | Pass | Pass | Pass | Pass | Pass / Pass |
| `/campaigns/{id}/progress` | donor1 | Pass | Pass | Pass | Pass | Pass | Pass | Pass / Pass |
| `/payments/vnpay/simulate?ref={id}` (extra) | donor1 | Pass | Pass | Pass | Pass | Pass | Pass | Pass / Pass |
| `/payments/vnpay/return?vnp_TxnRef={id}` (extra) | donor1 | Pass | Pass | Pass | Pass | Pass | Pass | Pass / Pass |
| `/my-campaigns` | organizer | Pass | Pass | Pass | Pass | Pass | Pass | Pass / Pass |
| `/campaigns/create` | organizer | Pass | Pass | Pass | Pass | Pass | Pass | Pass / Pass |
| `/admin/campaigns` | admin | Pass | Pass | Pass | Pass | Pass | Pass | Pass / Pass |
| `/admin/campaigns/{id}` | admin | Pass | Pass | Pass | Pass | Pass | Pass | Pass / Pass |
| `/admin/users` | admin | Pass | Pass | Pass | Pass | Pass | Pass | Pass / Pass |
| `/admin/users/{id}` | admin | Pass | Pass | Pass | Pass | Pass | Pass | Pass / Pass |
| `/admin/reports` | admin | Pass | Pass | Pass | Pass | Pass | Pass | Pass / Pass |
| `/admin/reports/{id}` | admin | Pass | Pass | Pass | Pass | Pass | Pass | Pass / Pass |

"Extra" rows are changed pages outside the 24 (payment sandbox). Raw data: `result-*.json`, logs `nfr06-*.log`, two sample screenshots per browser in `screenshots/`.

### Observation: one unexplained HTTP 500 (Edge)

In the first Edge run, `/community/search?q=Post` (donor) logged "Failed to load resource: ... 500 (Internal Server Error)" at both widths. The page still rendered with its heading and passed the layout checks. The failing URL was not logged. It did not occur in a second full Edge run (`result-msedge-rerun.json`) or in shorter probes of the same page, with failing responses and test-proxy errors logged, nor in Firefox or WebKit. Cause unknown; neither a product defect nor a harness fault is established.

### Method and limits

`compat2.mjs` with `harness.mjs` (copy of `docs/PA5/evidence/f02-forum/run/harness.mjs`, changed only to choose the browser and to allow longer timeouts). E1: the production web build, the API on embedded PGlite, forum fixtures plus two comments (one reply, one long link) and two sandbox payment sessions inserted directly. Command (per browser):

```
REPO_DIR=<repo> OUT_DIR=<scratch> UI_PORT=36150 BASE_PORT=36160 BROWSER=firefox|webkit|msedge [EDGE_PATH=<wrapper>] node compat2.mjs
```

Deviations from PA4: one version per browser instead of the two latest; Safari not tested; Chrome not run by this script; macOS only; 360 px is a narrow viewport, not device emulation or a real phone; headless; E1 instead of the deployed build. TC-NFR-06 as written is therefore only partly covered.
