# KRONOS - API Contract

Project: KRONOS (Integrated OBS and LMS Web Application)  
Course: SENG 330 - Software Project Management  
Version: 1.3 - Draft  
Design Reference: Kronos Technical Design v3.1 (14 December 2026)  
Status: Pending backend (Hatice Nisa Güngör) and frontend (Senanur Helvacı) approval  
Date: 15 December 2026  
Backend: Node.js + Express  
Database: PostgreSQL 18

## 1. API Overview

KRONOS provides a RESTful API that integrates the Student Information System
(OBS) and Learning Management System (LMS). The backend follows a modular
monolith architecture. Authentication, OBS, LMS, integration, notification
and administration functionalities are organized into separate modules.

The API base URL for local development is:

```text
http://localhost:3000/api
```

All endpoints are prefixed with `/api`. Requests and responses use JSON
unless the operation involves file uploads or downloads. Field names follow
camelCase notation, and date and time values use ISO 8601 UTC format.

Every endpoint other than password login and the mock SSO routes requires a
valid Bearer JWT. Authenticated requests include:

```http
Authorization: Bearer <token>
```

JWTs use HS256, contain `sub` as the user ID and `role` as the role, and
expire after eight hours. Logout is client-only: the client drops the token
and cached user. There is no logout endpoint, refresh token or server-side
revocation.

## 2. Standard Response Format

All successful JSON API responses use a common `data` envelope.

```json
{
  "data": {
    "id": 1,
    "name": "Software Project Management"
  }
}
```

Errors use an `error` envelope. `details` is an array and is empty when no
field-level or other details are returned.

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The provided data is invalid.",
    "details": []
  }
}
```

Example with field-level grade errors:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid grade information.",
    "details": [
      {
        "studentId": 12,
        "field": "score",
        "message": "Score must be an integer between 0 and 100."
      }
    ]
  }
}
```

## 3. HTTP Status Codes

The API uses standard HTTP status codes to indicate the result of each
request.

| Status | Error Code | Description |
|---|---|---|
| 200 | - | Successful request |
| 201 | - | Resource created |
| 400 | `VALIDATION_ERROR` | Missing or invalid fields, malformed JSON, or invalid upload form |
| 401 | `UNAUTHENTICATED` | Missing, invalid or expired token, or failed authentication |
| 403 | `FORBIDDEN` | Insufficient role or ownership |
| 404 | `NOT_FOUND` | Resource not found or disabled mock SSO route |
| 409 | `SCHEDULE_CONFLICT` | Course schedule conflict |
| 409 | `ALREADY_ENROLLED` | Duplicate enrollment |
| 409 | `DUPLICATE_COURSE_CODE` | Course code already exists |
| 409 | `INVALID_STATE_TRANSITION` | Invalid assignment or enrollment state change |
| 409 | `DEADLINE_PASSED` | Submission deadline has passed |
| 409 | `ENROLLMENT_HAS_ACTIVITY` | Enrollment has submissions or grades and cannot be deleted |
| 409 | `UNGRADED_SUBMISSIONS` | A submitted assignment has no grade at publication time |
| 409 | `TERM_CLOSED` | The term is closed; grades are locked |
| 429 | `TOO_MANY_ATTEMPTS` | Five failed authentication attempts in the current 15-minute window |
| 413 | `FILE_TOO_LARGE` | File exceeds the 10 MB limit |
| 415 | `UNSUPPORTED_FILE_TYPE` | Unsupported extension or MIME type |
| 500 | `INTERNAL_ERROR` | Unexpected server error |

## 4. Authentication Module

Password authentication and the optional mock SSO flow issue the Kronos
backend's own JWT. Real external SSO is outside the MVP.

### 4.1 Login

Endpoint: `POST /api/auth/login`  
Role: Public

Request:

```json
{
  "email": "student@kronos.local",
  "password": "example-password"
}
```

Successful response (`200`):

```json
{
  "data": {
    "token": "jwt-token",
    "user": {
      "id": 1,
      "name": "Demo Student",
      "role": "STUDENT",
      "email": "student@kronos.local",
      "studentNo": "20260001"
    }
  }
}
```

Passwords are stored using bcrypt's asynchronous API. The rate limit is
checked before bcrypt using two in-memory fixed-window keys: `req.ip` and the
lowercase email. Each key allows five failures per 15 minutes. A failed
login increments both keys; a successful login resets the email key. Unknown
emails still perform one bcrypt comparison against a dummy hash.

Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `429 TOO_MANY_ATTEMPTS`.

### 4.2 Mock SSO Login

Endpoint: `POST /api/auth/sso/mock`  
Role: Public when `MOCK_SSO=true`; otherwise the route is not mounted and
returns `404 NOT_FOUND`

