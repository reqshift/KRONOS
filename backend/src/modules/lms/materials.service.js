import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { AppError } from '../../http.js';
import { query } from '../../db.js';
import { config } from '../../config.js';
import { validation } from '../../lib/validation.js';

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const number = (value) => Number(value);

function materialDto(row) {
  return {
    id: number(row.id),
    courseId: number(row.course_id),
    title: row.title,
    type: row.type,
    originalName: row.original_name,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes === null ? null : number(row.size_bytes),
    externalUrl: row.external_url,
    uploadedAt: new Date(row.uploaded_at).toISOString(),
  };
}

function titleValue(value) {
  if (typeof value !== 'string' || !value.trim()) {
    throw validation([{ field: 'title', message: 'Title is required.' }]);
  }
  const title = value.trim();
  if (title.length > 150) {
    throw validation([{ field: 'title', message: 'Title is at most 150 characters.' }]);
  }
  return title;
}

export function validateLinkMaterial(body) {
  const title = titleValue(body?.title);
  const externalUrl = typeof body?.externalUrl === 'string' ? body.externalUrl.trim() : '';
  if (!externalUrl || externalUrl.length > 2048) {
    throw validation([{ field: 'externalUrl', message: 'A valid HTTP or HTTPS URL is required.' }]);
  }
  let parsed;
  try { parsed = new URL(externalUrl); } catch { /* handled below */ }
  if (!parsed || !['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname) {
    throw validation([{ field: 'externalUrl', message: 'A valid HTTP or HTTPS URL is required.' }]);
  }
  return { title, externalUrl };
}

export function validateFileMaterial(titleValueInput, file) {
  const title = titleValue(titleValueInput);
  if (!file) throw validation([{ field: 'file', message: 'A PDF file is required.' }]);
  if (!file.buffer?.length) throw validation([{ field: 'file', message: 'The uploaded file must not be empty.' }]);
  if (file.buffer.length > MAX_FILE_SIZE || file.truncated) {
    throw new AppError(413, 'FILE_TOO_LARGE', 'The uploaded file exceeds the 10 MB limit.');
  }
  const originalName = path.basename(String(file.filename || '').replaceAll('\\', '/'))
    .replace(/[\u0000-\u001f\u007f]/g, '').trim();
  if (!originalName || originalName.length > 255) {
    throw validation([{ field: 'file', message: 'A valid file name of at most 255 characters is required.' }]);
  }
  if (!originalName.toLowerCase().endsWith('.pdf') || String(file.mimeType).toLowerCase() !== 'application/pdf') {
    throw new AppError(415, 'UNSUPPORTED_FILE_TYPE', 'Only PDF files are accepted.');
  }
  return { title, originalName, buffer: file.buffer };
}

export async function listCourseMaterials(courseId) {
  const result = await query(
    `SELECT id, course_id, title, type, original_name, mime_type, size_bytes, external_url, uploaded_at
       FROM lms_course_materials WHERE course_id = $1 ORDER BY uploaded_at DESC, id DESC`,
    [courseId],
  );
  return result.rows.map(materialDto);
}

export async function createLinkMaterial(courseId, body) {
  const { title, externalUrl } = validateLinkMaterial(body);
  const result = await query(
    `INSERT INTO lms_course_materials (course_id, title, type, external_url)
     VALUES ($1, $2, 'LINK', $3)
     RETURNING id, course_id, title, type, original_name, mime_type, size_bytes, external_url, uploaded_at`,
    [courseId, title, externalUrl],
  );
  return materialDto(result.rows[0]);
}

export async function createFileMaterial(courseId, titleInput, upload) {
  const { title, originalName, buffer } = validateFileMaterial(titleInput, upload);
  const storedName = `${randomUUID()}.pdf`;
  const uploadDirectory = path.resolve(config.uploadDir);
  const storedPath = path.join(uploadDirectory, storedName);
  await mkdir(uploadDirectory, { recursive: true });
  await writeFile(storedPath, buffer, { flag: 'wx' });
  try {
    const result = await query(
      `INSERT INTO lms_course_materials
         (course_id, title, type, original_name, stored_name, mime_type, size_bytes)
       VALUES ($1, $2, 'FILE', $3, $4, 'application/pdf', $5)
       RETURNING id, course_id, title, type, original_name, mime_type, size_bytes, external_url, uploaded_at`,
      [courseId, title, originalName, storedName, buffer.length],
    );
    return materialDto(result.rows[0]);
  } catch (error) {
    await unlink(storedPath).catch(() => {});
    throw error;
  }
}

export async function courseMaterialById(materialId) {
  const result = await query(
    `SELECT m.id, m.course_id, m.title, m.type, m.original_name, m.stored_name,
            m.mime_type, m.size_bytes, m.external_url, m.uploaded_at
       FROM lms_course_materials m WHERE m.id = $1`,
    [materialId],
  );
  return result.rows[0] || null;
}

export async function readCourseMaterialFile(row) {
  if (row.type !== 'FILE' || !row.stored_name) {
    throw new AppError(404, 'NOT_FOUND', 'Material file not found.');
  }
  const storedPath = path.resolve(config.uploadDir, row.stored_name);
  try {
    return await readFile(storedPath);
  } catch (error) {
    if (error.code === 'ENOENT') throw new AppError(404, 'NOT_FOUND', 'Material file not found.');
    throw error;
  }
}
