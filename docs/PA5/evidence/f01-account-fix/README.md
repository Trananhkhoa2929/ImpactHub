# F01 PA4 fix retest

Application source copied and hash-checked from the tested local repair checkout. Baseline unchanged main 1bbb7d5: 25 Pass, 10 Fail (PR #121). On the repair source: 35 Pass, 0 Fail, 0 Blocked using headed Microsoft Edge and disposable PGlite. No baseline status changed. E1 branch retest only; native PostgreSQL, deployed E2 and post-merge main remain pending.

| Case | Baseline | Branch retest | Actual |
|---|---|---|---|
| TC-F01-01 | Fail | Pass | PA4 data without extra terms: HTTP 201; URL=/login; session=false \| PA4 registration matched expected Login redirect/terms requirement. |
| TC-F01-02 | Fail | Pass | empty-name: client/no-request; field error; accounts/wallets delta=0/0 \| empty-email: client/no-request; field error; accounts/wallets delta=0/0 \| empty-password: client/no-request; field error; accounts/wallets delta=0/0 \| empty-confirm: client/no-request; field error; accounts/wallets delta=0/0 \| All input partitions matched. |
| TC-F01-03 | Pass | Pass | no-at: native-validation; field error; accounts/wallets delta=0/0 \| no-domain: native-validation; field error; accounts/wallets delta=0/0 \| no-local: native-validation; field error; accounts/wallets delta=0/0 \| space: native-validation; field error; accounts/wallets delta=0/0 \| All input partitions matched. |
| TC-F01-04 | Fail | Pass | 7: client/no-request; field error; accounts/wallets delta=0/0 \| 8: 201; accounts/wallets delta=1/1 \| 9: 201; accounts/wallets delta=1/1 \| All input partitions matched. |
| TC-F01-05 | Fail | Pass | 0-digit: client/no-request; field error; accounts/wallets delta=0/0 \| 1-digit: 201; accounts/wallets delta=1/1 \| All input partitions matched. |
| TC-F01-06 | Pass | Pass | existing: 409; no duplicate=true \| uppercase: 409; no duplicate=true \| Duplicate email rule matched |
| TC-F01-07 | Pass | Pass | HTTP 500; form retained=true; new account/wallet=0/0 |
| TC-F01-08 | Pass | Pass | JWT verified=true; TTL=7200; My donations opens |
| TC-F01-09 | Fail | Pass | blank-email: client/no-request; Enter your email address.; session=false \| blank-password: client/no-request; Enter your password.; session=false \| both-blank: client/no-request; Enter your email address. Enter your password.; session=false \| Missing information requested. |
| TC-F01-10 | Pass | Pass | bad-password: 401; The email or password is incorrect.; session=false \| unknown-email: 401; The email or password is incorrect.; session=false \| Invalid credentials refused=true |
| TC-F01-11 | Fail | Pass | Login 200; destination=/profile |
| TC-F01-12 | Pass | Pass | Administrator access required; API 403 |
| TC-F01-13 | Pass | Pass | Save 200; updated heading and bio visible; persisted |
| TC-F01-14 | Pass | Pass | View/edit both gated; account=null; PATCH 401 |
| TC-F01-15 | Pass | Pass | Donor1 update 200; donor2 unchanged and profile visible |
| TC-F01-16 | Pass | Pass | Cancel returned to original profile; persisted data unchanged |
| TC-F01-17 | Pass | Pass | blank-name: client/no-request; Enter a valid name and email.; unchanged=true \| malformed-email: native-validation; Please include an '@' in the email address. 'bad' is missing an '@'.; unchanged=true \| long-name: 400; Name is invalid (max 100 characters).; unchanged=true \| duplicate-email: 409; An account already uses this email.; unchanged=true \| All invalid profile edits refused with feedback. |
| TC-F01-18 | Pass | Pass | Save 500; original profile unchanged=true |
| TC-F01-19 | Pass | Pass | Same original JWT: 403 -> 200 -> 403; UI gate -> My campaigns -> gate; final Donor only |
| TC-F01-20 | Pass | Pass | Guest gate; GET/PATCH 401/401; roles unchanged |
| TC-F01-21 | Pass | Pass | Admin denial; GET/PATCH 403/403; unchanged |
| TC-F01-22 | Pass | Pass | Missing account API 404; UI=This item is unavailable Back to campaigns; error=Account not found. |
| TC-F01-23 | Pass | Pass | Cancel returns to user list; role set unchanged |
| TC-F01-24 | Pass | Pass | Save 500; original role set restored=true |
| TC-F01-25 | Fail | Pass | Bearer TTL=7200s; web TTL=7200s \| PA4 delta 1s bearer=200; web=200 \| PA4 delta 0s bearer=401; web=401 \| Expired web browser: login gate=true; user list visible=false \| PA4 delta -1s bearer=401; web=401 \| Expired web browser: login gate=true; user list visible=false \| Both tokens match 2h. |
| TC-F01-26 | Pass | Pass | Register result=201; message=Account created. Log in to continue.; accounts delta=1; wallets delta=1; URL=/login \| bcrypt rounds=12; match=true; plaintext stored=false |
| TC-F01-27 | Fail | Pass | empty: client/no-request; field error; accounts/wallets delta=0/0 \| mismatch: client/no-request; field error; accounts/wallets delta=0/0 \| All input partitions matched. |
| TC-F01-28 | Fail | Pass | 0: client/no-request; field error; accounts/wallets delta=0/0 \| 1: 201; accounts/wallets delta=1/1 \| 99: 201; accounts/wallets delta=1/1 \| 100: 201; accounts/wallets delta=1/1 \| 101: client/no-request; field error; accounts/wallets delta=0/0 \| spaces: client/no-request; field error; accounts/wallets delta=0/0 \| All input partitions matched. |
| TC-F01-29 | Fail | Pass | 0 chars: 200; persisted=0; expected met=true \| 1 chars: 200; persisted=1; expected met=true \| 499 chars: 200; persisted=499; expected met=true \| 500 chars: 200; persisted=500; expected met=true \| 501 chars: 400; persisted=500; expected met=true \| Bio boundary matches |
| TC-F01-30 | Pass | Pass | Save disabled=true; API 400; roles unchanged |
| TC-F01-31 | Pass | Pass | Role change 403; last Admin retained |
| TC-F01-32 | Pass | Pass | missing: UI login gate; API 401 \| malformed: UI login gate; API 401 \| tampered: UI login gate; API 401 \| Invalid/missing JWT denied=true |
| TC-F01-33 | Pass | Pass | Logged out; old bearer/cookie 401/401 |
| TC-F01-34 | Pass | Pass | Unsupported role not offered; API 400; roles unchanged |
| TC-F01-35 | Pass | Pass | Role save 200; target DONOR; remaining admin GET 200 |

Full local traces/screenshots retained separately; screenshots for the 10 baseline failures attached here. Same browser runner as PR #121 (retest version).
Issues #115–#120 remain open until main retest. The former 10 baseline failures are not overwritten.

## Regression receipts

- Shared server unit 46/46 including the separate #121 unit suite in the local combined checkout; isolated PGlite integration 112/112. Feature integration tests exercise real account routes, DB rollback and default auth throttling; no native PostgreSQL claim.
- Frontend lint exit 0 (5 warnings from local untracked harness); build passed. Full browser regression 20/20 before adding two focused validation tests. Final targeted account suite: 9/9, including optional terms and field feedback.
- Initial targeted suite 8 Pass / 1 Fail due to selector ambiguity (a Next.js route announcer was also role=alert). Actual field error visible; the test selector was narrowed to main; 9/9 retest. Both original log and screenshot retained; product was not changed for that retry.
- Baseline #121 and repair are separate; testing-only rate-limit override requires NODE_ENV=test, production remains protected. Legacy API terms requirement retained for clients not selecting startSession:false; PA4 web registration does not require terms and does not start a session.

## Rerun during the review of #124 (22/12/2026)

Commit `cdd75d2` (this branch merged with `main` c7b28e0). Run by Phước with the same 35-case script (`manual-f01-e2e-retest.mjs`) in headless Chrome on macOS against a production build with PGlite. The script was adapted only for the browser, the build mode and the Terms checkbox. Result: 35 Pass, 0 Fail, 0 Blocked.

Two changes were made in the review, both from PA3 Table 6.2.1: the field errors use the PA3 messages, and the Terms checkbox is hidden in the web form (control 5). Statements above about "optional terms" describe the version before this change.

Server unit 66/66, integration 112/112, Playwright 34/34, lint and build passed. Not tested: native PostgreSQL and E2.
