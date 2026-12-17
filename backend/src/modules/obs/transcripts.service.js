import { query } from '../../db.js';

export async function transcriptScenario(studentId) {
  const result = await query(
    `SELECT e.id AS enrollment_id, c.id AS course_id, c.code AS course_code, c.name AS course_name,
            t.course_grade, t.source, t.updated_at
       FROM obs_enrollments e
       JOIN obs_courses c ON c.id = e.course_id
       LEFT JOIN obs_transcripts t ON t.enrollment_id = e.id
      WHERE e.student_id = $1 AND e.status = 'APPROVED'
      ORDER BY c.code, c.id`,
    [studentId],
  );
  return result.rows.map((row) => ({
    enrollmentId: Number(row.enrollment_id),
    courseId: Number(row.course_id),
    courseCode: row.course_code,
    courseName: row.course_name,
    courseGrade: row.course_grade === null ? null : Number(row.course_grade),
    source: row.source,
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null,
  }));
}