This route is demo only. It exists only when `MOCK_SSO=true`.

Request:

```json
{
  "email": "student@kronos.local"
}
```

Successful response (`200`) is the same shape as login:

```json
{
  "data": {
    "token": "jwt-token",
    "user": {
      "id": 1,
      "name": "Demo Student",
      "role": "STUDENT",
      "email": "student@kronos.local",
      "studentNo": "20260001"
    }
  }
}
```

The mock SSO route has no password and is rate-limited by IP with five failed
attempts per 15 minutes.

Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`,
`404 NOT_FOUND` when disabled, `429 TOO_MANY_ATTEMPTS`.

### 4.3 Mock SSO Accounts

Endpoint: `GET /api/auth/sso/mock/accounts`  
Role: Public when `MOCK_SSO=true`; otherwise the route is not mounted and
returns `404 NOT_FOUND`

This route is demo only and exists only when `MOCK_SSO=true`. It returns the
accounts available to the identity picker.

Request: No request body.

Successful response (`200`):

```json
{
  "data": [
    {
      "email": "student@kronos.local",
      "name": "Demo Student",
      "role": "STUDENT"
    }
  ]
}
```

Errors: `404 NOT_FOUND` when disabled, `500 INTERNAL_ERROR`.

### 4.4 Get Current User

Endpoint: `GET /api/auth/me`  
Role: Authenticated users

Request: Bearer JWT; no request body.

Successful response (`200`):

```json
{
  "data": {
    "id": 1,
    "name": "Demo Student",
    "role": "STUDENT",
    "email": "student@kronos.local",
    "studentNo": "20260001"
  }
}
```

Errors: `401 UNAUTHENTICATED`.

### 4.5 Logout

There is no logout endpoint. Logout is client-only: the frontend drops the
JWT and cached user. An HTTP 401 also causes the client to drop both. The
eight-hour token remains valid until it expires because there is no refresh
token or server-side revocation.

## 5. OBS Module

The OBS module is responsible for course information, schedules, enrollments,
the Transcript Scenario and the official Transcript.

### 5.1 List Courses

Endpoint: `GET /api/obs/courses`  
Role: Any authenticated role

Optional query parameter: `mine=1`. For a PROFESSOR, this limits the list to
that professor's courses. Other values and the parameter for other roles do
not apply.

Request: `GET /api/obs/courses?mine=1`; no request body.

Successful response (`200`):

```json
{
  "data": [
    {
      "id": 1,
      "code": "SENG330",
      "name": "Software Project Management",
      "professorId": 2,
      "professorName": "Course Professor",
      "schedules": [
        {
          "dayOfWeek": 1,
          "startTime": "09:00",
          "endTime": "11:50"
        }
      ]
    }
  ]
}
```

Errors: `401 UNAUTHENTICATED`.

### 5.2 Create Course

Endpoint: `POST /api/obs/courses`  
Role: ADMIN

Request:

```json
{
  "code": "SENG330",
  "name": "Software Project Management",
  "professorId": 2,
  "schedules": [
    {
      "dayOfWeek": 1,
      "startTime": "09:00",
      "endTime": "11:50"
    }
  ]
}
```

At least one schedule is required. The course and schedules are created in
one transaction. The professor ID must identify a PROFESSOR. `endTime` must
be later than `startTime`.

Successful response (`201`):

```json
{
  "data": {
    "id": 1,
    "code": "SENG330",
    "name": "Software Project Management",
    "professorId": 2,
    "schedules": [
      {
        "dayOfWeek": 1,
        "startTime": "09:00",
        "endTime": "11:50"
      }
    ]
  }
}
```

Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`,
`403 FORBIDDEN`, `409 DUPLICATE_COURSE_CODE`.

### 5.3 Create Enrollment

Endpoint: `POST /api/obs/enrollments`  
Role: ADMIN or STUDENT

ADMIN request:

```json
{
  "studentId": 1,
  "courseId": 1
}
```

An admin-created enrollment is immediately `APPROVED`. STUDENT request:

```json
{
  "courseId": 1
}
```

The student ID is taken from the JWT. A student-supplied `studentId` is
ignored. Duplicate enrollment is rejected regardless of status. Conflict
checks include APPROVED and PENDING enrollments; admin creation locks the
student's enrollment rows before checking.

The conflict check gives the same response for an admin-created enrollment
and a student request: `409 SCHEDULE_CONFLICT` with the conflicting course in
`details` as `[{courseCode, dayOfWeek, startTime, endTime}]`.

