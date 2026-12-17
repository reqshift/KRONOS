import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { unlink } from 'node:fs/promises';
import path from 'node:path';
import { as, closePool, resetDb, tokenFor } from './helpers.js';
import { config } from '../src/config.js';
import { pool } from '../src/db.js';

let professor;
let student;
let materialId;
let storedName;
const courseId = 6;
const studentId = 9;
const pdf = Buffer.from('%PDF-1.4\nSCRUM-28 enrollment access test\n%%EOF\n');

before(async () => {
  await resetDb();
  professor = as(await tokenFor('derya@kronos.local'));
  student = as(await tokenFor('ipek@kronos.local'));
});

after(async () => {
  try {
    if (storedName) await unlink(path.resolve(config.uploadDir, storedName)).catch(() => {});
  } finally { await closePool(); }
});

test('course and material access updates immediately with enrollment status changes', async () => {
  const created = await professor.post(`/api/lms/courses/${courseId}/materials`)
    .field('title', 'SCRUM-28 access sample')
    .attach('file', pdf, { filename: 'access-sample.pdf', contentType: 'application/pdf' });
  assert.equal(created.status, 201);
  materialId = created.body.data.id;
  const saved = await pool.query('SELECT stored_name FROM lms_course_materials WHERE id = $1', [materialId]);
  storedName = saved.rows[0].stored_name;

  await pool.query("UPDATE obs_enrollments SET status = 'PENDING' WHERE student_id = $1 AND course_id = $2", [studentId, courseId]);
  let courses = await student.get('/api/lms/courses');
  assert.equal(courses.status, 200);
  assert.equal(courses.body.data.some((course) => course.id === courseId), false);
  assert.equal((await student.get(`/api/lms/courses/${courseId}/materials`)).status, 403);
  assert.equal((await student.get(`/api/lms/materials/${materialId}/download`)).status, 403);

  await pool.query("UPDATE obs_enrollments SET status = 'APPROVED' WHERE student_id = $1 AND course_id = $2", [studentId, courseId]);
  courses = await student.get('/api/lms/courses');
  assert.ok(courses.body.data.some((course) => course.id === courseId));
  const materials = await student.get(`/api/lms/courses/${courseId}/materials`);
  assert.equal(materials.status, 200);
  assert.ok(materials.body.data.some((material) => material.id === materialId));
  const download = await student.get(`/api/lms/materials/${materialId}/download`);
  assert.equal(download.status, 200);
  assert.deepEqual(download.body, pdf);

  await pool.query("UPDATE obs_enrollments SET status = 'REJECTED' WHERE student_id = $1 AND course_id = $2", [studentId, courseId]);
  courses = await student.get('/api/lms/courses');
  assert.equal(courses.body.data.some((course) => course.id === courseId), false);
  assert.equal((await student.get(`/api/lms/courses/${courseId}/materials`)).status, 403);
  assert.equal((await student.get(`/api/lms/materials/${materialId}/download`)).status, 403);

  await pool.query('DELETE FROM obs_enrollments WHERE student_id = $1 AND course_id = $2', [studentId, courseId]);
  courses = await student.get('/api/lms/courses');
  assert.equal(courses.body.data.some((course) => course.id === courseId), false);
  assert.equal((await student.get(`/api/lms/courses/${courseId}/materials`)).status, 403);
  assert.equal((await student.get(`/api/lms/materials/${materialId}/download`)).status, 403);
});
