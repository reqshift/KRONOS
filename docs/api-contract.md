KRONOS - API Contract
Project: KRONOS (Integrated OBS and LMS Web Application)
Course: SENG 330 - Software Project Management
Version: 1.0 - Draft
Reference: Kronos Technical Design v3.1 (14 December 2026)
Status: Pending frontend and team approval
Backend: Node.js + Express
Database: PostgreSQL 18
1. API Overview
KRONOS provides a RESTful API that integrates the Student Information System (OBS) and Learning Management System (LMS).
The backend follows a modular monolith architecture. Authentication, OBS, LMS, integration and notification functionalities are organized into separate modules.
The API base URL for local development is:
```text

http://localhost:3000/api

```
All endpoints are prefixed with `/api`.
Requests and responses use JSON unless the operation involves file uploads or downloads. Field names follow camelCase notation, and date and time values use the ISO 8601 UTC format. Authentication is handled through Bearer JWT tokens, which expire after eight hours.
Authenticated requests must include the following header:
```http

Authorization: Bearer <token>

```
2. Standard Response Format
All successful API responses use a common `data` envelope.
Example:
```json

{

   "data": {

     "id": 1,

     "name": "Software Project Management"

   }

}

```
Errors follow the same structure throughout the application, using an `error` envelope.
```json

{

   "error": {

     "code": "VALIDATION_ERROR",

     "message": "The provided data is invalid.",

     "details": []

   }

}

```
The `details` array contains field-level validation errors or other relevant information. For example, an invalid grade entry can identify the student and the field that caused the error.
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
3. HTTP Status Codes
The API uses standard HTTP status codes to indicate the result of each request.
| Status | Error Code | Description |
|---|---|---|
| 200 | - | Successful request |
| 201 | - | Resource created |
| 400 | VALIDATION_ERROR | Missing or invalid fields |
| 401 | UNAUTHENTICATED | Missing, invalid or expired token |
| 403 | FORBIDDEN | Insufficient role or ownership |
| 404 | NOT_FOUND | Resource not found |
| 409 | SCHEDULE_CONFLICT | Course schedule conflict |
| 409 | ALREADY_ENROLLED | Duplicate enrollment |
| 409 | DUPLICATE_COURSE_CODE | Course code already exists |
| 409 | INVALID_STATE_TRANSITION | Invalid assignment state change |
| 409 | DEADLINE_PASSED | Submission deadline has passed |
| 413 | FILE_TOO_LARGE | File exceeds the size limit |
| 415 | UNSUPPORTED_FILE_TYPE | Unsupported file type |
| 500 | INTERNAL_ERROR | Unexpected server error |
4. Authentication Module
Authentication is handled through a mock Identity Provider (IdP) service inside the authentication module.
The mock IdP authenticates seeded users. After successful authentication, the Kronos backend issues its own JWT. This approach is used for the MVP; real Microsoft Entra ID, E-Devlet integration and multi-factor authentication are not included.
4.1 Login
Endpoint: `POST /api/auth/login`
Access: Public
Request:
```json

{

   "email": "student@kronos.local",

   "password": "example-password"

}

```
Successful response:
```json

{

   "data": {

     "token": "jwt-token",

     "user": {

       "id": 1,

       "name": "Demo Student",

       "role": "STUDENT"

     }

   }

}

```
Passwords are stored using bcrypt hashes. Failed login attempts are rate-limited. The JWT contains `sub` (user ID) and `role` claims, has an eight-hour expiration time, and uses a secret stored in `.env`.
4.2 Get Current User
Endpoint: `GET /api/auth/me`
Access: Authenticated users
Returns the information of the currently authenticated user.
Successful response:
```json

{

   "data": {

     "id": 1,

     "name": "Demo Student",

     "email": "student@kronos.local",

     "role": "STUDENT"

   }

}

```
5. OBS Module
The OBS module is responsible for course information, schedules, enrollments and student transcripts.
5.1 List Courses
Endpoint: `GET /api/obs/courses`
Access: Pending PO decision at Sprint Planning
The decision whether this endpoint is available without authentication
or only to authenticated users will be confirmed with the PO during
Sprint Planning.
Returns the available courses.
Successful response:
```json

{

   "data": [

     {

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

   ]

}

```
5.2 Create Course
Endpoint: `POST /api/obs/courses`
Access: ADMIN
Creates a course together with its schedule information.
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
Successful response:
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
At least one schedule session is required. The course and its schedule records must be created within the same database transaction. The assigned professor must have the `PROFESSOR` role. Editing an existing course schedule is outside the MVP scope.
5.3 Create Enrollment
Endpoint: `POST /api/obs/enrollments`
Access: ADMIN or STUDENT
The enrollment process supports two different flows.
When an ADMIN creates an enrollment, the request body includes the `studentId`:
```json

{

   "studentId": 1,

   "courseId": 1

}

```
An admin-created enrollment is immediately assigned the `APPROVED` status.
When a STUDENT requests enrollment, the student ID is obtained from the JWT and must not be included in the request body:
```json

{

   "courseId": 1

}

```
Student-created enrollment requests receive the `PENDING` status.
Successful response:
```json

{

   "data": {

     "id": 1,

     "studentId": 1,

     "courseId": 1,

     "status": "PENDING"

   }

}

```
Duplicate enrollment for the same student and course is not allowed. The unique constraint applies regardless of enrollment status.
Schedule conflict checks include both `APPROVED` and `PENDING` enrollments. If a conflict is found, the request is rejected with HTTP 409 and the `SCHEDULE_CONFLICT` error code.
Rejected enrollments cannot be requested again in the MVP. LMS access is granted only when the enrollment status is `APPROVED`.
5.4 List Pending Enrollments
Endpoint: `GET /api/obs/enrollments?status=PENDING`
Access: ADMIN
Returns enrollment requests that are waiting for administrative approval.
5.5 Approve or Reject Enrollment
Endpoint: `PATCH /api/obs/enrollments/:id`
Access: ADMIN
The administrator can approve or reject a pending enrollment request.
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
Successful response:
```json

{

   "data": {

     "id": 1,

     "studentId": 1,

     "courseId": 1,

     "status": "APPROVED"

   }

}

```
Only pending enrollments can be processed. Schedule conflicts must be checked again during approval. Conflict verification and approval must run in the same transaction. Row locking is used to prevent conflicting concurrent approvals.
These enrollment request and approval endpoints implement US-15, which is classified as a Should-level feature.
5.6 Get Student Transcript
Endpoint: `GET /api/obs/students/me/transcript`
Access: STUDENT
Returns the transcript of the authenticated student.
Successful response:
```json

{

   "data": [

     {

       "enrollmentId": 1,

       "courseId": 1,

       "courseCode": "SENG330",

       "courseName": "Software Project Management",

       "courseGrade": 85.50,

       "source": "LMS",

       "updatedAt": "2026-12-15T10:00:00Z"

     }

   ]

}

```
Students can access only their own transcripts. Transcript records are maintained by the integration service; there is no endpoint for manually entering transcript grades.
The course grade is calculated as the equal-weight arithmetic average of assignments that have reached the `Graded` state. Per-assignment weighting is outside the MVP scope (Future / E10 / SCRUM-14). Transcript grades are updated when assignment grades are published and the assignment reaches that state. If no assignments have reached `Graded`, the transcript displays `N/A` for the course grade.
6. LMS Module
The LMS module handles course materials, assignments, submissions and grades. Access to course resources depends on the student's enrollment status in OBS.
6.1 List Accessible Courses
Endpoint: `GET /api/lms/courses`
Access: STUDENT, PROFESSOR
Returns courses available to the authenticated user.
Students can see courses for which they have an `APPROVED` enrollment. Professors can see their assigned courses. Enrollment verification is performed through the OBS service.
6.2 List Course Materials
Endpoint: `GET /api/lms/courses/:id/materials`
Access: APPROVED students and the assigned professor
Returns the materials belonging to the selected course.
6.3 Upload Course Material
Endpoint: `POST /api/lms/courses/:id/materials`
Access: Assigned PROFESSOR
Professors can upload course materials or add an external link.
Accepted material types are PDF, PPTX, DOCX and ZIP files, or external links.
The maximum file size is 10 MB.
For file uploads, the request content type is multipart/form-data and
the uploaded file must be sent in the "file" field. The backend validates
both the file extension and MIME type.
For external links, send a JSON request containing the title and
externalUrl fields. No file is uploaded.
Successful file upload response:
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
    "uploadedAt": "2026-12-15T10:00:00Z"
  }
}
```
Files are stored in the backend `uploads/` directory, while the database stores only their metadata.
6.4 Download Course Material
Endpoint: `GET /api/lms/materials/:id/download`
Access: APPROVED students and the assigned professor
The backend checks the user's course access before allowing the download. Files are not served through a public static directory.
6.5 List Course Assignments
Endpoint: `GET /api/lms/courses/:id/assignments`
Access: APPROVED students and the assigned professor
Students can see assignments in the `Published` state and later states. Professors can also access assignments in the `Draft` state.
6.6 Get Assignment Details
Endpoint: `GET /api/lms/assignments/:id`
Access: APPROVED students and the assigned professor
Returns the details and current state of a specific assignment.
6.7 Create Assignment
Endpoint: `POST /api/lms/courses/:id/assignments`
Access: Assigned PROFESSOR
Creates a new assignment for the selected course.
Request:
```json