```json
{
  "error": {
    "code": "SCHEDULE_CONFLICT",
    "message": "Course schedule conflicts with an existing enrollment.",
    "details": [
      {
        "courseCode": "SENG330",
        "dayOfWeek": 1,
        "startTime": "09:00",
        "endTime": "11:50"
      }
    ]
  }
}
```

Successful response (`201`):

```json
{
  "data": {
    "id": 1,
    "studentId": 1,
    "studentName": "Demo Student",
    "studentNo": "20260001",
    "courseId": 1,
    "courseCode": "SENG330",
    "courseName": "Software Project Management",
    "status": "PENDING",
    "schedules": [
      {
        "dayOfWeek": 1,
        "startTime": "09:00",
        "endTime": "11:50"
      }
    ]
  }
}
```

Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`,
`404 NOT_FOUND`, `409 ALREADY_ENROLLED`, `409 SCHEDULE_CONFLICT`.

### 5.4 List Own Enrollments

Endpoint: `GET /api/obs/enrollments/me`  
Role: STUDENT

Request: No request body; the student ID comes from the JWT.

Successful response (`200`):

```json
{
  "data": [
    {
      "id": 1,
      "studentId": 1,
      "studentName": "Demo Student",
      "studentNo": "20260001",
      "courseId": 1,
      "courseCode": "SENG330",
      "courseName": "Software Project Management",
      "status": "PENDING",
      "schedules": [],
      "createdAt": "2026-12-15T10:00:00.000Z"
    }
  ]
}
```

Errors: `401 UNAUTHENTICATED`, `403 FORBIDDEN`.

### 5.5 List Enrollments

Endpoint: `GET /api/obs/enrollments`  
Role: ADMIN

Supported query filters are `status=PENDING|APPROVED|REJECTED`,
`studentId=<positive integer>` and `courseId=<positive integer>`. No filter
returns all enrollments.

Request: `GET /api/obs/enrollments?status=PENDING&courseId=1`; no request body.

Successful response (`200`) is an array of enrollment objects in the same
shape as section 5.4, including student name, student number, course code,
course name and schedules.

Example:

```json
{
  "data": [
    {
      "id": 1,
      "studentId": 1,
      "studentName": "Demo Student",
      "studentNo": "20260001",
      "courseId": 1,
      "courseCode": "SENG330",
      "courseName": "Software Project Management",
      "status": "PENDING",
      "schedules": []
    }
  ]
}
```

Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`.

### 5.6 Approve or Reject Enrollment

Endpoint: `PATCH /api/obs/enrollments/:id`  
Role: ADMIN

Request for approval:

```json
{
  "status": "APPROVED"
}
```

Request for rejection:

```json
{
  "status": "REJECTED"
}
```

Successful response (`200`):

```json
{
  "data": {
    "id": 1,
    "studentId": 1,
    "studentName": "Demo Student",
    "studentNo": "20260001",
    "courseId": 1,
    "courseCode": "SENG330",
    "courseName": "Software Project Management",
    "status": "APPROVED",
    "schedules": []
  }
}
```

