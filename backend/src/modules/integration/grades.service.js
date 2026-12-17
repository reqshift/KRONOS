import { AppError } from '../../http.js';
import { createStudentNotification } from '../notifications/service.js';

/** Recalculate OBS Transcript Scenario rows after LMS has committed a Graded transition. */
export async function syncPublishedAssignment(client, { courseId, courseCode, title }) {
  const result = await client.query(
    `WITH averages AS (
       SELECT e.id AS enrollment_id, e.student_id,
              ROUND(AVG(g.score)::numeric, 2) AS course_grade
         FROM obs_enrollments e
         JOIN lms_assignments a ON a.course_id = e.course_id AND a.status = 'Graded'
         JOIN lms_grades g ON g.assignment_id = a.id AND g.student_id = e.student_id
        WHERE e.course_id = $1 AND e.status = 'APPROVED'
        GROUP BY e.id, e.student_id
     ), saved AS (
       INSERT INTO obs_transcripts (enrollment_id, course_grade, source, updated_at)
       SELECT enrollment_id, course_grade, 'LMS', NOW() FROM averages
       ON CONFLICT (enrollment_id) DO UPDATE
         SET course_grade = EXCLUDED.course_grade, source = 'LMS', updated_at = NOW()
       RETURNING enrollment_id, course_grade
     )
     SELECT averages.student_id, saved.course_grade
       FROM averages JOIN saved USING (enrollment_id)
      ORDER BY averages.student_id`,
    [courseId],
  );

  const transcripts = result.rows.map((row) => ({
    studentId: Number(row.student_id),
    courseGrade: Number(row.course_grade),
  }));
  for (const { studentId, courseGrade } of transcripts) {
    await createStudentNotification(
      client,
      studentId,
      `${courseCode}: grades for "${title}" were published. Course grade: ${courseGrade.toFixed(2)}`,
    );
  }
  return transcripts;
}

export async function currentTermForUpdate(client) {
  const result = await client.query(
    'SELECT id, status FROM obs_terms ORDER BY id DESC LIMIT 1 FOR UPDATE',
  );
  if (!result.rows[0] || result.rows[0].status !== 'OPEN') {
    throw new AppError(409, 'TERM_CLOSED', 'Grades are locked because the current term is closed.');
  }
  return result.rows[0];
}
