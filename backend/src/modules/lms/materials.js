import Busboy from 'busboy';
import { Router } from 'express';
import { AppError, ok } from '../../http.js';
import { requireRole } from '../../middleware/auth.js';
import { parseId, validation } from '../../lib/validation.js';
import { accessibleCourse, professorCourse } from './access.js';
import {
  createFileMaterial, createLinkMaterial, courseMaterialById,
  listCourseMaterials, readCourseMaterialFile,
} from './materials.service.js';

const router = Router();
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const asyncRoute = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

function parseMultipart(req) {
  return new Promise((resolve, reject) => {
    let parser;
    try {
      parser = Busboy({
        headers: req.headers,
        limits: { files: 1, fields: 2, parts: 3, fileSize: MAX_FILE_SIZE, fieldNameSize: 64, fieldSize: 4096 },
      });
    } catch {
      reject(validation([{ field: 'form', message: 'A valid multipart form is required.' }]));
      return;
    }

    const state = { fields: {}, upload: null, fileCount: 0, invalidField: false, tooLarge: false, limitExceeded: false };
    parser.on('field', (name, value, info) => {
      if (name !== 'title' || Object.hasOwn(state.fields, name) || info.nameTruncated || info.valueTruncated) {
        state.invalidField = true;
      }
      state.fields[name] = value;
    });
    parser.on('file', (name, stream, info) => {
      state.fileCount += 1;
      if (name !== 'file' || state.fileCount > 1) {
        state.invalidField = true;
        stream.resume();
        return;
      }
      const chunks = [];
      stream.on('data', (chunk) => chunks.push(chunk));
      stream.on('limit', () => { state.tooLarge = true; });
      stream.on('end', () => {
        state.upload = {
          filename: info.filename,
          mimeType: info.mimeType,
          buffer: Buffer.concat(chunks),
          truncated: stream.truncated,
        };
      });
    });
    parser.on('filesLimit', () => { state.limitExceeded = true; });
    parser.on('fieldsLimit', () => { state.limitExceeded = true; });
    parser.on('partsLimit', () => { state.limitExceeded = true; });
    parser.once('error', () => reject(validation([{ field: 'form', message: 'The multipart form could not be read.' }])));
    parser.once('close', () => {
      if (state.tooLarge) {
        reject(new AppError(413, 'FILE_TOO_LARGE', 'The uploaded file exceeds the 10 MB limit.'));
      } else if (state.invalidField || state.limitExceeded) {
        reject(validation([{ field: 'form', message: 'The form must contain one title and at most one file.' }]));
      } else {
        resolve({ title: state.fields.title, file: state.upload });
      }
    });
    req.pipe(parser);
  });
}

router.get('/courses/:id/materials', requireRole('STUDENT', 'PROFESSOR'), asyncRoute(async (req, res) => {
  const courseId = parseId(req.params.id, 'courseId');
  await accessibleCourse(courseId, req.user);
  return ok(res, await listCourseMaterials(courseId));
}));

router.post('/courses/:id/materials', requireRole('PROFESSOR'), asyncRoute(async (req, res) => {
  const courseId = parseId(req.params.id, 'courseId');
  await professorCourse(courseId, req.user);
  if (req.is('multipart/form-data')) {
    const { title, file } = await parseMultipart(req);
    return ok(res, await createFileMaterial(courseId, title, file), 201);
  }
  return ok(res, await createLinkMaterial(courseId, req.body), 201);
}));

router.get('/materials/:id/download', requireRole('STUDENT', 'PROFESSOR'), asyncRoute(async (req, res) => {
  const materialId = parseId(req.params.id, 'materialId');
  const material = await courseMaterialById(materialId);
  if (!material) throw new AppError(404, 'NOT_FOUND', 'Material not found.');
  await accessibleCourse(material.course_id, req.user);
  const contents = await readCourseMaterialFile(material);
  res.type('application/pdf').attachment(material.original_name).send(contents);
}));

export default router;
