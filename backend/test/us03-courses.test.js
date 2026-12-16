import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { as, closePool, resetDb, tokenFor } from './helpers.js';

let admin; let professor; let student;
before(async () => {
  await resetDb();
  admin = as(await tokenFor('admin@kronos.local'));
  professor = as(await tokenFor('professor@kronos.local'));
  student = as(await tokenFor('student@kronos.local'));
});
after(closePool);

const body = { code: 'NEW101', name: 'New Course', professorId: 2, schedules: [{ dayOfWeek: 6, startTime: '09:00', endTime: '10:00' }] };

test('catalog is open to every signed-in role, with sessions and professor name', async () => {
  for (const who of [admin, professor, student]) {
    const r = await who.get('/api/obs/courses');
    assert.equal(r.status, 200);
    assert.ok(r.body.data.length > 0);
    assert.ok(Array.isArray(r.body.data[0].schedules));
    assert.ok(r.body.data[0].professorName);
  }
  const mine = await professor.get('/api/obs/courses?mine=1');
  assert.ok(mine.body.data.length > 0);
  assert.ok(mine.body.data.every((c) => c.professorId === 2));
});

test('only ADMIN creates a course; course and sessions are saved together', async () => {
  assert.equal((await student.post('/api/obs/courses').send(body)).status, 403);
  assert.equal((await professor.post('/api/obs/courses').send(body)).status, 403);
  const created = await admin.post('/api/obs/courses').send({ ...body, schedules: [...body.schedules, { dayOfWeek: 3, startTime: '13:00', endTime: '14:30' }] });
  assert.equal(created.status, 201);
  assert.equal(created.body.data.code, 'NEW101');
  assert.equal(created.body.data.schedules.length, 2);
  const listed = (await admin.get('/api/obs/courses')).body.data.find((c) => c.code === 'NEW101');
  assert.equal(listed.schedules.length, 2);
});

test('validation: missing fields, end <= start, non-professor, duplicate code', async () => {
  const empty = await admin.post('/api/obs/courses').send({});
  assert.equal(empty.status, 400);
  const fields = empty.body.error.details.map((d) => d.field);
  for (const f of ['code', 'name', 'professorId', 'schedules']) assert.ok(fields.includes(f), f);
  const badTime = await admin.post('/api/obs/courses').send({ ...body, code: 'BADTIME', schedules: [{ dayOfWeek: 1, startTime: '10:00', endTime: '10:00' }] });
  assert.equal(badTime.status, 400);
  assert.equal(badTime.body.error.details[0].field, 'schedules[0].endTime');
  const notProfessor = await admin.post('/api/obs/courses').send({ ...body, code: 'BADPROF', professorId: 5 });
  assert.equal(notProfessor.status, 400);
  assert.equal((await admin.get('/api/obs/courses')).body.data.some((c) => c.code === 'BADPROF'), false);
  const duplicate = await admin.post('/api/obs/courses').send({ ...body, code: 'SENG330' });
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.body.error.code, 'DUPLICATE_COURSE_CODE');
});

test('admin users list requires a role filter (for the professor picker)', async () => {
  const professors = await admin.get('/api/admin/users?role=PROFESSOR');
  assert.equal(professors.status, 200);
  assert.ok(professors.body.data.every((u) => u.role === 'PROFESSOR'));
  assert.equal((await admin.get('/api/admin/users')).status, 400);
  assert.equal((await admin.get('/api/admin/users?role=ADMIN')).status, 400);
  assert.equal((await professor.get('/api/admin/users?role=PROFESSOR')).status, 403);
});

test('requests without a token are rejected', async () => {
  const request = (await import('supertest')).default;
  const { app } = await import('./helpers.js');
  assert.equal((await request(app).get('/api/obs/courses')).status, 401);
});
