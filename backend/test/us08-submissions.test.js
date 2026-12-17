import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { as, closePool, resetDb, tokenFor } from './helpers.js';
import { pool } from '../src/db.js';
import { config } from '../src/config.js';

let professor;
let otherProfessor;
let student;
let otherStudent;
const pdf = Buffer.from('%PDF-1.7\nSCRUM-31 test document\n');

before(async () => {
  professor = as(await tokenFor('professor@kronos.local'));
  otherProfessor = as(await tokenFor('kerem@kronos.local'));
  student = as(await tokenFor('baran@kronos.local'));
  otherStudent = as(await tokenFor('duru@kronos.local'));
});

beforeEach(async () => {
  await resetDb();
  const files = await readdir(config.uploadDir).catch(() => []);
  await Promise.all(files.map((name) => rm(path.join(config.uploadDir, name), { force: true })));
});

after(async () => {
  const files = await readdir(config.uploadDir).catch(() => []);
  await Promise.all(files.map((name) => rm(path.join(config.uploadDir, name), { force: true })));
  await closePool();
});

test('student can submit and replace a PDF; metadata is timestamped and owner can download it', async () => {
  const first = await student.post('/api/lms/assignments/3/submissions')
    .attach('file', pdf, { filename: 'proposal.pdf', contentType: 'application/pdf' });
  assert.equal(first.status, 201, JSON.stringify(first.body));
  assert.equal(first.body.data.originalName, 'proposal.pdf');
  assert.equal(first.body.data.mimeType, 'application/pdf');
  assert.equal(first.body.data.sizeBytes, pdf.length);
  assert.ok(Number.isFinite(Date.parse(first.body.data.submittedAt)));

  const secondPdf = Buffer.from('%PDF-1.7\nUpdated proposal\n');
  const replacement = await student.post('/api/lms/assignments/3/submissions')
    .attach('file', secondPdf, { filename: 'updated-proposal.pdf', contentType: 'application/pdf' });
  assert.equal(replacement.status, 201);
  assert.equal(replacement.body.data.id, first.body.data.id);
  assert.equal(replacement.body.data.originalName, 'updated-proposal.pdf');
  assert.equal(replacement.body.data.sizeBytes, secondPdf.length);

  const own = await student.get('/api/lms/assignments/3/submissions/me');
  assert.equal(own.status, 200);
  assert.equal(own.body.data.originalName, 'updated-proposal.pdf');
  const download = await professor.get(`/api/lms/submissions/${own.body.data.id}/download`);
  assert.equal(download.status, 200);
  assert.match(download.headers['content-disposition'], /updated-proposal\.pdf/);
  assert.deepEqual(download.body, secondPdf);
  assert.equal((await otherProfessor.get(`/api/lms/submissions/${own.body.data.id}/download`)).status, 403);
});

test('unsupported and oversized files are rejected without replacing an existing submission', async () => {
  const invalidType = await student.post('/api/lms/assignments/3/submissions')
    .attach('file', Buffer.from('not a PDF'), { filename: 'proposal.docx', contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  assert.equal(invalidType.status, 415);
  assert.equal(invalidType.body.error.code, 'UNSUPPORTED_FILE_TYPE');

  const oversized = await student.post('/api/lms/assignments/3/submissions')
    .attach('file', Buffer.alloc(10 * 1024 * 1024 + 1, 65), { filename: 'large.pdf', contentType: 'application/pdf' });
  assert.equal(oversized.status, 413);
  assert.equal(oversized.body.error.code, 'FILE_TOO_LARGE');

  const unchanged = await student.get('/api/lms/assignments/3/submissions/me');
  assert.equal(unchanged.status, 200);
  assert.equal(unchanged.body.data.originalName, 'final-proposal.pdf');
});

test('a PDF exactly at the 10 MB limit is accepted', async () => {
  const file = Buffer.alloc(10 * 1024 * 1024, 65);
  file.write('%PDF-1.7');
  const response = await student.post('/api/lms/assignments/3/submissions')
    .attach('file', file, { filename: 'maximum.pdf', contentType: 'application/pdf' });
  assert.equal(response.status, 201);
  assert.equal(response.body.data.sizeBytes, file.length);
});

test('submission access requires approved enrollment and an open submission window', async () => {
  const draft = await professor.post('/api/lms/courses/1/assignments').send({
    title: 'Draft submission guard', deadline: '2030-01-01T00:00:00Z',
  });
  const draftSubmit = await student.post(`/api/lms/assignments/${draft.body.data.id}/submissions`)
    .attach('file', pdf, { filename: 'draft.pdf', contentType: 'application/pdf' });
  assert.equal(draftSubmit.status, 409);
  assert.equal(draftSubmit.body.error.code, 'INVALID_STATE_TRANSITION');
  assert.equal(draftSubmit.body.error.details[0].currentStatus, 'Draft');
  assert.equal((await professor.get(`/api/lms/assignments/${draft.body.data.id}`)).body.data.status, 'Draft');

  const denied = await otherStudent.post('/api/lms/assignments/3/submissions')
    .attach('file', pdf, { filename: 'proposal.pdf', contentType: 'application/pdf' });
  assert.equal(denied.status, 403);

  const closed = await student.post('/api/lms/assignments/6/submissions')
    .attach('file', pdf, { filename: 'proposal.pdf', contentType: 'application/pdf' });
  assert.equal(closed.status, 409);
  assert.equal(closed.body.error.code, 'INVALID_STATE_TRANSITION');

  await pool.query("UPDATE lms_assignments SET deadline = CURRENT_TIMESTAMP - INTERVAL '1 minute' WHERE id = 3");
  const late = await student.post('/api/lms/assignments/3/submissions')
    .attach('file', pdf, { filename: 'late.pdf', contentType: 'application/pdf' });
  assert.equal(late.status, 409);
  assert.equal(late.body.error.code, 'INVALID_STATE_TRANSITION');
  assert.equal(late.body.error.details[0].currentStatus, 'Closed');
  assert.equal((await professor.get('/api/lms/assignments/3')).body.data.status, 'Closed');
  assert.equal((await student.get('/api/lms/assignments/3/submissions/me')).body.data.originalName, 'final-proposal.pdf');
});