Only PENDING enrollments can be processed. Approval locks the student's
enrollment rows and rechecks conflicts against APPROVED enrollments inside
the same transaction. The re-check gives the same `409 SCHEDULE_CONFLICT`
response and `details` array shown in section 5.3, and a conflict leaves the
row PENDING.

Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`,
`404 NOT_FOUND`, `409 INVALID_STATE_TRANSITION`, `409 SCHEDULE_CONFLICT`.

### 5.7 Delete Enrollment

Endpoint: `DELETE /api/obs/enrollments/:id`  
Role: ADMIN

Request: No request body.

Successful response (`200`):

```json
{
  "data": {
    "id": 1
  }
}
```

Deletion is rejected if the student has any submission or grade in the
course. Otherwise the enrollment is deleted and LMS access ends on the next
request.

Errors: `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`,
`409 ENROLLMENT_HAS_ACTIVITY`.

### 5.8 Get Transcript Scenario

Endpoint: `GET /api/obs/students/me/transcript-scenario`  
Role: STUDENT

Request: No request body; the student ID comes from the JWT.

Successful response (`200`):

```json
{
  "data": [
    {
      "enrollmentId": 1,
      "courseId": 1,
      "courseCode": "SENG330",
      "courseName": "Software Project Management",
      "courseGrade": null,
      "source": null,
      "updatedAt": null
    }
  ]
}
```

The response is the live Transcript Scenario and has one row per APPROVED
enrollment. `courseGrade` is either
`null` or a JSON number rounded to two decimals; `courseGrade: null` means
the UI shows `N/A`. Published grades update the Transcript Scenario through
the integration service; there is no manual transcript-grade endpoint. The
official Transcript copies the scenario values when the term closes, so the
same averages apply.

US-11 (SCRUM-34; SCRUM-42 decisions) maps to these contract rules:

| US-11 criterion | Contract rule |
|---|---|
| Given the professor publishes grades, the course grade on the Transcript Scenario updates with no manual entry | `POST` publish-grades updates `obs_transcripts` in the same transaction. |
| The course grade is the average of the graded assignments | Equal-weight arithmetic mean over `Graded` assignments only, rounded to 2 decimals. |
| No screen or endpoint for entering Transcript Scenario grades by hand | No write endpoint on transcripts; only the integration service writes `obs_transcripts`. |
| Saved but unpublished grades do not reach the Transcript Scenario (SCRUM-42) | `PUT` grades never touches the transcript. |
| No Graded assignment -> N/A | `courseGrade` is `null`; the UI shows `N/A`. |

Errors: `401 UNAUTHENTICATED`, `403 FORBIDDEN`.

### 5.9 Get Current Term

Endpoint: `GET /api/obs/terms/current`  
Role: Any authenticated role

Request: No request body.

Successful response (`200`):

```json
{
  "data": {
    "id": 1,
    "name": "2026 Fall",
    "status": "OPEN",
    "closedAt": null
  }
}
```

The MVP has one term. Courses belong to the current term implicitly. Only one
term may be OPEN at a time.

Errors: `401 UNAUTHENTICATED`, `404 NOT_FOUND`.

### 5.10 Close Current Term

Endpoint: `POST /api/obs/terms/current/close`  
Role: ADMIN

Request: No request body.

Closing the current term is one transaction. It changes the term to CLOSED,
sets `closedAt`, writes one official Transcript row for every APPROVED
enrollment, and creates one term-close notification for each affected student
(one notification per student, not per course). Official rows snapshot the
course code and course name and copy the Transcript Scenario grade; `null`
means `N/A`.

Successful response (`200`):

```json
{
  "data": {
    "term": {
      "id": 1,
      "name": "2026 Fall",
      "status": "CLOSED",
      "closedAt": "2026-12-15T18:00:00.000Z"
    },
    "finalizedRows": 2
  }
}
```

If the current term is already CLOSED, the request returns `409 TERM_CLOSED`.
The MVP does not support reopening a term or closing multiple terms.

Errors: `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`,
`409 TERM_CLOSED`.

### 5.11 Get Official Transcript

Endpoint: `GET /api/obs/students/me/transcript`  
Role: STUDENT

Request: No request body; the student ID comes from the JWT.

Successful response (`200`):

```json
{
  "data": {
    "term": {
      "id": 1,
      "name": "2026 Fall",
      "status": "OPEN",
      "closedAt": null
    },
    "rows": []
  }
}
```

The response is the official Transcript. It always includes the current term.
`rows` is an empty array while the term is OPEN. Once the term is CLOSED,
`rows` contains the student's official rows ordered by `courseCode`, with
`courseGrade: null` displayed as `N/A`.

Successful CLOSED response rows use this shape:

```json
{
  "data": {
    "term": {
      "id": 1,
      "name": "2026 Fall",
      "status": "CLOSED",
      "closedAt": "2026-12-15T18:00:00.000Z"
    },
    "rows": [
      {
        "courseId": 1,
        "courseCode": "SENG330",
        "courseName": "Software Project Management",
        "courseGrade": null,
        "finalizedAt": "2026-12-15T18:00:00.000Z"
      }
    ]
  }
}
```

Errors: `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

## 6. LMS Module

LMS access is allowed for the professor assigned to the course or a STUDENT
with an APPROVED enrollment. ADMIN has no LMS access and receives `403
FORBIDDEN` on every LMS route, including unknown LMS paths and downloads.
Expired published assignments are automatically changed to `Closed` at the
start of LMS handlers that read or write course assignments, submissions or
grades. Manual close is not offered.

### 6.1 List Accessible Courses

Endpoint: `GET /api/lms/courses`  
Role: STUDENT or PROFESSOR

Request: No request body.

Successful response (`200`):

```json
{
  "data": [
    {
      "id": 1,
      "code": "SENG330",
      "name": "Software Project Management",
      "professorId": 2,
      "professorName": "Course Professor"
    }
  ]
}
```

Students see APPROVED courses. Professors see their assigned courses.

Errors: `401 UNAUTHENTICATED`, `403 FORBIDDEN`.

### 6.2 List Course Materials

Endpoint: `GET /api/lms/courses/:id/materials`  
Role: APPROVED STUDENT or assigned PROFESSOR

Request: No request body.

Successful response (`200`):

```json
{
  "data": [
    {
      "id": 12,
      "courseId": 1,
      "title": "Lecture Notes",
      "type": "FILE",
      "originalName": "lecture-notes.pdf",
      "mimeType": "application/pdf",
      "sizeBytes": 245760,
      "externalUrl": null,
      "uploadedAt": "2026-12-15T10:00:00.000Z"
    }
  ]
}
```

