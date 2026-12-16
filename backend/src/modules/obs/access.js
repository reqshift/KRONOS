import { q } from '../../db.js';

/** True only for an APPROVED enrollment. */
export async function isEnrolled(studentId, courseId, client) {
  const result = await q(client).query(
    "SELECT 1 FROM obs_enrollments WHERE student_id = $1 AND course_id = $2 AND status = 'APPROVED'",
    [studentId, courseId],
  );
  return result.rowCount > 0;
}

/** Read-only course shape shared with LMS. */
export async function getCourse(courseId, client) {
  const result = await q(client).query(
    'SELECT id, code, name, professor_id FROM obs_courses WHERE id = $1',
    [courseId],
  );
  const row = result.rows[0];
  return row ? { id: Number(row.id), code: row.code, name: row.name, professorId: Number(row.professor_id) } : null;
}