{

   "title": "Database Assignment",

   "description": "Design a relational database.",

   "deadline": "2026-12-20T20:00:00Z"

}

```
Successful response:
```json

{

   "data": {

     "id": 1,

     "courseId": 1,

     "title": "Database Assignment",

     "description": "Design a relational database.",

     "deadline": "2026-12-20T20:00:00Z",

     "status": "Draft"

   }

}

```
6.8 Update Assignment Status
Endpoint: `PATCH /api/lms/assignments/:id/status`
Access: Assigned PROFESSOR
Updates the state of an assignment.
Request:
```json

{

   "status": "Published"

}

```
The assignment follows this state sequence:
```text

Draft -> Published -> Closed -> Graded

```
Invalid state transitions return HTTP 409.
A `Published` assignment automatically moves to `Closed` when its deadline passes. Closing the assignment prevents new submissions, but previously submitted work can still be graded while the assignment is `Published` or `Closed`.
Students who did not submit can receive a grade of zero only after the assignment is `Closed`. Publishing grades moves the assignment to `Graded`.
6.9 Submit Assignment
Endpoint: `POST /api/lms/assignments/:id/submissions`
Access: STUDENT with APPROVED enrollment
Students can submit PDF or ZIP files. The maximum file size is 10 MB.
The request content type is multipart/form-data, and the uploaded
file must be sent in the "file" field.
Successful response:
```json
{
  "data": {
    "id": 25,
    "assignmentId": 1,
    "originalName": "assignment.zip",
    "mimeType": "application/zip",
    "sizeBytes": 512000,
    "submittedAt": "2026-12-15T10:00:00Z"
  }
}
```
Submission is allowed only while the assignment is `Published` and before its deadline. Students can replace an earlier submission before the deadline. The previous file is replaced by the new one.
The backend validates both the file extension and MIME type. Unsupported files return HTTP 415, while files exceeding the size limit return HTTP 413. The student's identity is obtained from the JWT.
6.10 List Grades
Endpoint: `GET /api/lms/assignments/:id/grades`
Access: Assigned PROFESSOR
Returns the grade list for the selected assignment.
6.11 Get Own Published Grade
Endpoint: `GET /api/lms/assignments/:id/grades/me`
Access: STUDENT with APPROVED enrollment
Returns only the authenticated student's own grade for the selected
assignment. The student ID is obtained from the JWT and must not be
supplied by the client.
The grade is visible only after the assignment reaches the `Graded`
state. Before publication, the endpoint must not expose the grade.
Successful response (HTTP 200):
```json
{
  "data": {
    "assignmentId": 1,
    "studentId": 12,
    "score": 85,
    "gradedAt": "2026-12-15T10:00:00Z"
  }
}
```
6.12 Submit Grades in Bulk
Endpoint: `PUT /api/lms/assignments/:id/grades`
Access: Assigned PROFESSOR
Allows a professor to submit grades for multiple students in one request.
Request:
```json

