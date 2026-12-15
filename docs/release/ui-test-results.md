# ImpactHub full UI acceptance

{"PASS":113,"FAIL":0,"BLOCKED":0,"NOT RUN":0}

| Case | Result | Evidence |
|---|---|---|
| T01.01 Register valid account | PASS | 1627 ms |
| T01.02 Duplicate email | PASS | 1263 ms |
| T01.03 Case insensitive email | PASS | 1079 ms |
| T01.04 Invalid email | PASS | 413 ms |
| T01.05 Blank name | PASS | 379 ms |
| T01.06 Short password | PASS | 397 ms |
| T01.07 Password no digit | PASS | 400 ms |
| T01.08 Mismatched password | PASS | 363 ms |
| T01.09 Terms unchecked | PASS | 350 ms |
| T01.10 Login valid | PASS | 1061 ms |
| T01.11 Wrong password | PASS | 928 ms |
| T01.12 Unknown email | PASS | 919 ms |
| T01.13 Session reload | PASS | 502 ms |
| T01.14 Logout and revoked session | PASS | 1511 ms |
| T02.01 New account default Donor | PASS | 1234 ms |
| T02.02 Guest admin guard | PASS | 458 ms |
| T02.03 Donor admin guard | PASS | 280 ms |
| T02.04 Donor campaign guard | PASS | 233 ms |
| T02.05 Admin users list | PASS | 341 ms |
| T02.06 Assign Organizer | PASS | 754 ms |
| T02.07 Organizer permissions updated | PASS | 248 ms |
| T02.08 Revoke Organizer | PASS | 962 ms |
| T02.09 Admin self-role denied | PASS | 654 ms |
| T03.01 Submit post | PASS | 704 ms |
| T03.02 Empty post rejected | PASS | 337 ms |
| T03.03 Valid image persists | PASS | 876 ms |
| T03.04 Reject invalid upload | PASS | 725 ms |
| T03.05 Owner sees pending | PASS | 229 ms |
| T03.06 Guest feed excludes pending | PASS | 309 ms |
| T03.07 Direct private post guard | PASS | 223 ms |
| T03.08 Admin post queue | PASS | 232 ms |
| T03.09 Admin review detail including photo | PASS | 924 ms |
| T03.10 Reject requires reason | PASS | 345 ms |
| T03.11 Reject post | PASS | 468 ms |
| T03.12 Author sees reason | PASS | 265 ms |
| T03.13 Edit rejected post | PASS | 805 ms |
| T03.14 Approve post | PASS | 423 ms |
| T03.15 Public approved post | PASS | 492 ms |
| T03.16 Duplicate review blocked | PASS | 221 ms |
| T03.17 Edit published post returns pending | PASS | 1246 ms |
| T03.18 Admin cannot review own post | PASS | 790 ms |
| T03.19 Owner deletes post | PASS | 1028 ms |
| T04.01 Organizer create form | PASS | 342 ms |
| T04.02 Save draft | PASS | 1546 ms |
| T04.03 Draft private | PASS | 543 ms |
| T04.04 Blank campaign title | PASS | 1309 ms |
| T04.05 Missing summary and story | PASS | 1694 ms |
| T04.06 Invalid goals | PASS | 2609 ms |
| T04.07 Past date | PASS | 818 ms |
| T04.08 Missing campaign cover | PASS | 1260 ms |
| T04.09 Cover preview | PASS | 453 ms |
| T04.10 Draft fields restored | PASS | 442 ms |
| T04.11 Submit draft for review | PASS | 1157 ms |
| T04.12 Pending campaign private | PASS | 457 ms |
| T04.13 Admin review campaign details | PASS | 821 ms |
| T04.14 Reject campaign without reason | PASS | 396 ms |
| T04.15 Reject campaign with reason | PASS | 655 ms |
| T04.16 Owner sees rejection reason | PASS | 236 ms |
| T04.17 Correct and resubmit | PASS | 627 ms |
| T04.18 Approve campaign | PASS | 437 ms |
| T04.19 Campaign becomes public | PASS | 528 ms |
| T04.20 Public detail accurate | PASS | 310 ms |
| T04.21 Duplicate campaign review disabled | PASS | 234 ms |
| T04.22 Cannot edit approved campaign | PASS | 326 ms |
| T04.23 Close campaign | PASS | 823 ms |
| T04.24 Closed campaign private and cannot donate | PASS | 742 ms |
| T05.01 Community only approved | PASS | 237 ms |
| T05.02 Post search title, author and body | PASS | 447 ms |
| T05.03 Community empty search reset | PASS | 408 ms |
| T05.04 Reaction adds support | PASS | 400 ms |
| T05.05 Remove reaction | PASS | 129 ms |
| T05.06 Comment | PASS | 1266 ms |
| T05.07 Comment reload | PASS | 232 ms |
| T05.08 Share clipboard link works | PASS | 866 ms |
| T05.09 Report post | PASS | 856 ms |
| T05.10 Duplicate report blocked | PASS | 770 ms |
| T05.11 Admin report queue | PASS | 286 ms |
| T05.12 Dismiss report keeps published | PASS | 970 ms |
| T05.13 Hide reported story | PASS | 1817 ms |
| T05.14 Remove other reported story | PASS | 1698 ms |
| T06.01 Guest donation requires login | PASS | 632 ms |
| T06.02 Select preset amount | PASS | 474 ms |
| T06.03 Below minimum | PASS | 418 ms |
| T06.04 Insufficient wallet | PASS | 709 ms |
| T06.05 Valid donation checkout | PASS | 1821 ms |
| T06.06 Wallet deducted correctly | PASS | 12 ms |
| T06.07 Progress increments | PASS | 291 ms |
| T06.08 Donation history entry | PASS | 257 ms |
| T06.09 Anonymous donation | PASS | 2065 ms |
| T06.10 Reload does not duplicate | PASS | 363 ms |
| T06.11 Rapid confirm double click | PASS | 1916 ms |
| T06.12 Closed campaign donation denied | PASS | 197 ms |
| T07.01 Profile matches session | PASS | 218 ms |
| T07.02 Edit name and bio | PASS | 462 ms |
| T07.03 Duplicate profile email rejected | PASS | 306 ms |
| T07.04 Profile reload | PASS | 424 ms |
| T07.05 Logout and login retain data | PASS | 2688 ms |
| T07.06 Other donor isolated history | PASS | 241 ms |
| T07.07 Full restart persists database and session | PASS | 3396 ms |
| T08.01 Home visual integrity | PASS | 1426 ms |
| T08.02 Hero carousel | PASS | 896 ms |
| T08.03 Campaign category and sorting | PASS | 1422 ms |
| T08.04 Campaign empty search | PASS | 409 ms |
| T08.05 FAQ opens and closes | PASS | 381 ms |
| T08.06 Desktop review drawer | PASS | 1294 ms |
| T08.07 Mobile bottom sheet | PASS | 1308 ms |
| T08.08 Mobile nav 360 and 390 | PASS | 843 ms |
| T08.09 Mobile tables | PASS | 3276 ms |
| T08.10 Workspace no footer | PASS | 548 ms |
| T08.11 Real API outage shows error | PASS | 280 ms |
| T08.12 API recovery without reload | PASS | 1097 ms |
| T08.13 Browser errors review | PASS | 1 ms |
| T08.14 Reduced motion respected | PASS | 1080 ms |