Errors: `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

### 6.3 Upload Course Material

Endpoint: `POST /api/lms/courses/:id/materials`  
Role: Assigned PROFESSOR

For a file, send `multipart/form-data` with a non-empty `title` field and the
file in the `file` field. Only the `.pdf` extension with MIME type
`application/pdf` is accepted; both are checked. Any other file type returns
`415 UNSUPPORTED_FILE_TYPE`. The maximum is 10 MB.
An empty (zero-byte) file is rejected with `400 VALIDATION_ERROR` (US-06).

File request example:

```text
Content-Type: multipart/form-data
title=Lecture Notes
file=<lecture-notes.pdf, application/pdf>
```

For a link, send JSON:

```json
{
  "title": "Reference video",
  "externalUrl": "https://example.org/video"
}
```

Successful file response (`201`):

```json
{
  "data": {
    "id": 12,
    "courseId": 1,
    "title": "Lecture Notes",
    "type": "FILE",
    "originalName": "lecture-notes.pdf",
    "mimeType": "application/pdf",
    "sizeBytes": 245760,
    "externalUrl": null,
    "uploadedAt": "2026-12-15T10:00:00.000Z"
  }
}
```

Successful link response (`201`) has `type: "LINK"`, `externalUrl`, and
null file metadata fields.

Example:

```json
{
  "data": {
    "id": 13,
    "courseId": 1,
    "title": "Reference video",
    "type": "LINK",
    "originalName": null,
    "mimeType": null,
    "sizeBytes": null,
    "externalUrl": "https://example.org/video",
    "uploadedAt": "2026-12-15T10:00:00.000Z"
  }
}
```

Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`,
`404 NOT_FOUND`, `413 FILE_TOO_LARGE`, `415 UNSUPPORTED_FILE_TYPE`.

### 6.4 Download Course Material

Endpoint: `GET /api/lms/materials/:id/download`  
Role: APPROVED STUDENT or assigned PROFESSOR

Request: No request body.

Successful response (`200`): the protected file download with its original
filename. LINK materials are not downloadable files.

Errors: `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

### 6.5 List Course Assignments

Endpoint: `GET /api/lms/courses/:id/assignments`  
Role: APPROVED STUDENT or assigned PROFESSOR

Request: No request body.

Successful response (`200`):

```json
{
  "data": [
    {
      "id": 1,
      "courseId": 1,
      "title": "Database Assignment",
      "description": "Design a relational database.",
      "deadline": "2026-12-20T20:00:00.000Z",
      "status": "Published",
      "createdAt": "2026-12-15T10:00:00.000Z"
    }
  ]
}
```

Students see `Published`, `Closed` and `Graded` assignments. Professors also
see `Draft` assignments.

Errors: `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

### 6.6 Get Assignment Details

Endpoint: `GET /api/lms/assignments/:id`  
Role: APPROVED STUDENT or assigned PROFESSOR

Request: No request body.

Successful response (`200`) is one assignment object in the shape shown in
section 6.5.

Example:

```json
{
  "data": {
    "id": 1,
    "courseId": 1,
    "title": "Database Assignment",
    "description": "Design a relational database.",
    "deadline": "2026-12-20T20:00:00.000Z",
    "status": "Published",
    "createdAt": "2026-12-15T10:00:00.000Z"
  }
}
```

Errors: `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

### 6.7 Create Assignment

Endpoint: `POST /api/lms/courses/:id/assignments`  
Role: Assigned PROFESSOR

Request:

```json
{
  "title": "Database Assignment",
  "description": "Design a relational database.",
  "deadline": "2026-12-20T20:00:00Z"
}
```

The assignment is created as `Draft` with a valid title and deadline. The
deadline must be strictly later than the current server time when publishing.

Successful response (`201`):

```json
{
  "data": {
    "id": 1,
    "courseId": 1,
    "title": "Database Assignment",
    "description": "Design a relational database.",
    "deadline": "2026-12-20T20:00:00.000Z",
    "status": "Draft",
    "createdAt": "2026-12-15T10:00:00.000Z"
  }
}
```

Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`,
`404 NOT_FOUND`.

### 6.8 Update Assignment Status

Endpoint: `PATCH /api/lms/assignments/:id/status`  
Role: Assigned PROFESSOR

Request to publish:

```json
{
  "status": "Published"
}
```

The status route performs the `Draft -> Published` transition. The assignment
must already have a non-empty stored title and a deadline strictly later than
the current server time; both values are already stored on the assignment.
It updates the assignment and creates one notification per APPROVED student
in the same transaction:

