import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { as, closePool, resetDb, tokenFor } from './helpers.js';

let admin; let professor; let otherProfessor; let student; let baran; let otherStudent;

beforeEach(async () => {
  await resetDb();
  admin = as(await tokenFor('admin@kronos.local'));
  professor = as(await tokenFor('professor@kronos.local'));
  otherProfessor = as(await tokenFor('kerem@kronos.local'));
  student = as(await tokenFor('student@kronos.local'));
  baran = as(await tokenFor('baran@kronos.local'));
  otherStudent = as(await tokenFor('duru@kronos.local'));
});

after(closePool);

test('assignment roster is limited to the assigned professor and contains approved students', async () => {
  const roster = await professor.get('/api/lms/assignments/3/roster');
  assert.equal(roster.status, 200);
  assert.equal(roster.body.data.length, 6);
  assert.ok(roster.body.data.some((row) => row.studentId === 6 && row.submission?.originalName === 'final-proposal.pdf'));
  assert.ok(roster.body.data.every((row) => row.studentNo && row.name));
  assert.equal((await otherProfessor.get('/api/lms/assignments/3/roster')).status, 403);
  assert.equal((await student.get('/api/lms/assignments/3/roster')).status, 403);
  assert.equal((await admin.get('/api/lms/assignments/3/roster')).status, 403);
});

test('grade saves validate the whole batch and leave transcript values untouched before publication', async () => {
  const beforeTranscript = await student.get('/api/obs/students/me/transcript-scenario');
  const beforeNotifications = (await student.get('/api/notifications')).body.data.length;

  const rejected = await professor.put('/api/lms/assignments/3/grades').send({ grades: [
    { studentId: 6, score: 85.5 },
    { studentId: 7, score: 101 },
    { studentId: 99999, score: 80 },
  ] });
  assert.equal(rejected.status, 400);
  assert.equal(rejected.body.error.code, 'VALIDATION_ERROR');
  assert.equal(rejected.body.error.details.length, 3);
  assert.deepEqual((await professor.get('/api/lms/assignments/3/grades')).body.data, []);

  const unsubmitted = await professor.put('/api/lms/assignments/3/grades').send({ grades: [{ studentId: 5, score: 70 }] });
  assert.equal(unsubmitted.status, 400);
  assert.equal((await professor.get('/api/lms/assignments/3/grades')).body.data.length, 0);

  const unpublished = await professor.put('/api/lms/assignments/3/grades').send({ grades: [
    { studentId: 6, score: 80 }, { studentId: 7, score: 90 },
  ] });
  assert.equal(unpublished.status, 200);
  assert.deepEqual((await student.get('/api/obs/students/me/transcript-scenario')).body.data, beforeTranscript.body.data);
  assert.equal((await student.get('/api/lms/assignments/3/grades/me')).status, 200);
  assert.equal((await student.get('/api/lms/assignments/3/grades/me')).body.data, null);

  const blocked = await professor.post('/api/lms/assignments/3/publish-grades').send({});
  assert.equal(blocked.status, 409);
  assert.equal(blocked.body.error.code, 'UNGRADED_SUBMISSIONS');
  assert.equal((await professor.get('/api/lms/assignments/3')).body.data.status, 'Published');
  assert.equal((await student.get('/api/notifications')).body.data.length, beforeNotifications);
  assert.deepEqual((await student.get('/api/obs/students/me/transcript-scenario')).body.data, beforeTranscript.body.data);
});

test('publishing grades atomically updates transcript averages, zeroes non-submitters, and notifies students', async () => {
  const beforeTranscript = (await baran.get('/api/obs/students/me/transcript-scenario')).body.data;
  const beforeNotifications = (await baran.get('/api/notifications')).body.data.length;
  const saved = await professor.put('/api/lms/assignments/3/grades').send({ grades: [
    { studentId: 6, score: 80 }, { studentId: 7, score: 90 }, { studentId: 8, score: 100 },
  ] });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.data.grades.length, 3);

  const published = await professor.post('/api/lms/assignments/3/publish-grades').send({});
  assert.equal(published.status, 200);
  assert.equal(published.body.data.status, 'Graded');
  assert.equal(published.body.data.zeroed, 3);
  assert.ok(published.body.data.transcripts.some((row) => row.studentId === 6 && row.courseGrade === 85));
  assert.ok(published.body.data.transcripts.some((row) => row.studentId === 5 && row.courseGrade === 58.67));

  const afterTranscript = (await baran.get('/api/obs/students/me/transcript-scenario')).body.data;
  assert.notDeepEqual(afterTranscript, beforeTranscript);
  assert.equal(afterTranscript.find((row) => row.courseCode === 'SENG330').courseGrade, 85);
  assert.equal(afterTranscript.find((row) => row.courseCode === 'SENG341').courseGrade, null);
  assert.equal((await baran.get('/api/lms/assignments/3/grades/me')).body.data.score, 80);

  const notifications = (await baran.get('/api/notifications')).body.data;
  assert.equal(notifications.length, beforeNotifications + 1);
  assert.ok(notifications.some((row) => row.message === 'SENG330: grades for "Final Project Proposal" were published. Course grade: 85.00'));
  assert.equal((await student.put('/api/obs/students/me/transcript-scenario').send({ courseGrade: 99 })).status, 404);
  const republish = await professor.post('/api/lms/assignments/3/publish-grades').send({});
  assert.equal(republish.status, 409);
  assert.equal(republish.body.error.code, 'INVALID_STATE_TRANSITION');
  assert.equal(republish.body.error.details[0].currentStatus, 'Graded');
  assert.equal((await professor.get('/api/lms/assignments/3')).body.data.status, 'Graded');
});

test('closed assignments allow scores for non-submitters', async () => {
  const updateClosedAssignment = await professor.put('/api/lms/assignments/6/grades').send({ grades: [{ studentId: 5, score: 73 }] });
  assert.equal(updateClosedAssignment.status, 200);
});

test('grade operations reject Draft and Graded assignments without changing their state', async () => {
  const created = await professor.post('/api/lms/courses/1/assignments').send({
    title: 'Draft cannot be graded', deadline: '2030-01-01T00:00:00Z',
  });
  const id = created.body.data.id;
  const saved = await professor.put(`/api/lms/assignments/${id}/grades`).send({ grades: [{ studentId: 6, score: 80 }] });
  assert.equal(saved.status, 409);
  assert.equal(saved.body.error.code, 'INVALID_STATE_TRANSITION');
  assert.equal(saved.body.error.details[0].currentStatus, 'Draft');
  const published = await professor.post(`/api/lms/assignments/${id}/publish-grades`).send({});
  assert.equal(published.status, 409);
  assert.equal(published.body.error.details[0].currentStatus, 'Draft');
  assert.equal((await professor.get(`/api/lms/assignments/${id}`)).body.data.status, 'Draft');
  assert.deepEqual((await professor.get(`/api/lms/assignments/${id}/grades`)).body.data, []);

  const gradedSave = await professor.put('/api/lms/assignments/1/grades').send({ grades: [{ studentId: 6, score: 82 }] });
  assert.equal(gradedSave.status, 409);
  assert.equal(gradedSave.body.error.code, 'INVALID_STATE_TRANSITION');
  assert.equal(gradedSave.body.error.details[0].currentStatus, 'Graded');
  assert.equal((await professor.get('/api/lms/assignments/1')).body.data.status, 'Graded');
});
