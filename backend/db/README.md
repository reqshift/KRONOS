# KRONOS database (schema + synthetic seed)

These files define and verify the PostgreSQL schema for KRONOS (OBS + LMS). Target is PostgreSQL 18; 16+ works.

- `schema.sql` — re-runnable schema for the 12 tables (including `obs_terms` and `obs_final_transcripts`).
- `seed.sql` — deterministic synthetic users, courses, schedules, enrollments, LMS records, transcript scenario rows, one open term (`2026 Fall`), and notifications.
- `verify.sql` — integrity and demo-readiness checks; it exits non-zero on failure.

Run from this directory:

```sh
createdb kronos && psql -d kronos -f schema.sql -f seed.sql && psql -v ON_ERROR_STOP=1 -d kronos -f verify.sql
```

## Demo logins

| Role | Email | Password |
|---|---|---|
| Admin | `admin@kronos.local` | `Kronos2026!` |
| Professor | `professor@kronos.local` | `Kronos2026!` |
| Student | `student@kronos.local` | `Kronos2026!` |

All 16 synthetic users share `Kronos2026!`. This is for local demo use only and must never be used in production.

## What the seed demonstrates

- The only designed schedule conflict is `SENG330` / `MATH201`, overlapping on Wednesday from 10:30 to 11:50.
- Three `PENDING` enrollments and two `REJECTED` enrollments are present; `student@kronos.local` has four approved enrollments and one pending request that is safe to approve (`CENG303`).
- `Draft`, `Published`, `Closed`, and `Graded` assignment states are all present.
- Graded non-submitters receive zero; the `student@kronos.local` / `SENG341` enrollment has no graded assignment, so its transcript is N/A.
- Materials and submissions are metadata only. `npm run db:reset` writes a small placeholder file for each one into `UPLOAD_DIR`, so downloads work locally.

## Demo script handles

For the decided live-demo order, use `admin@kronos.local` to define a course, then `professor@kronos.local` on `SENG330` to upload material and work through grading. The ready-made assignment is:

- Course: `SENG330` — Software Project Management
- Material handle: `Sprint Review Template`
- Assignment handle: `Final Project Proposal` (Published, deadline `2026-12-28T17:00:00Z`)
- Student handle: `student@kronos.local` — approved in SENG330, no submission yet, with existing activity on graded SENG330 assignments
- Roster handles: `baran@kronos.local`, `selin@kronos.local`, and `mert@kronos.local` already submitted and are intentionally ungraded, so the first publish attempt demonstrates `UNGRADED_SUBMISSIONS`; `student@kronos.local` can then submit and be graded.
- Safe approval handle: `student@kronos.local` → pending `CENG303` enrollment.
- Conflict handle: `student@kronos.local` requesting `MATH201` demonstrates `SCHEDULE_CONFLICT` against approved `SENG330`.
- Delete handles: `ozan@kronos.local` → approved `SENG341` has no submissions or grades; `student@kronos.local` → approved `SENG330` has activity and demonstrates `ENROLLMENT_HAS_ACTIVITY`.

## Notes against docs/database-design.md

The schema follows `docs/database-design.md` v1.1, which adds `users.student_no` (unique, filled only for students). Beyond the document:

- Added named CHECK constraints for allowed value lists, role/student-number consistency, time ordering, score/grade ranges, 10 MB size limits and PDF-only uploads (`mime_type = application/pdf`), plus the FILE/LINK metadata-shape check, to make the documented integrity rules enforceable and API errors mappable.
- Skipped the four recommended indexes whose leading columns are already covered by named UNIQUE constraints, avoiding duplicate indexes: `users(email)`, `obs_courses(code)`, `lms_submissions(assignment_id, student_id)`, and `lms_grades(assignment_id, student_id)`.