```text
<COURSE_CODE>: "<TITLE>" was published. Deadline: <ISO timestamp>
```

Successful response (`200`):

```json
{
  "data": {
    "id": 1,
    "courseId": 1,
    "title": "Database Assignment",
    "description": "Design a relational database.",
    "deadline": "2026-12-20T20:00:00.000Z",
    "status": "Published",
    "createdAt": "2026-12-15T10:00:00.000Z"
  }
}
```

Manual `Published -> Closed` is not offered; sending `Closed` returns
`409 INVALID_STATE_TRANSITION`. Transition to `Graded` is available only
through section 6.16.

Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`,
`404 NOT_FOUND`, `409 INVALID_STATE_TRANSITION`.

### 6.9 Submit Assignment

Endpoint: `POST /api/lms/assignments/:id/submissions`  
Role: STUDENT with APPROVED enrollment

Request: `multipart/form-data` with the PDF file in the `file` field.
The maximum size is 10 MB. Example:

```text
Content-Type: multipart/form-data
file=<assignment.pdf, application/pdf>
```

Submission is allowed only while the assignment is `Published` and the
server time is before the deadline. A student may replace an earlier
submission. The new file is saved before the old one is removed; invalid
uploads do not change the existing submission.
The file must be present and non-empty, its extension and MIME type must
match, and its size must be at most 10 MB. An empty (zero-byte) file is
rejected with `400 VALIDATION_ERROR`.

Successful response (`201`):

```json
{
  "data": {
    "id": 25,
    "assignmentId": 1,
    "studentId": 12,
    "originalName": "assignment.pdf",
    "mimeType": "application/pdf",
    "sizeBytes": 512000,
    "submittedAt": "2026-12-15T10:00:00.000Z"
  }
}
```

Errors: `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`,
`409 DEADLINE_PASSED`, `409 INVALID_STATE_TRANSITION`,
`413 FILE_TOO_LARGE`, `415 UNSUPPORTED_FILE_TYPE`.

### 6.10 Get Own Submission

Endpoint: `GET /api/lms/assignments/:id/submissions/me`  
Role: STUDENT with APPROVED enrollment

Request: No request body; the student ID comes from the JWT.

Successful response (`200`) when a submission exists:

```json
{
  "data": {
    "id": 25,
    "assignmentId": 1,
    "studentId": 12,
    "originalName": "assignment.pdf",
    "mimeType": "application/pdf",
    "sizeBytes": 512000,
    "submittedAt": "2026-12-15T10:00:00.000Z"
  }
}
```

When no submission exists, the response is `{ "data": null }`.

Errors: `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

### 6.11 Download Submission

Endpoint: `GET /api/lms/submissions/:id/download`  
Role: Submitting STUDENT or course PROFESSOR

Request: No request body.

Successful response (`200`): the protected submission file with its original
filename.

Errors: `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

### 6.12 Get Assignment Roster

Endpoint: `GET /api/lms/assignments/:id/roster`  
Role: Assigned PROFESSOR

Request: No request body.

Successful response (`200`): one row per APPROVED student, ordered by name.

```json
{
  "data": [
    {
      "studentId": 12,
      "studentNo": "20260001",
      "name": "Demo Student",
      "submission": {
        "id": 25,
        "originalName": "assignment.pdf",
        "submittedAt": "2026-12-15T10:00:00.000Z"
      },
      "score": null
    },
    {
      "studentId": 13,
      "studentNo": "20260002",
      "name": "Another Student",
      "submission": null,
      "score": null
    }
  ]
}
```

Errors: `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

### 6.13 Upsert Grades

Endpoint: `PUT /api/lms/assignments/:id/grades`  
Role: Assigned PROFESSOR

Request:

```json
{
  "grades": [
    {
      "studentId": 12,
      "score": 85
    },
    {
      "studentId": 13,
      "score": 90
    }
  ]
}
```

This is an upsert of the listed rows only. It is allowed while the
assignment is `Published` or `Closed`, not while it is `Draft` or `Graded`.
Each score must be an integer from 0 through 100; each student must be
APPROVED in the course; request student IDs must be unique. A score for a
student without a submission is allowed only when the assignment is `Closed`.
Any invalid row causes the whole transaction to roll back, and every invalid
row is returned in `details`. Blank inputs are not sent and are not treated
as zero.

If the current term is CLOSED, grade changes are locked and the request
returns `409 TERM_CLOSED`.

Successful response (`200`):

