# Team AI Usage Log

## Group Information

**Project:** ImpactHub – PA4 (Test Plan & Test Cases)  
**Group:** T04  
**Week:** 9–10  

| No. | Full name | Student ID |
|---|---|---|
| 1 | Nguyễn Trần Phương Thúy | 24127248 |
| 2 | Hồng Gia Bảo | 24127328 |
| 3 | Trần Anh Khoa | 24127424 |
| 4 | Lê Nho Duy Phước | 24127508 |

---

## 1. AI Usage Overview

In weeks 9–10 the team used AI tools for the test planning and test design phase (PA4), for the Week 9 and Week 10 status reports, and for initial PA5 implementation work. AI was used to draft and standardize the Test Plan (§2), design equivalence partitions, boundary values, and decision tables across all five Must-have features (F01–F05), derive test cases and detailed specifications, build and verify the Requirements Traceability Matrix (RTM), and consolidate and review the merged PA4 document against the rubric and PA1–PA3 baselines. AI was also used to review and correct the W9 and W10 status reports against Git history and the PA1 WBS, as well as to assist with initial PA5 implementation of authentication, role-based access control, and forum moderation. The tools used were ChatGPT and Claude Code (Claude Opus 5.5 with Claude Sonnet 5.5 and Claude Opus review subagents).

## 2. AI Usage Summary

| Member | AI-Assisted Areas | AI Tools |
|---|---|---|
| Nguyễn Trần Phương Thúy | PA4 task allocation; Test Plan (§2.1–2.4); Test Design & Test Cases for F05 – Donation & Progress Tracking (§3–4); test case title/table standardization; PA4 document consolidation & traceability gap review (§5) | ChatGPT |
| Hồng Gia Bảo | Test Design & Test Cases for F02 – Forum and FR-04.4/FR-04.5 (§3–4); initial PA5 implementation and verification of Forum & post moderation (`forum` branch); PA4 & W10 evidence review | ChatGPT |
| Trần Anh Khoa | Test Design & Test Cases for F01 – Authentication (§3–4); initial PA5 implementation of registration, login, logout, RBAC, and admin post moderation; code review & debugging; W9 and W10 status report drafts | ChatGPT |
| Lê Nho Duy Phước | Independent review & correction of W9 and W10 status reports; Test Design & Test Cases for F03/F04 – Campaign & Admin Approval (UC-10 to UC-13); full merge, renumbering, priority reassessment, and multi-round review of PA4 | Claude Code (Claude Opus 5.5; Claude Sonnet 5.5 & Claude Opus review subagents) |

> Each entry in an individual log may summarize multiple AI interactions related to one task. This summary focuses on areas of AI assistance rather than counting prompts or log entries.

## 3. AI Usage Highlights

This section highlights the team's most significant AI-assisted tasks. For full prompts, responses, modifications, and verification details, refer to the individual logs linked below.

