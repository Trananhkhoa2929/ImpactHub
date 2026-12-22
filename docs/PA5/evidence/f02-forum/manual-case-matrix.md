# PA4 manual test execution checklist — Bảo (24127328)

Date prepared: 2026-12-21. Use the PA4 IDs and expected results unchanged; a difference in the application is a Fail with a defect ID. These are execution-ready cases, not results. Every row status is NOT RUN until a tester executes the browser scenario and records actual behavior, name, date, evidence/defect ID in the shared Test report. Existing automation is supporting evidence only.

| PA4 case ID | UC | Test steps | Expected result | Manual status |
|---|---|---|---|---|
| TC-F02-01 | UC-05 | Open community as guest; select a published post | Public list and detail load; nonpublic posts absent | Not run |
| TC-F02-02 | UC-06 | Logged in: search a matching keyword, an unmatched keyword, an empty keyword and spaces only; as a guest: search any keyword | Matching: only public posts are listed. Unmatched: a no-results message. Empty or spaces only: the system asks for a keyword. Guest: asked to log in | Not run |
| TC-F02-03 | UC-07 | Sign in; publish texts of 1, 2, 4,999 and 5,000 characters, then 0 characters, 3 spaces only and 5,001 characters; reopen the Forum | The valid posts are published and listed in the Forum with their full text. The invalid ones show “Write between 1 and 5,000 characters.”, are not published, and the form stays open. Known difference: posts wait for approval (#128), so this case fails until it is resolved | Not run |
| TC-F02-04 | UC-07 | Create posts with one valid PNG/JPG at 2,097,151 and 2,097,152 bytes; test 2,097,153 bytes, WebP/GIF, mismatched signature and multiple attachments | One valid PNG/JPG <= 2 MiB persists; unsupported, oversized or multiple attachments rejected | Not run |
| TC-F02-05 | UC-07 | Simulate upload failure while composing | Error shown; draft retained; no unintended published post | Not run |
| TC-F02-06 | UC-08 | On public post submit valid comment then blank/overlong | Valid persists; invalid refused | Not run |
| TC-F02-07 | UC-08 | React; switch reaction; remove; reload | At most one reaction per user; count and selected state consistent | Not run |
| TC-F02-08 | UC-09 | Copy link from published post; open in fresh signed-out browser | Correct public detail opens | Not run |
| TC-F02-09 | UC-19 | Author edits own public post and cancels, edits again and saves, opens the saved link, cancels deletion, then deletes; check list, search and link | Cancel: the post is unchanged. Save: the same post shows the new text, no second post is created, and the saved link opens the edited post. After deletion the post is in neither the list nor the search results, and the link shows that it is unavailable. Known difference: an edited post waits for approval (#128), so this case fails until it is resolved | Not run |
| TC-F02-10 | UC-07/08/19/20 | Guest attempts writes; different user attempts edit/delete | Auth or owner guard; no unauthorized changes | Not run |
| TC-F02-11 | UC-19 | Author saves blank/overlong edit | Validation shown; original retained | Not run |
| TC-F02-12 | UC-05 | Use test data with no public posts; open community | Empty state displayed | Not run |
| TC-F02-13 | UC-05 | Simulate failed post retrieval in test environment | Clear failure notice, not false success | Not run |
| TC-F02-14 | UC-06 | Simulate failed search | Clear failure notice | Not run |
| TC-F02-15 | UC-07 | Simulate post save failure | Error; no publication | Not run |
| TC-F02-16 | UC-08 | Simulate failed comment/reaction save | Error; state not falsely updated | Not run |
| TC-F02-17 | UC-09 | Deny clipboard permission and attempt sharing | Failure feedback; no false copied confirmation | Not run |
| TC-F02-18 | UC-19 | As author inspect hidden/removed post | Edit not offered; backend refuses edit | Not run |
| TC-F04-15 | UC-20 | Report another author's public post with valid reason | Report persisted; administrator can see reason | Not run |
| TC-F04-16 | UC-20 | Attempt guest, own, duplicate and nonpublic reports | Each prohibited report denied; no duplicate | Not run |
| TC-F04-17 | UC-14 | Nonadmin tries moderation; admin keeps, hides, removes on separate reported posts | Only admin allowed; keep remains public, hide/remove not public, reports resolved | Not run |
| TC-F04-18 | UC-14 | Open report then author deletes target before moderator action | Report dismissed/unavailable; no stale action | Not run |
| TC-F04-19 | UC-14 | Clear open report queue in disposable data | Empty queue state | Not run |
| TC-F04-20 | UC-14 | Simulate failed moderation write in test environment | Error and unchanged post/report status | Not run |
| TC-F04-21 | UC-20 | Open report dialog, enter reason, cancel | No report created | Not run |

Supporting automation: [feature report](../../features/f02-forum.md), [unit results](forum-unit.log), [API integration results](project-integration.log). UI-specific criteria, fault injection, full manual acceptance and NFR not yet executed. Coordinate dedicated test accounts/fixtures with Khoa, and collect other owners' actual manual records separately.