{

   "grades": [

     {

       "studentId": 1,

       "score": 85

     },

     {

       "studentId": 2,

       "score": 90

     }

   ]

}

```
Successful response:
```json

{

   "data": {

     "assignmentId": 1,

     "grades": [

       {

         "studentId": 1,

         "score": 85

       },

       {

         "studentId": 2,

         "score": 90

       }

     ]

   }

}

```
Scores must be integers between 0 and 100. Grades are stored independently from submission records, allowing students who did not submit to receive zero after the assignment is `Closed`.
Bulk grade submission is handled as a single database transaction. If any row is invalid, the entire operation is rolled back and the invalid rows are identified in the error response.
Saving grades does not update the transcript. Transcript integration takes place when grades are published and the assignment reaches the `Graded` state.
7. Notification Module
The Notification module allows authenticated users to view and manage their own notifications.
7.1 List Notifications
Endpoint: `GET /api/notifications`
Access: Authenticated users
Returns notifications belonging to the authenticated user.
Successful response:
```json

{

   "data": [

     {

       "id": 1,

       "message": "Your course transcript has been updated.",

       "isRead": false,

       "createdAt": "2026-12-15T10:00:00Z"

     }

   ]

}

```
7.2 Mark Notification as Read
Endpoint: `PATCH /api/notifications/:id/read`
Access: Authenticated users
Marks the selected notification as read.
Successful response:
```json

