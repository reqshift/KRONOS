# KRONOS v1.3 Changes

## v1.3 (15 Dec 2026)

| Change | Doc section | Jira |
|---|---|---|
| Added the live Transcript Scenario and official Transcript term-close rules, including `obs_terms`, `obs_final_transcripts`, current-term and term-close endpoints, official snapshot rows, grade locking after close, and one notification per affected student. | `database-design.md` 1, 2.2, 2.4, 3, 4, 6, 8; `api-contract.md` 3, 5.8-5.11, 6.13, 6.16, 8.2, 9, 11 | SCRUM-34 US-11, SCRUM-42 |
| Restricted file uploads to PDF in the MVP, made per-material/assignment file-type selection future scope, and excluded ZIP because archives cannot be content-checked safely. | `database-design.md` 2.3; `api-contract.md` 6.3, 6.9, 10, 11 | SCRUM-29 US-06, SCRUM-31 US-08 |
| Listed assignment-published, grades-published, and term-closed (official transcript ready) notification events. | `database-design.md` 2.1; `api-contract.md` 7 | SCRUM-35 US-12 |
| Updated document headers to Version 1.3 - Draft, dated 15 December 2026, while retaining the pending backend/frontend approval status. | `database-design.md` header; `api-contract.md` header | SCRUM-21 |

## v1.2 (after sprint planning, 15 Dec 2026)

| Change | Doc section | Jira |
|---|---|---|
| Updated document headers to Version 1.2 - Draft while retaining the pending backend/frontend approval status. | `database-design.md` header; `api-contract.md` header | SCRUM-21 |
| Restricted course-material and assignment-submission uploads to PDF with `.pdf` extension and `application/pdf` MIME checks; retained the 10 MB and empty-file rules and added the named database MIME checks. | `database-design.md` 2.3, 2.4; `api-contract.md` 6.3, 6.9, 10 | SCRUM-29 US-06; SCRUM-31 US-08 |
| Removed the cancelled CSV export section and all CSV export references. | `api-contract.md` 6.17 and related scope/authorization references | SCRUM-37 US-14 |
| Added the Sprint 2 e-mail-notification note while keeping MVP notifications in-app only. | `database-design.md` 2.1; `api-contract.md` 7 | SCRUM-65 US-16; SCRUM-35 US-12 |
| Reworded course sections as planned for Sprint 2. | `database-design.md` 2.2, 8; `api-contract.md` 11 | SCRUM-14 E10 -> Sprint 2 |
| Specified the identical schedule-conflict response for admin-created enrollment, student requests and approval re-checks, including the conflicting-course details array. | `api-contract.md` 5.3, 5.6 | SCRUM-27 US-04; SCRUM-64 US-15 |
| Mapped transcript behavior to US-11 acceptance criteria, added the SCRUM-42 unpublished-grade rule and the automatic-zero worked example. | `api-contract.md` 5.8, 8.2 | SCRUM-34 US-11; SCRUM-42 |
| Made the contract rules explicit for numeric `courseGrade`, internal-only `storedName`, required admin-user role filtering and stored title/deadline on publish; removed v1.1 quirk wording. | `api-contract.md` 5.5, 5.8, 6.2-6.16, 7.3, 10 | SCRUM-21 |

## Previous v1.1 changes

| Change | Doc section | Reason (PO decision #, 15 Dec) |
|---|---|---|
| Updated document headers to Version 1.1 - Draft, dated 15 December 2026, with the pending backend/frontend approval status. | `database-design.md` header; `api-contract.md` header | Approval state for the agreed change set. |
| Added `users.student_no` with its exact type, nullable/unique behavior, and role check. | `database-design.md` 2.1, 2.4 | 6: expose student numbers for roster, users list and API records. |
| Listed every named primary-key, unique, foreign-key and CHECK constraint. | `database-design.md` 2.4 | Named constraints make 409/400 error mapping reliable; decisions 6 and 9. |
| Defined five indexes and dropped the four recommended ones that duplicate UNIQUE constraints. | `database-design.md` 7 | UNIQUE constraints already create those indexes. |
| Documented unique enrollment per student and course and course sections as future scope. | `database-design.md` 2.2, 8; `api-contract.md` 11 | 9: no sections in the MVP; enrollment is unique per student+course. |
| Added assignment-publication notifications for every APPROVED student. | `database-design.md` 2.1, 4.3; `api-contract.md` 6.8, 8.2 | 4: notify students when an assignment is published. |
| Added automatic zero grades for APPROVED non-submitters at grade publication. | `database-design.md` 2.2, 2.3, 4.2; `api-contract.md` 6.16, 8.2 | 2: auto-0 at publish. |
| Added `UNGRADED_SUBMISSIONS` and the rollback behavior when submitted work has no grade. | `api-contract.md` 3, 6.16, 8.2 | 2: auto-0 at publish + `409 UNGRADED_SUBMISSIONS`. |
| Added the publish-grades endpoint, transcript average rule, notifications and transaction behavior. | `api-contract.md` 6.16, 8.2 | 1 and 2: SCRUM-42 rules are authoritative over US-09 text; grade publication is the integration point. |
| Added admin enrollment deletion and the LMS-activity guard. | `api-contract.md` 5.7; `database-design.md` 6 | 3: admin DELETE enrollment; `409 ENROLLMENT_HAS_ACTIVITY` if activity exists. |
| Added roster and protected submission download endpoints. | `api-contract.md` 6.11, 6.12, 9 | 5: roster + submission download. |
| Added `GET /assignments/:id/submissions/me` and `GET /api/admin/users?role=`. | `api-contract.md` 6.10, 7.3, 9 | 6: submissions/me and admin users list. |
| Documented the hybrid password-login and mock-SSO routes, including the `MOCK_SSO=true` gate, rate limits and disabled-route 404. | `api-contract.md` 4.1-4.3; `database-design.md` 5, 8 | 7: password + mock SSO behind `MOCK_SSO`. |
| Changed OBS course catalog access to any authenticated role and explicitly denied ADMIN LMS access. | `api-contract.md` 5.1, 6, 9 | 8: catalog for any authenticated role; ADMIN has no LMS access. |
| Documented client-only logout, eight-hour JWTs, no refresh token and no server-side revocation. | `api-contract.md` 1, 4.5; `database-design.md` 5, 8 | 10: client-only logout and 8 h token. |
| Added rate-limit behavior before bcrypt and `429 TOO_MANY_ATTEMPTS`. | `api-contract.md` 3, 4.1, 4.2 | 7: hybrid login security behavior. |
| Updated assignment, submission, grade, notification and admin response examples with consistent field names and envelopes, including `notifications` plus `unreadCount`. | `api-contract.md` 2, 6, 7 | One response shape per endpoint for the frontend. |
| Completed the status/error code table, including `ALREADY_ENROLLED`, `ENROLLMENT_HAS_ACTIVITY`, `UNGRADED_SUBMISSIONS` and `TOO_MANY_ATTEMPTS`. | `api-contract.md` 3 | Decisions 2, 3 and 7. |
| Formatting was cleaned in both documents; outside the listed agreed changes, no wording was changed. | `database-design.md`; `api-contract.md` | Markdown cleanup: headings, lists, tables, code fences and valid JSON. |
| Stated that empty (zero-byte) material and submission files are rejected with `400 VALIDATION_ERROR`. | `api-contract.md` 6.3, 6.9 | US-06 / US-08 acceptance criteria. |
