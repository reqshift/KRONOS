import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { unlink } from 'node:fs/promises';
import path from 'node:path';
import { as, closePool, resetDb, tokenFor } from './helpers.js';
import { config } from '../src/config.js';
import { pool } from '../src/db.js';

let admin; let professor; let otherProfessor; let student; let otherStudent;
const createdMaterialIds = [];

before(async () => {
  await resetDb();
  admin = as(await tokenFor('admin@kronos.local'));
  professor = as(await tokenFor('professor@kronos.local'));
  otherProfessor = as(await tokenFor('kerem@kronos.local'));
  student = as(await tokenFor('student@kronos.local'));
  otherStudent = as(await tokenFor('duru@kronos.local'));
});

after(async () => {
  try {
    if (createdMaterialIds.length) {
      const { rows } = await pool.query(
        'SELECT stored_name FROM lms_course_materials WHERE id = ANY($1::bigint[]) AND stored_name IS NOT NULL',
        [createdMaterialIds],
      );
      await Promise.all(rows.map((row) => unlink(path.resolve(config.uploadDir, row.stored_name)).catch(() => {})));
    }
  } finally { await closePool(); }
});

test('course materials are visible only to the assigned professor and approved students', async () => {
  assert.equal((await admin.get('/api/lms/courses/1/materials')).status, 403);
  assert.equal((await professor.get('/api/lms/courses/1/materials')).status, 200);
  assert.equal((await student.get('/api/lms/courses/1/materials')).status, 200);
  assert.equal((await otherProfessor.get('/api/lms/courses/1/materials')).status, 403);
  assert.equal((await otherStudent.get('/api/lms/courses/1/materials')).status, 403);
  assert.equal((await student.get('/api/lms/courses/99999/materials')).status, 404);
});

test('professors can publish a valid HTTP(S) link and students can see it', async () => {
  const created = await professor.post('/api/lms/courses/1/materials').send({
    title: '  Reference video  ', externalUrl: 'https://example.org/video?id=4',
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.data.title, 'Reference video');
  assert.equal(created.body.data.type, 'LINK');
  assert.equal(created.body.data.originalName, null);
  assert.equal(created.body.data.mimeType, null);
  assert.equal(created.body.data.sizeBytes, null);
  assert.equal(created.body.data.externalUrl, 'https://example.org/video?id=4');
  const listed = await student.get('/api/lms/courses/1/materials');
  assert.ok(listed.body.data.some((row) => row.id === created.body.data.id));
  assert.equal((await student.get(`/api/lms/materials/${created.body.data.id}/download`)).status, 404);
});

test('professor ownership is enforced for uploads', async () => {
  const response = await otherProfessor.post('/api/lms/courses/1/materials').send({
    title: 'Unauthorized', externalUrl: 'https://example.org/',
  });
  assert.equal(response.status, 403);
  assert.equal((await otherProfessor.get('/api/lms/courses/1/materials')).status, 403);
});

test('PDF materials are stored with private names and downloadable to approved students', async () => {
  const pdf = Buffer.from('%PDF-1.4\nSCRUM-29 sample\n%%EOF\n');
  const created = await professor.post('/api/lms/courses/1/materials')
    .field('title', 'Course notes')
    .attach('file', pdf, { filename: 'lecture-notes.pdf', contentType: 'application/pdf' });
  assert.equal(created.status, 201);
  const material = created.body.data;
  createdMaterialIds.push(material.id);
  assert.equal(material.title, 'Course notes');
  assert.equal(material.type, 'FILE');
  assert.equal(material.originalName, 'lecture-notes.pdf');
  assert.equal(material.mimeType, 'application/pdf');
  assert.equal(material.sizeBytes, pdf.length);
  assert.equal(Object.hasOwn(material, 'storedName'), false);

  const downloaded = await student.get(`/api/lms/materials/${material.id}/download`);
  assert.equal(downloaded.status, 200);
  assert.equal(downloaded.headers['content-type'], 'application/pdf');
  assert.deepEqual(downloaded.body, pdf);
  assert.equal((await otherProfessor.get(`/api/lms/materials/${material.id}/download`)).status, 403);
  assert.equal((await otherStudent.get(`/api/lms/materials/${material.id}/download`)).status, 403);
});

test('invalid links, blank titles, empty files, and non-PDF uploads are rejected', async () => {
  assert.equal((await professor.post('/api/lms/courses/1/materials').send({
    title: ' ', externalUrl: 'https://example.org/',
  })).status, 400);
  assert.equal((await professor.post('/api/lms/courses/1/materials').send({
    title: 'Unsafe', externalUrl: 'javascript:alert(1)',
  })).body.error.code, 'VALIDATION_ERROR');

  const empty = await professor.post('/api/lms/courses/1/materials')
    .field('title', 'Empty')
    .attach('file', Buffer.alloc(0), { filename: 'empty.pdf', contentType: 'application/pdf' });
  assert.equal(empty.status, 400);
  assert.equal(empty.body.error.code, 'VALIDATION_ERROR');

  const wrongExtension = await professor.post('/api/lms/courses/1/materials')
    .field('title', 'Not PDF')
    .attach('file', Buffer.from('not a PDF'), { filename: 'notes.txt', contentType: 'application/pdf' });
  assert.equal(wrongExtension.status, 415);
  assert.equal(wrongExtension.body.error.code, 'UNSUPPORTED_FILE_TYPE');

  const wrongMime = await professor.post('/api/lms/courses/1/materials')
    .field('title', 'Wrong MIME')
    .attach('file', Buffer.from('not a PDF'), { filename: 'notes.pdf', contentType: 'text/plain' });
  assert.equal(wrongMime.status, 415);
});

test('uploads larger than 10 MB return 413', async () => {
  const oversized = await professor.post('/api/lms/courses/1/materials')
    .field('title', 'Too large')
    .attach('file', Buffer.alloc(10 * 1024 * 1024 + 1, 65), { filename: 'large.pdf', contentType: 'application/pdf' });
  assert.equal(oversized.status, 413);
  assert.equal(oversized.body.error.code, 'FILE_TOO_LARGE');
});
