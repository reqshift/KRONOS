import { Router } from 'express';
import Busboy from 'busboy';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rename, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import { AppError, ok } from '../../http.js';
import { config } from '../../config.js';
import { parseId, validation } from '../../lib/validation.js';
import { requireRole } from '../../middleware/auth.js';
import { accessibleCourse } from './access.js';
import { assignmentById } from './assignments.service.js';
import { getOwnSubmission, getSubmissionFile, saveSubmission } from './submissions.service.js';

const router = Router();
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const asyncRoute = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

async function receivePdf(req) {
  let parser;
  try {
    parser = Busboy({ headers: req.headers, limits: { files: 1, fileSize: MAX_FILE_SIZE + 1 } });
  } catch {
    throw validation([{ field: 'file', message: 'A multipart PDF file is required.' }]);
  }

  await mkdir(config.uploadDir, { recursive: true });
  const tempPath = path.join(config.uploadDir, `.upload-${randomUUID()}`);
  let fileInfo;
  let fileTooLarge = false;
  let output = Promise.resolve();
  const parserDone = new Promise((resolve, reject) => {
    parser.once('finish', resolve);
    parser.once('error', () => reject(validation([{ field: 'file', message: 'The multipart upload is invalid.' }])));
  });
  parser.on('file', (field, stream, info) => {
    if (field !== 'file' || fileInfo) {
      stream.resume();
      return;
    }
    fileInfo = { originalName: (info.filename || '').replace(/\\/g, '/').split('/').pop().slice(0, 255), mimeType: info.mimeType };
    stream.on('limit', () => { fileTooLarge = true; });
    output = pipeline(stream, createWriteStream(tempPath, { flags: 'wx' }));
  });
  parser.on('filesLimit', () => { fileTooLarge = true; });

  req.pipe(parser);
  try {
    await parserDone;
    await output;
    if (!fileInfo) throw validation([{ field: 'file', message: 'A PDF file is required.' }]);
    if (fileTooLarge) throw new AppError(413, 'FILE_TOO_LARGE', 'File must be at most 10 MB.');
    if (path.extname(fileInfo.originalName).toLowerCase() !== '.pdf' || fileInfo.mimeType !== 'application/pdf') {
      throw new AppError(415, 'UNSUPPORTED_FILE_TYPE', 'only PDF files are accepted');
    }
    const fileStat = await stat(tempPath);
    if (fileStat.size > MAX_FILE_SIZE) throw new AppError(413, 'FILE_TOO_LARGE', 'File must be at most 10 MB.');
    if (fileStat.size === 0) throw validation([{ field: 'file', message: 'The PDF file must not be empty.' }]);
    return { ...fileInfo, tempPath, sizeBytes: fileStat.size };
  } catch (error) {
    await rm(tempPath, { force: true });
    throw error;
  }
}

router.post('/assignments/:id/submissions', requireRole('STUDENT'), asyncRoute(async (req, res) => {
  const assignmentId = parseId(req.params.id);
  const assignment = await assignmentById(assignmentId);
  if (!assignment) throw new AppError(404, 'NOT_FOUND', 'Assignment not found.');
  await accessibleCourse(assignment.course_id, req.user);
  if (assignment.status === 'Draft') {
    throw new AppError(409, 'INVALID_STATE_TRANSITION', 'Submissions are not accepted while the assignment is Draft.', [{ currentStatus: assignment.status }]);
  }
  if (assignment.status !== 'Published') {
    throw new AppError(409, 'INVALID_STATE_TRANSITION', 'Submissions are accepted only while the assignment is Published.', [{ currentStatus: assignment.status }]);
  }
  const upload = await receivePdf(req);
  try {
    const submission = await saveSubmission({ assignmentId, studentId: req.user.id, upload });
    return ok(res, submission, 201);
  } catch (error) {
    await rm(upload.tempPath, { force: true });
    throw error;
  }
}));

router.get('/assignments/:id/submissions/me', requireRole('STUDENT'), asyncRoute(async (req, res) => {
  const assignmentId = parseId(req.params.id);
  const assignment = await assignmentById(assignmentId);
  if (!assignment) throw new AppError(404, 'NOT_FOUND', 'Assignment not found.');
  await accessibleCourse(assignment.course_id, req.user);
  if (assignment.status === 'Draft') throw new AppError(404, 'NOT_FOUND', 'Assignment not found.');
  return ok(res, await getOwnSubmission(assignmentId, req.user.id));
}));

router.get('/submissions/:id/download', requireRole('STUDENT', 'PROFESSOR'), asyncRoute(async (req, res) => {
  const submissionId = parseId(req.params.id);
  const submission = await getSubmissionFile(submissionId);
  if (!submission) throw new AppError(404, 'NOT_FOUND', 'Submission not found.');
  const allowed = req.user.role === 'STUDENT'
    ? Number(submission.student_id) === Number(req.user.id)
    : Number(submission.professor_id) === Number(req.user.id);
  if (!allowed) throw new AppError(403, 'FORBIDDEN', 'You do not have access to this submission.');
  const storedName = path.basename(submission.stored_name);
  const filePath = path.join(config.uploadDir, storedName);
  try { await stat(filePath); } catch { throw new AppError(404, 'NOT_FOUND', 'Submission file not found.'); }
  const safeName = submission.original_name.replace(/[^\x20-\x7E]|["\\]/g, '_');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
  createReadStream(filePath).on('error', (error) => res.destroy(error)).pipe(res);
}));

export default router;
