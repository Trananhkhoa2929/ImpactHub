# NFR-01 / NFR-04 load test — commit aa2dd34 (environment E1)

- Tester: Run by script (Claude Code) for Lê Nho Duy Phước
- Date/time: 23 December 2026, 00:11–00:17 (+07:00)
- Commit: `aa2dd34` (detached). The final code `390efb0` was measured again: see `../nfr-390efb0/`.
- **Limit:** measured in E1 (one laptop, localhost), not on the deployed build as PA4 plans. These results do not show the performance of the Render/Vercel deployment.

## Results (all samples; targets unchanged from PA4)

| Test | Users | Samples | Errors | Server errors | OK within 3 s | avg | p50 | p95 | p99 | max | req/s |
|---|---|---|---|---|---|---|---|---|---|---|---|
| TC-NFR-01 (target ≥ 95 % within 3 s) | 20 | 6,481 | 0 | 0 | 100 % | 448 ms | 374 | 969 | 1,267 | 2,245 | 43.1 |
| TC-NFR-04 (target ≥ 99 % without server error) | 50 | 9,877 | 0 | 0 | 99.67 % (served without server error: 100 %) | 722 ms | 609 | 1,632 | 2,112 | 3,466 | 65.8 |

Both targets were met **in E1**. Every sample label met them separately (lowest share within 3 s: 99.44 %, detail-page bootstrap at 50 users, steady part). Per-label and steady-state (after ramp-up) figures: `tc-nfr-01.summary.txt`, `tc-nfr-04.summary.txt`.

Machine load was high during both runs (other processes on the same Mac; load average about 16–20, see `*.env`).

## Method

- Apache JMeter 5.6.3 (official archive from archive.apache.org, SHA-512 verified) on Java 26 (Temurin 26.0.2.1).
- Requests go to the web origin `http://127.0.0.1:36050`; Next.js proxies `/api/*` to the API on 36060.
- Loop of each user, **no think time**:
  1. list: `GET /api/web/bootstrap` (what the `/campaigns` page calls);
  2. detail: `GET /api/web/bootstrap`, then `GET /api/campaigns/{id}/donors?pageSize=50` (what `/campaigns/[id]` calls), rotating over 197 campaign ids (Active and Closed).
- A sample passes on HTTP 200 plus an expected JSON key. `Accept-Encoding: gzip, deflate`, keep-alive, guest (not logged in).
- Warm-up: 5 users for 40 s (not counted). Then 20 users for 150 s (ramp-up 10 s) and 50 users for 150 s (ramp-up 15 s), i.e. at least 135 s at steady load.
- Rate limits: as in the code. The only limiter is on `/api/auth/register` and `/login`, which the test does not call; no 429 occurred.

## Data

PostgreSQL 17.12, database `impacthub_load`: `npm run db:migrate`, `npm run db:seed`, then `gen-load.mjs`. Totals: 200 campaigns (178 Active, 19 Closed, 1 Draft, 1 Pending, 1 Rejected), 1,000 posts, 5,000 donations, 107 users. Check `amount_raised` = sum of donations: 0 violations, total 173,031,000 VND on both sides (`data-check.txt`). Donations are inserted directly (wallets not debited); no comments, reactions or post images in the load data. `bootstrap` returns about 737 kB (78 kB gzip).

## Environment

Apple M1, 8 cores, 8 GB RAM, macOS 26.6.2 (25G83). Node.js v25.2.1 **x86_64 under Rosetta 2** (the project's `.nvmrc` says 24). Next.js 16.4.6 `next build` + `next start`, API `node src/server.js` with `NODE_ENV=production` (DB pool max 5, as coded). JMeter, web, API and database all on the same machine.

## Commands

```
pg_ctl -D <scratch>/pgdata -o "-p 55439 -k <scratch>" -w start
(server) DATABASE_URL=postgresql://postgres@127.0.0.1:55439/impacthub_load node scripts/migrate.js; node scripts/seed-dev.js
node gen-load.mjs <repo>; node check-load.mjs <repo>
(demo-ui) IMPACTHUB_API_URL=http://127.0.0.1:36060 npx next build
sh start.sh
sh run.sh warmup 5 40 5; sh run.sh tc-nfr-01 20 150 10; sh run.sh tc-nfr-04 50 150 15
python3 sum.py tc-nfr-01.jtl 10; python3 sum.py tc-nfr-04.jtl 15
```

The scripts contain absolute paths of the scratch folder used for this run. `campaign-ids.csv` was taken from the bootstrap response.

## Deviations from the PA4 plan

E1 instead of E2 (no Render warm-up, no HTTPS, no network latency); Node 25 x64 instead of 24; Java 26; "detail" means the two calls the web page makes (the REST endpoint `GET /api/campaigns/{id}` is not used by the web UI and was not load tested); page HTML and static files were not loaded.

## NFR-06 on this commit

Not reported. The browser run started on this commit was not finished before the code moved to `390efb0`. An early attempt showed "This item is unavailable" on detail pages; the cause was an orphaned test API process left by a crashed earlier run (a test-setup fault, not a product defect), and those results were discarded.