| Member | Task / Feature | AI Contribution | Source Log |
|---|---|---|---|
| Nguyễn Trần Phương Thúy | Test Design & Test Cases for F05 | ChatGPT proposed equivalence partitions, boundary values (10,000 VND minimum, wallet balance, campaign state), and decision tables for UC-16 to UC-18. Real-money payment scenarios were rejected under BR-07, and test case titles were standardized to "Action + Function + Condition". | [Log 03](./24127248.md#log-03--preparing-test-design-for-donation-and-progress-tracking) |
| Nguyễn Trần Phương Thúy | Requirements Traceability & NFR gap check | ChatGPT mapped 22/22 functional requirements and flagged NFR-01 and NFR-03–NFR-06 as uncovered due to missing specific test cases, avoiding overstating coverage. | [Log 07](./24127248.md#log-07--reviewing-requirements-traceability-and-coverage) |
| Hồng Gia Bảo | Forum Test Design & Initial Implementation | ChatGPT drafted Forum partitions, decision tables, and 14 test cases/specifications, and later built the PostgreSQL migration, Express API, and Next.js screens for Forum & moderation (verified with build, lint, and PGlite smoke test on commit `80c88d2`). | [Log 03](./24127328.md#log-03--implementing-and-verifying-forum) |
| Trần Anh Khoa | Authentication Test Design & Initial Implementation | ChatGPT drafted F01 partitions, decision tables, and test cases, and assisted with implementing registration, login, logout state, RBAC, and admin post moderation aligned with PA2/PA3. | [Log 06](./24127424.md#log-06--implementing-role-based-access-control) |
| Lê Nho Duy Phước | W9 & W10 Status Report Reviews | Claude Code checked W9 and W10 drafts against Git history, GitHub PRs, and the PA1 WBS, producing 30 changes in W9 and 35 changes in W10; independent Sonnet subagents graded both reports 11/11 PASS. | [Log 03](./24127508.md#log-03--review-of-the-w10-weekly-status-report) |
| Lê Nho Duy Phước | Full PA4 Merge, Renumbering & Review | Claude Code merged all members' sections into one consistent document (148 cases under `TC-Fxx-nn`, 20 High-priority detailed specifications, UC-04 and NFR cases added), verified IDs/traceability via `qa/scripts/pa4_checks.py`, and passed 35/38 criteria in independent checklist review. | [Log 04](./24127508.md#log-04--merge-and-review-of-the-whole-pa4-document) |

## 4. AI Usage Evaluation

### 4.1. AI Contributions

- **Structured test design and case generation.** AI produced first drafts of equivalence partitions, boundary values, decision tables, and test case specifications across F01–F05, accelerating coverage of positive, negative, and rollback scenarios.
- **Document consolidation and standardization.** AI helped unify test case IDs (`TC-Fxx-nn`), standardize titles and table formatting, rebalance test case priorities (from 95 High down to 46 High, 69 Medium, 33 Low, with 20 High specifications), and add missing coverage for UC-04 and NFRs.
- **Automated and independent verification.** Scripts and independent reviewer subagents checked every requirement, use case, acceptance criterion, and screen ID against PA2/PA3 baselines, verified Git/PR metrics in W9 and W10 reports, and caught cross-section contradictions before submission.
- **Early PA5 implementation support.** AI assisted with initial backend/frontend implementation for authentication, RBAC, and forum moderation, along with build/lint/smoke-test checks.

### 4.2. Limitations and Issues

- AI sometimes proposed out-of-scope scenarios (e.g., real-money payment flows contradicting BR-07, or extra authentication methods) or included unverified execution/pass-rate placeholders in a test-planning deliverable.
- Initial AI drafts had inconsistent numbering, overly broad "High" priority assignments (95 High cases), or undocumented implementation boundaries (e.g., the 2 MiB image upload limit not stated in PA3) that required explicit human decisions and change-log entries.
- Repeated multi-round AI reviews consumed significant usage quota, requiring manual cutoff after round 7 with remaining low-severity findings logged for tracking.
- AI could not verify facts outside the repository/documents, such as meeting attendance, task-board state, or full Figma visual parity.

### 4.3. Human Review and Verification

- Every member cross-checked AI-generated test conditions, boundaries, and expected results against PA2 requirements, business rules (e.g., BR-07, BR-09–BR-14), acceptance criteria, and PA3 designs.
- Team decisions were explicitly recorded before applying structural or scope changes (e.g., adopting `TC-Fxx-nn`, recording the 2 MiB upload limit in PA4 Section 6, keeping F02 status as Done in W10, and removing invalid risks like R09-04 in W9).
- Automated scripts (`qa/scripts/pa4_checks.py`) and independent reviewer subagents (given only file paths) were used to verify IDs, traceability, and rubric criteria, while unverified items (placeholders for member evidence links and Section 7 rows) were left clearly marked for authors to complete.

### 4.4. Overall Assessment

AI significantly sped up the creation of structured test designs, test cases, and initial PA5 code, and was especially valuable for auditing consistency across PA4 and weekly status reports against Git history and earlier baselines. However, human oversight remained essential to enforce project scope, resolve priority inflation, confirm factual details, and validate traceability before submission.

## 5. Appendix

### Individual AI Logs

- [Nguyễn Trần Phương Thúy – AI Usage Log](./24127248.md)
- [Hồng Gia Bảo – AI Usage Log](./24127328.md)
- [Trần Anh Khoa – AI Usage Log](./24127424.md)
- [Lê Nho Duy Phước – AI Usage Log](./24127508.md)

