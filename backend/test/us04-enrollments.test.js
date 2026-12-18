import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { as, closePool, resetDb, tokenFor } from './helpers.js';
import { pool } from '../src/db.js';

let admin; let professor; let student;

before(async () => {
  await resetDb();
  admin = as(await tokenFor('admin@kronos.local'));
  professor = as(await tokenFor('professor@kronos.local'));
  student = as(await tokenFor('student@kronos.local'));
});

after(closePool);

test('admin creates approved enrollments and students create pending requests', async () => {
  const response = await admin.post('/api/obs/enrollments').send({ studentId: 6, courseId: 3 });
  assert.equal(response.status, 201);
  assert.equal(response.body.data.status, 'APPROVED');
  assert.equal(response.body.data.courseCode, 'SENG315');
  const course = await pool.query(
    "INSERT INTO obs_courses (code, name, professor_id) VALUES ('REQ101', 'Request Test Course', 2) RETURNING id",
  );
  const request = await student.post('/api/obs/enrollments').send({ studentId: 6, courseId: course.rows[0].id });
  assert.equal(request.status, 201);
  assert.equal(request.body.data.status, 'PENDING');
  assert.equal(request.body.data.studentId, 5);
  const ownRequests = await student.get('/api/obs/enrollments/me');
  assert.equal(ownRequests.status, 200);
  assert.ok(ownRequests.body.data.some((item) => item.id === request.body.data.id && item.status === 'PENDING'));
  assert.equal((await professor.post('/api/obs/enrollments').send({ studentId: 7, courseId: 5 })).status, 403);
  const filtered = await admin.get('/api/obs/enrollments?status=APPROVED&studentId=6&courseId=3');
  assert.equal(filtered.status, 200);
  assert.equal(filtered.body.data.length, 1);
  assert.ok(filtered.body.data[0].schedules.length > 0);
  assert.equal((await admin.get('/api/obs/enrollments?status=NOPE')).status, 400);
});

test('duplicate and schedule conflict return their contract details', async () => {
  const duplicate = await admin.post('/api/obs/enrollments').send({ studentId: 5, courseId: 1 });
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.body.error.code, 'ALREADY_ENROLLED');
  const conflict = await admin.post('/api/obs/enrollments').send({ studentId: 5, courseId: 5 });
  assert.equal(conflict.status, 409);
  assert.equal(conflict.body.error.code, 'SCHEDULE_CONFLICT');
  assert.deepEqual(conflict.body.error.details, [{
    conflictingCourseName: 'Software Project Management',
    conflictingCourseCode: 'SENG330',
    dayOfWeek: 3,
    startTime: '10:00',
    endTime: '11:50',
  }]);
  assert.equal((await admin.post('/api/obs/enrollments').send({ studentId: 99999, courseId: 1 })).status, 400);
  assert.equal((await admin.post('/api/obs/enrollments').send({ studentId: 6, courseId: 99999 })).status, 404);
});

test('student schedule conflicts create no request; admin rejection stays final', async () => {
  await resetDb();
  const conflicting = await student.post('/api/obs/enrollments').send({ courseId: 5 });
  assert.equal(conflicting.status, 409);
  assert.equal(conflicting.body.error.code, 'SCHEDULE_CONFLICT');
  assert.equal(conflicting.body.error.details[0].conflictingCourseCode, 'SENG330');
  const afterConflict = await student.get('/api/obs/enrollments/me');
  assert.equal(afterConflict.body.data.some((item) => item.courseId === 5), false);

  const professorRow = await pool.query("SELECT id FROM users WHERE role = 'PROFESSOR' ORDER BY id LIMIT 1");
  const course = await pool.query(
    'INSERT INTO obs_courses (code, name, professor_id) VALUES ($1, $2, $3) RETURNING id',
    ['REQ102', 'Approval Recheck Course', professorRow.rows[0].id],
  );
  const request = await student.post('/api/obs/enrollments').send({ courseId: course.rows[0].id });
  assert.equal(request.status, 201);
  assert.equal(request.body.data.status, 'PENDING');

  await pool.query(
    "INSERT INTO obs_course_schedules (course_id, day_of_week, start_time, end_time) VALUES ($1, 3, '10:30', '11:30')",
    [course.rows[0].id],
  );
  const approval = await admin.patch(`/api/obs/enrollments/${request.body.data.id}`).send({ status: 'APPROVED' });
  assert.equal(approval.status, 409);
  assert.equal(approval.body.error.code, 'SCHEDULE_CONFLICT');
  const stillPending = await student.get('/api/obs/enrollments/me');
  assert.equal(stillPending.body.data.find((item) => item.id === request.body.data.id)?.status, 'PENDING');

  const rejection = await admin.patch(`/api/obs/enrollments/${request.body.data.id}`).send({ status: 'REJECTED' });
  assert.equal(rejection.status, 200);
  assert.equal(rejection.body.data.status, 'REJECTED');
  const approveAgain = await admin.patch(`/api/obs/enrollments/${request.body.data.id}`).send({ status: 'APPROVED' });
  assert.equal(approveAgain.status, 409);
  assert.equal(approveAgain.body.error.code, 'INVALID_STATE_TRANSITION');
});
test('advisory lock makes parallel conflicting enrollments deterministic', async () => {
  await resetDb();
  const firstCourse = await pool.query("INSERT INTO obs_courses (code, name, professor_id) VALUES ('LOCKA', 'Lock A', 2) RETURNING id");
  const secondCourse = await pool.query("INSERT INTO obs_courses (code, name, professor_id) VALUES ('LOCKB', 'Lock B', 2) RETURNING id");
  await pool.query("INSERT INTO obs_course_schedules (course_id, day_of_week, start_time, end_time) VALUES ($1, 3, '10:00', '11:00'), ($2, 3, '10:30', '11:30')", [firstCourse.rows[0].id, secondCourse.rows[0].id]);
  const responses = await Promise.all([
    admin.post('/api/obs/enrollments').send({ studentId: 12, courseId: firstCourse.rows[0].id }),
    admin.post('/api/obs/enrollments').send({ studentId: 12, courseId: secondCourse.rows[0].id }),
  ]);
  assert.equal(responses.filter((response) => response.status === 201).length, 1);
  assert.equal(responses.filter((response) => response.status === 409).length, 1);
  assert.equal(responses.find((response) => response.status === 409).body.error.code, 'SCHEDULE_CONFLICT');
});
