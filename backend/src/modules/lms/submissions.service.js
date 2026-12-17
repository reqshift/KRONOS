import { randomUUID } from 'node:crypto';
import { mkdir, rename, rm } from 'node:fs/promises';
import path from 'node:path';
import { query, withTx } from '../../db.js';
import { AppError } from '../../http.js';
import { config } from '../../config.js';
import { closeExpiredAssignment } from './assignments.service.js';

const dto = (row) => row ? ({
  id: Number(row.id), assignmentId: Number(row.assignment_id), studentId: Number(row.student_id),
  originalName: row.original_name, mimeType: row.mime_type, sizeBytes: Number(row.size_bytes),
  submittedAt: new Date(row.submitted_at).toISOString(),
}) : null;

export async function getOwnSubmission(assignmentId, studentId) {
  const result = await query(
    `SELECT id, assignment_id, student_id, original_name, mime_type, size_bytes, submitted_at
       FROM lms_submissions WHERE assignment_id = $1 AND student_id = $2`,
    [assignmentId, studentId],
  );
  return dto(result.rows[0]);
}

export async function getSubmissionFile(submissionId) {
  const result = await query(
    `SELECT s.id, s.student_id, s.original_name, s.stored_name, c.professor_id
       FROM lms_submissions s
       JOIN lms_assignments a ON a.id = s.assignment_id
       JOIN obs_courses c ON c.id = a.course_id
      WHERE s.id = $1`,
    [submissionId],
  );
  return result.rows[0] || null;
}

export async function saveSubmission({ assignmentId, studentId, upload }) {
  await closeExpiredAssignment(assignmentId);
  const storedName = `${randomUUID()}.pdf`;
  const finalPath = path.join(config.uploadDir, storedName);
  let oldStoredName;
  await mkdir(config.uploadDir, { recursive: true });
  let saved;
  try {
    saved = await withTx(async (client) => {
      const assignmentResult = await client.query(
        `SELECT a.status, a.deadline, CURRENT_TIMESTAMP AS server_now, c.id AS course_id
           FROM lms_assignments a JOIN obs_courses c ON c.id = a.course_id
          WHERE a.id = $1 FOR UPDATE OF a`,
        [assignmentId],
      );
      const assignment = assignmentResult.rows[0];
      if (!assignment) throw new AppError(404, 'NOT_FOUND', 'Assignment not found.');
      const enrollment = await client.query(
        "SELECT 1 FROM obs_enrollments WHERE student_id = $1 AND course_id = $2 AND status = 'APPROVED'",
        [studentId, assignment.course_id],
      );
      if (!enrollment.rowCount) throw new AppError(403, 'FORBIDDEN', 'An approved enrollment is required to submit this assignment.');
      if (assignment.status !== 'Published') {
        throw new AppError(409, 'INVALID_STATE_TRANSITION', 'Submissions are accepted only while the assignment is Published.', [{ currentStatus: assignment.status }]);
      }
      if (new Date(assignment.server_now) >= new Date(assignment.deadline)) {
        throw new AppError(409, 'DEADLINE_PASSED', 'The assignment deadline has passed.', [{ currentStatus: assignment.status }]);
      }
      const existing = await client.query(
        'SELECT stored_name FROM lms_submissions WHERE assignment_id = $1 AND student_id = $2 FOR UPDATE',
        [assignmentId, studentId],
      );
      oldStoredName = existing.rows[0]?.stored_name;
      await rename(upload.tempPath, finalPath);
      const result = await client.query(
        `INSERT INTO lms_submissions
           (assignment_id, student_id, original_name, stored_name, mime_type, size_bytes, submitted_at)
         VALUES ($1, $2, $3, $4, 'application/pdf', $5, CURRENT_TIMESTAMP)
         ON CONFLICT (assignment_id, student_id) DO UPDATE SET
           original_name = EXCLUDED.original_name, stored_name = EXCLUDED.stored_name,
           mime_type = EXCLUDED.mime_type, size_bytes = EXCLUDED.size_bytes,
           submitted_at = EXCLUDED.submitted_at
         RETURNING id, assignment_id, student_id, original_name, mime_type, size_bytes, submitted_at`,
        [assignmentId, studentId, upload.originalName, storedName, upload.sizeBytes],
      );
      return dto(result.rows[0]);
    });
  } catch (error) {
    await rm(finalPath, { force: true });
    throw error;
  }
  if (oldStoredName && oldStoredName !== storedName) {
    await rm(path.join(config.uploadDir, path.basename(oldStoredName)), { force: true }).catch(() => {});
  }
  return saved;
}