```json
{
  "data": {
    "assignmentId": 1,
    "grades": [
      {
        "studentId": 12,
        "score": 85
      },
      {
        "studentId": 13,
        "score": 90
      }
    ]
  }
}
```

Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`,
`404 NOT_FOUND`, `409 INVALID_STATE_TRANSITION`, `409 TERM_CLOSED`.

### 6.14 List Grades

Endpoint: `GET /api/lms/assignments/:id/grades`  
Role: Assigned PROFESSOR

Request: No request body.

Successful response (`200`):

```json
{
  "data": [
    {
      "assignmentId": 1,
      "studentId": 12,
      "score": 85,
      "gradedAt": "2026-12-15T10:00:00.000Z"
    }
  ]
}
```

Errors: `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

### 6.15 Get Own Published Grade

Endpoint: `GET /api/lms/assignments/:id/grades/me`  
Role: STUDENT with APPROVED enrollment

Request: No request body; the student ID comes from the JWT.

Successful response (`200`) after the assignment is `Graded`:

```json
{
  "data": {
    "assignmentId": 1,
    "studentId": 12,
    "score": 85,
    "gradedAt": "2026-12-15T10:00:00.000Z"
  }
}
```

Before publication, the response is `{ "data": null }`. A graded student
with no grade also receives `data: null`.

Errors: `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`.

### 6.16 Publish Grades

Endpoint: `POST /api/lms/assignments/:id/publish-grades`  
Role: Assigned PROFESSOR

Request: No request body.

The assignment must be `Published` or `Closed`. The LMS route first runs the
automatic expiry check; the integration publication operation then uses one
transaction:

1. Lock the assignment row.
2. If an APPROVED student has a submission without a grade, return
   `UNGRADED_SUBMISSIONS` and roll back.
3. Insert score `0` for every APPROVED student with neither submission nor
   grade.
4. Set the assignment to `Graded`; a Published assignment is not exposed as
   manually Closed first.
5. Upsert each APPROVED student's transcript using the rounded average across
   the course's Graded assignments.
6. Insert one grade-publication notification per affected student.

If the current term is CLOSED, grade publication is locked and the request
returns `409 TERM_CLOSED`.

Successful response (`200`):

```json
{
  "data": {
    "assignmentId": 1,
    "status": "Graded",
    "zeroed": 1,
    "transcripts": [
      {
        "studentId": 12,
        "courseGrade": 85.50
      }
    ]
  }
}
```

`courseGrade` is a JSON number rounded to two decimals; the stored transcript
value is DECIMAL(5,2). The notification message is:

```text
<COURSE_CODE>: grades for "<TITLE>" were published. Course grade: <x>
```

Errors: `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`,
`409 INVALID_STATE_TRANSITION`, `409 UNGRADED_SUBMISSIONS`, `409 TERM_CLOSED`.

## 7. Notification Module

The Notification module allows authenticated users to view and manage their
own notifications. E-mail notifications are planned for Sprint 2 (US-16,
SCRUM-65); the MVP has in-app notifications only.

Notification events are: assignment published, grades published, and term
closed (official transcript ready).

### 7.1 List Notifications

Endpoint: `GET /api/notifications`  
Role: Authenticated users

Request: No request body.

Successful response (`200`), newest first:

```json
{
  "data": {
    "notifications": [
      {
        "id": 1,
        "message": "SENG330: grades for \"Database Assignment\" were published. Course grade: 85.50",
        "isRead": false,
        "createdAt": "2026-12-15T10:00:00.000Z"
      }
    ],
    "unreadCount": 1
  }
}
```

Errors: `401 UNAUTHENTICATED`.

### 7.2 Mark Notification as Read

Endpoint: `PATCH /api/notifications/:id/read`  
Role: Authenticated users, own notification only

Request: No request body.

Successful response (`200`):

```json
{
  "data": {
    "id": 1,
    "isRead": true
  }
}
```

Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`,
`404 NOT_FOUND`.

### 7.3 List Users

Endpoint: `GET /api/admin/users?role=PROFESSOR|STUDENT`  
Role: ADMIN

The optional `role` query parameter accepts `PROFESSOR` or `STUDENT`.
The parameter is required; a missing or invalid value returns
`400 VALIDATION_ERROR`.

Request: `GET /api/admin/users?role=STUDENT`; no request body.

Successful response (`200`):

```json
{
  "data": [
    {
      "id": 1,
      "name": "Demo Student",
      "email": "student@kronos.local",
      "role": "STUDENT",
      "studentNo": "20260001"
    }
  ]
}
```

Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`.

## 8. Integration Rules

OBS and LMS use the same PostgreSQL database, but each module is responsible
for its own data. A module must not directly modify another module's tables.

### 8.1 OBS to LMS

When LMS needs to verify whether a student has access to a course, it calls
the OBS service function:

```text
isEnrolled(studentId, courseId)
```