{

   "data": {

     "id": 1,

     "isRead": true

   }

}

```
Users can update only their own notifications.
8. Integration Rules
OBS and LMS use the same PostgreSQL database, but each module is responsible for its own data. A module must not directly modify another module's tables.
8.1 OBS to LMS
When LMS needs to verify whether a student has access to a course, it calls the OBS service function:
```text

isEnrolled(studentId, courseId)

```
This function returns `true` only when the student's enrollment status is `APPROVED`. LMS does not maintain a separate enrollment table.
8.2 LMS to OBS
When grades are published and an assignment reaches the `Graded` state, the integration service handles the transcript update.
The service calculates the equal-weight arithmetic average of assignments in the `Graded` state, creates or updates the OBS transcript, and creates a notification for the student. These database operations run in one transaction so that a failure does not leave the transcript and notification in inconsistent states.
Only the integration service writes to the transcript table.
9. Authorization Summary
The following table summarizes access permissions for the main endpoint groups.
| Endpoint Group | STUDENT | PROFESSOR | ADMIN |
|---|---|---|---|
| Login | Yes | Yes | Yes |
| Current user | Yes | Yes | Yes |
| List courses | Pending PO decision | Pending PO decision | Pending PO decision |
| Create courses | No | No | Yes |
| Enrollment | Request | No | Direct enrollment |
| Enrollment approval | No | No | Yes |
| Own transcript | Yes | No | No |
| LMS courses | Approved courses | Assigned courses | Not specified |
| Course materials | Read | Manage own courses | Not specified |
| Assignments | Read | Manage own courses | Not specified |
| Submissions | Submit own work | No | No |
| Grades | Own published grade only (/grades/me) | Manage own courses | No |
| Notifications | Own notifications | Own notifications | Own notifications |
All role and ownership checks are enforced by the backend.
10. File Handling
Files are stored on the backend server under the `uploads/` directory using UUID-based filenames. The database stores file metadata rather than the file contents.
The stored metadata includes:
`originalName`
`storedName`
`mimeType`
`sizeBytes`
`uploadedAt`
Assignment submissions accept PDF and ZIP files. Course materials accept PDF, PPTX, DOCX and ZIP files, as well as external links.
The maximum file size is 10 MB. Downloads require authorization and enrollment verification. The upload directory must not be exposed as a public static directory.
11. Out of Scope
The following features are not included in the current MVP:
Real Microsoft Entra or E-Devlet SSO
Multi-factor authentication
Refresh tokens
Mobile application
External university integrations
Cloud file storage
Per-assignment weighted grading (Future scope, E10 / SCRUM-14)
Manual transcript grade entry
Course schedule editing
12. Change Control and Approval
This API contract is based on Kronos Technical Design v3.1.
Any proposed change to an endpoint, request field, response field, database table or business rule must first be discussed in SCRUM-21. Both backend and frontend developers must review and approve contract changes before implementation.
Backend Developer: Hatice Nisa Güngör
Frontend Developer: Senanur Helvacı
Current Status: Draft - Pending Frontend Review
Related Jira issue: SCRUM-21 - Agree DB schema and API contract.
