# F01 PA4 baseline results

Tested application: unchanged main 1bbb7d54efb9d04cfcaaeac5108134f7a6950742. E1, headed Microsoft Edge, Playwright, isolated PGlite. Initial 24 Pass / 10 Fail / 1 Blocked; TC-F01-33 retest Pass. Final 25 Pass / 10 Fail. TC-F01-17 earlier observation was not a product failure. All original records retained. This is browser-script verification, not E2 deployment or human-only manual signoff.

| PA4 ID | Result | Actual | Screenshot |
|---|---|---|---|
| TC-F01-01 | Fail | PA4 data without extra terms: HTTP 400; URL=/register; session=false \| With extra terms: HTTP 201; URL=/campaigns; roles=DONOR,ORGANIZER; wallet=2500000 \| PA4 registration did not match expected Login redirect/terms requirement. | [Image](screenshots/TC-F01-01.png) |
| TC-F01-02 | Fail | empty-name: 400; general notice only; accounts/wallets delta=0/0 \| empty-email: 400; general notice only; accounts/wallets delta=0/0 \| empty-password: 400; general notice only; accounts/wallets delta=0/0 \| empty-confirm: 400; general notice only; accounts/wallets delta=0/0 \| One or more expected field/partition outcomes did not match. | [Image](screenshots/TC-F01-02.png) |
| TC-F01-03 | Pass | no-at: native-validation; field error; accounts/wallets delta=0/0 \| no-domain: native-validation; field error; accounts/wallets delta=0/0 \| no-local: native-validation; field error; accounts/wallets delta=0/0 \| space: native-validation; field error; accounts/wallets delta=0/0 \| All input partitions matched. | [Image](screenshots/TC-F01-03.png) |
| TC-F01-04 | Fail | 7: 400; general notice only; accounts/wallets delta=0/0 \| 8: 201; accounts/wallets delta=1/1 \| 9: 201; accounts/wallets delta=1/1 \| One or more expected field/partition outcomes did not match. | [Image](screenshots/TC-F01-04.png) |
| TC-F01-05 | Fail | 0-digit: 400; general notice only; accounts/wallets delta=0/0 \| 1-digit: 201; accounts/wallets delta=1/1 \| One or more expected field/partition outcomes did not match. | [Image](screenshots/TC-F01-05.png) |
| TC-F01-06 | Pass | existing: 409; no duplicate=true \| uppercase: 409; no duplicate=true \| Duplicate email rule matched | [Image](screenshots/TC-F01-06.png) |
| TC-F01-07 | Pass | HTTP 500; form retained=true; new account/wallet=0/0 | [Image](screenshots/TC-F01-07.png) |
| TC-F01-08 | Pass | JWT verified=true; TTL=7200; My donations opens | [Image](screenshots/TC-F01-08.png) |
| TC-F01-09 | Fail | blank-email: 400; Email is invalid (max 254 characters).; session=false \| blank-password: 401; The email or password is incorrect.; session=false \| both-blank: 400; Email is invalid (max 254 characters).; session=false \| At least one missing field was not requested. | [Image](screenshots/TC-F01-09.png) |
| TC-F01-10 | Pass | bad-password: 401; The email or password is incorrect.; session=false \| unknown-email: 401; The email or password is incorrect.; session=false \| Invalid credentials refused=true | [Image](screenshots/TC-F01-10.png) |
| TC-F01-11 | Fail | Login 200; destination=/campaigns | [Image](screenshots/TC-F01-11.png) |
| TC-F01-12 | Pass | Administrator access required; API 403 | [Image](screenshots/TC-F01-12.png) |
| TC-F01-13 | Pass | Save 200; updated heading and bio visible; persisted | [Image](screenshots/TC-F01-13.png) |
| TC-F01-14 | Pass | View/edit both gated; account=null; PATCH 401 | [Image](screenshots/TC-F01-14.png) |
| TC-F01-15 | Pass | Donor1 update 200; donor2 unchanged and profile visible | [Image](screenshots/TC-F01-15.png) |
| TC-F01-16 | Pass | Cancel returned to original profile; persisted data unchanged | [Image](screenshots/TC-F01-16.png) |
| TC-F01-17 | Pass | blank-name: client/no-request; Enter a valid name and email.; unchanged=true \| malformed-email: native-validation; Please include an '@' in the email address. 'bad' is missing an '@'.; unchanged=true \| long-name: 400; Name is invalid (max 100 characters).; unchanged=true \| duplicate-email: 409; An account already uses this email.; unchanged=true \| All invalid profile edits refused with feedback. | [Image](screenshots/TC-F01-17.png) |
| TC-F01-18 | Pass | Save 500; original profile unchanged=true | [Image](screenshots/TC-F01-18.png) |
| TC-F01-19 | Pass | Same original JWT: 403 -> 200 -> 403; UI gate -> My campaigns -> gate; final Donor only | [Image](screenshots/TC-F01-19.png) |
| TC-F01-20 | Pass | Guest gate; GET/PATCH 401/401; roles unchanged | [Image](screenshots/TC-F01-20.png) |
| TC-F01-21 | Pass | Admin denial; GET/PATCH 403/403; unchanged | [Image](screenshots/TC-F01-21.png) |
| TC-F01-22 | Pass | Missing account API 404; UI=This item is unavailable Back to campaigns; error=Account not found. | [Image](screenshots/TC-F01-22.png) |
| TC-F01-23 | Pass | Cancel returns to user list; role set unchanged | [Image](screenshots/TC-F01-23.png) |
| TC-F01-24 | Pass | Save 500; original role set restored=true | [Image](screenshots/TC-F01-24.png) |
| TC-F01-25 | Fail | Bearer TTL=7200s; web TTL=604800s \| PA4 delta 1s bearer=200; web=200 \| PA4 delta 0s bearer=401; web=200 \| Expired web browser: login gate=false; user list visible=true \| PA4 delta -1s bearer=401; web=200 \| Expired web browser: login gate=false; user list visible=true \| Browser web session exceeds PA4 2h. | [Image](screenshots/TC-F01-25.png) |
| TC-F01-26 | Pass | Register result=201; message=Welcome to ImpactHub!; accounts delta=1; wallets delta=1; URL=/campaigns \| bcrypt rounds=12; match=true; plaintext stored=false | [Image](screenshots/TC-F01-26.png) |
| TC-F01-27 | Fail | empty: 400; general notice only; accounts/wallets delta=0/0 \| mismatch: 400; general notice only; accounts/wallets delta=0/0 \| One or more expected field/partition outcomes did not match. | [Image](screenshots/TC-F01-27.png) |
| TC-F01-28 | Fail | 0: 400; general notice only; accounts/wallets delta=0/0 \| 1: 201; accounts/wallets delta=1/1 \| 99: 201; accounts/wallets delta=1/1 \| 100: 201; accounts/wallets delta=1/1 \| 101: 400; general notice only; accounts/wallets delta=0/0 \| spaces: 400; general notice only; accounts/wallets delta=0/0 \| One or more expected field/partition outcomes did not match. | [Image](screenshots/TC-F01-28.png) |
| TC-F01-29 | Fail | 0 chars: 200; persisted=0; expected met=true \| 1 chars: 200; persisted=1; expected met=true \| 499 chars: 200; persisted=499; expected met=true \| 500 chars: 200; persisted=500; expected met=true \| 501 chars: 200; persisted=501; expected met=false \| 501-character bio was not refused. | [Image](screenshots/TC-F01-29.png) |
| TC-F01-30 | Pass | Save disabled=true; API 400; roles unchanged | [Image](screenshots/TC-F01-30.png) |
| TC-F01-31 | Pass | Role change 403; last Admin retained | [Image](screenshots/TC-F01-31.png) |
| TC-F01-32 | Pass | missing: UI login gate; API 401 \| malformed: UI login gate; API 401 \| tampered: UI login gate; API 401 \| Invalid/missing JWT denied=true | [Image](screenshots/TC-F01-32.png) |
| TC-F01-33 | Pass | Logged out; old bearer/cookie 401/401 | [Image](screenshots/TC-F01-33.png) |
| TC-F01-34 | Pass | Unsupported role not offered; API 400; roles unchanged | [Image](screenshots/TC-F01-34.png) |
| TC-F01-35 | Pass | Role save 200; target DONOR; remaining admin GET 200 | [Image](screenshots/TC-F01-35.png) |

The raw JSON records reference trace and screenshot paths in the full local evidence folder. Full 37 trace archives and 119 screenshots remain local; this repository includes final screenshots, runner and raw verdicts without the bulky archive.

Run from a clean checkout: copy `manual-f01-e2e-retest.mjs` into `demo-ui/e2e/`, install both packages with `npm ci`, then `cd demo-ui` and `node e2e/manual-f01-e2e-retest.mjs <output-directory>`. Uses local disposable test DB, no actual accounts. The original first run is `manual-f01-e2e.mjs`. Ports 34201 and 34202 must be available.