This function returns `true` only when the student's enrollment status is
`APPROVED`. LMS does not maintain a separate enrollment table. The assigned
professor is authorized by course ownership. ADMIN is not authorized for LMS.

### 8.2 LMS to OBS

When grades are published and an assignment reaches `Graded`, the integration
service updates the live Transcript Scenario in the same transaction as grade
publication. It inserts automatic zero grades for APPROVED non-submitters,
sets the assignment to `Graded`, calculates the rounded equal-weight course
average, upserts `obs_transcripts`, and creates grade-publication
notifications. If any submitted work is ungraded, the transaction rolls
back with `409 UNGRADED_SUBMISSIONS` and no state changes.

Only the integration service writes to the Transcript Scenario table.

When the ADMIN closes the term, OBS copies each approved enrollment's
Transcript Scenario value into the official Transcript, together with a
snapshot of the course code and name. The official Transcript and one
term-close notification per affected student are created in the same
transaction. The official Transcript is the record returned after the term is
closed; while the term is OPEN, the official Transcript response has no rows.

The US-11 (SCRUM-34) contract rules in section 5.8, including the SCRUM-42
decisions, apply here. At publication, the
automatic-zero behavior is:

| Student | Graded assignment scores at publication | Course grade |
|---|---|---:|
| X | A1 = 80, A2 = 90 | (80 + 90) / 2 = 85.00 |
| Y | A1 = 70, A2 = automatic 0 because no submission | (70 + 0) / 2 = 35.00 |
| Z | A1 = automatic 0, A2 = automatic 0 because no submissions | (0 + 0) / 2 = 0.00, not `N/A` |

`N/A` applies only when the course has no `Graded` assignment.

## 9. Authorization Summary

The following table summarizes access permissions for the main endpoint
groups.

| Endpoint Group | STUDENT | PROFESSOR | ADMIN |
|---|---|---|---|
| Login | Yes | Yes | Yes |
| Mock SSO routes (`MOCK_SSO=true`) | Yes | Yes | Yes |
| Current user | Yes | Yes | Yes |
| Current term | Yes | Yes | Yes |
| List OBS courses | Yes | Yes | Yes |
| Create courses | No | No | Yes |
| Enrollment | Request | No | Direct enrollment |
| Enrollment approval/deletion | No | No | Yes |
| Close current term | No | No | Yes |
| Own Transcript Scenario | Yes | No | No |
| Own official Transcript | Yes | No | No |
| LMS courses | Approved courses | Assigned courses | No |
| Course materials | Read approved courses | Manage own courses | No |
| Assignments | Read approved courses | Manage own courses | No |
| Submissions | Submit/download own work | Download own-course submissions | No |
| Roster | No | Own assignments | No |
| Grades | Own published grade only (`/grades/me`) | Manage own courses | No |
| Notifications | Own notifications | Own notifications | Own notifications |
| Admin users list | No | No | Yes |

All role and ownership checks are enforced by the backend.

## 10. File Handling

Files are stored on the backend server under the `uploads/` directory using
UUID-based filenames. The database stores file metadata rather than file
contents. Internal storage metadata includes `originalName`, `storedName`,
`mimeType`, `sizeBytes` and `uploadedAt`; `storedName` is not exposed in API
responses.

Assignment submissions and course-material files accept PDF only; LINK
materials remain supported. The `.pdf` extension and `application/pdf` MIME
type are both checked. Any other file type returns `415 UNSUPPORTED_FILE_TYPE`.
The MVP accepts PDF only. Selecting allowed file types per material/assignment
is a future feature. ZIP will not be accepted because archives cannot be
content-checked safely (security risk).
The maximum file size is 10 MB, and an empty file returns
`400 VALIDATION_ERROR`. Downloads require authorization and enrollment or
course-ownership verification. The upload directory must not be exposed as a
public static directory.

## 11. Out of Scope for the MVP

- Course sections (planned for Sprint 2).
- Letter grades.
- Per-assignment weights.
- User CRUD.
- Refresh tokens.
- Real SSO.
- Multiple terms.
- Reopening a term.
- Selecting allowed file types per material or assignment.

## 12. Change Control and Approval

This API contract is based on Kronos Technical Design v3.1. Any proposed
change to an endpoint, request field, response field, database table or
business rule must first be discussed in SCRUM-21. Both backend and frontend
developers must review and approve contract changes before adoption.
This contract is authoritative: all system behavior must follow these rules.

Backend Developer: Hatice Nisa Güngör  
Frontend Developer: Senanur Helvacı  
Current Status: Draft - Pending backend (Hatice Nisa Güngör) and frontend (Senanur Helvacı) approval  
Related Jira issue: SCRUM-21 - Agree DB schema and API contract.
