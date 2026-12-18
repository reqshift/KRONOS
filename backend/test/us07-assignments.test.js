import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { as, closePool, resetDb, tokenFor } from './helpers.js';
import { pool } from '../src/db.js';

let admin; let professor; let otherProfessor; let student; let otherStudent;

before(async () => {
  await resetDb();
  admin = as(await tokenFor('admin@kronos.local'));
  professor = as(await tokenFor('professor@kronos.local'));
  otherProfessor = as(await tokenFor('kerem@kronos.local'));
  student = as(await tokenFor('student@kronos.local'));
  otherStudent = as(await tokenFor('duru@kronos.local'));
});

after(closePool);

test('LMS excludes ADMIN and returns role-specific course lists', async () => {
  assert.equal((await admin.get('/api/lms/courses')).status, 403);
  const professorCourses = await professor.get('/api/lms/courses');
  assert.equal(professorCourses.status, 200);
  assert.ok(professorCourses.body.data.every((course) => course.professorId === 2));
  const studentCourses = await student.get('/api/lms/courses');
  assert.equal(studentCourses.status, 200);
  assert.ok(studentCourses.body.data.some((course) => course.id === 1));
  assert.equal((await otherStudent.get('/api/lms/courses/1/assignments')).status, 403);
  assert.equal((await otherProfessor.get('/api/lms/courses/1/assignments')).status, 403);
  assert.equal((await professor.get('/api/lms/courses/99999/assignments')).status, 404);
});

test('professors create drafts, students cannot see drafts, and publishing validates state', async () => {
  const created = await professor.post('/api/lms/courses/1/assignments').send({
    title: 'Release planning', description: 'Plan the release.', deadline: '2030-01-01T00:00:00Z',
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.data.status, 'Draft');
  assert.equal(created.body.data.title, 'Release planning');

  const id = created.body.data.id;
  assert.ok((await professor.get('/api/lms/courses/1/assignments')).body.data.some((row) => row.id === id));
  assert.equal((await student.get('/api/lms/courses/1/assignments')).body.data.some((row) => row.id === id), false);
  assert.equal((await student.get(`/api/lms/assignments/${id}`)).status, 404);
  assert.equal((await otherProfessor.get(`/api/lms/assignments/${id}`)).status, 403);

  const invalidStatus = await professor.patch(`/api/lms/assignments/${id}/status`).send({ status: 'Closed' });
  assert.equal(invalidStatus.status, 409);
  assert.equal(invalidStatus.body.error.code, 'INVALID_STATE_TRANSITION');
  assert.equal(invalidStatus.body.error.details[0].currentStatus, 'Draft');
  assert.equal((await professor.get(`/api/lms/assignments/${id}`)).body.data.status, 'Draft');

  const published = await professor.patch(`/api/lms/assignments/${id}/status`).send({ status: 'Published' });
  assert.equal(published.status, 200);
  assert.equal(published.body.data.status, 'Published');
  assert.equal((await student.get(`/api/lms/assignments/${id}`)).status, 200);

  const skippedClose = await professor.patch(`/api/lms/assignments/${id}/status`).send({ status: 'Closed' });
  assert.equal(skippedClose.status, 409);
  assert.equal(skippedClose.body.error.details[0].currentStatus, 'Published');
  assert.equal((await professor.get(`/api/lms/assignments/${id}`)).body.data.status, 'Published');

  const second = await professor.post('/api/lms/courses/1/assignments').send({ title: 'Second', deadline: '2030-01-01T00:00:00Z' });
  const repeated = await professor.patch(`/api/lms/assignments/${second.body.data.id}/status`).send({ status: 'Published' });
  assert.equal(repeated.status, 200);
  const alreadyPublished = await professor.patch(`/api/lms/assignments/${second.body.data.id}/status`).send({ status: 'Published' });
  assert.equal(alreadyPublished.status, 409);
  assert.equal(alreadyPublished.body.error.details[0].currentStatus, 'Published');
});

test('expired published assignments close automatically and cannot be reopened', async () => {
  const created = await professor.post('/api/lms/courses/1/assignments').send({
    title: 'Deadline closure', deadline: '2030-01-01T00:00:00Z',
  });
  const id = created.body.data.id;
  assert.equal((await professor.patch(`/api/lms/assignments/${id}/status`).send({ status: 'Published' })).status, 200);
  await pool.query("UPDATE lms_assignments SET deadline = CURRENT_TIMESTAMP - INTERVAL '1 minute' WHERE id = $1", [id]);

  const listed = await professor.get('/api/lms/courses/1/assignments');
  assert.equal(listed.body.data.find((assignment) => assignment.id === id).status, 'Closed');
  const reopened = await professor.patch(`/api/lms/assignments/${id}/status`).send({ status: 'Published' });
  assert.equal(reopened.status, 409);
  assert.equal(reopened.body.error.code, 'INVALID_STATE_TRANSITION');
  assert.equal(reopened.body.error.details[0].currentStatus, 'Closed');
  assert.equal((await professor.get(`/api/lms/assignments/${id}`)).body.data.status, 'Closed');
});

test('closed and graded assignments reject invalid status changes without mutation', async () => {
  const reopenClosed = await professor.patch('/api/lms/assignments/6/status').send({ status: 'Published' });
  assert.equal(reopenClosed.status, 409);
  assert.equal(reopenClosed.body.error.details[0].currentStatus, 'Closed');
  assert.equal((await professor.get('/api/lms/assignments/6')).body.data.status, 'Closed');

  const republishGraded = await professor.patch('/api/lms/assignments/1/status').send({ status: 'Published' });
  assert.equal(republishGraded.status, 409);
  assert.equal(republishGraded.body.error.details[0].currentStatus, 'Graded');
  assert.equal((await professor.get('/api/lms/assignments/1')).body.data.status, 'Graded');
});

test('assignment input and publish deadline validation use the contract errors', async () => {
  assert.equal((await professor.post('/api/lms/courses/1/assignments').send({})).status, 400);
  const long = await professor.post('/api/lms/courses/1/assignments').send({ title: 'x'.repeat(151), deadline: '2030-01-01T00:00:00Z' });
  assert.equal(long.status, 400);
  const malformed = await professor.post('/api/lms/courses/1/assignments').send({ title: 'Bad date', deadline: 'tomorrow' });
  assert.equal(malformed.status, 400);
  const missingDeadline = await professor.post('/api/lms/courses/1/assignments').send({ title: 'No deadline' });
  assert.equal(missingDeadline.status, 400);
  const past = await professor.post('/api/lms/courses/1/assignments').send({ title: 'Past', deadline: '2020-01-01T00:00:00Z' });
  const pastPublish = await professor.patch(`/api/lms/assignments/${past.body.data.id}/status`).send({ status: 'Published' });
  assert.equal(pastPublish.status, 400);
  assert.equal(pastPublish.body.error.code, 'VALIDATION_ERROR');
});
