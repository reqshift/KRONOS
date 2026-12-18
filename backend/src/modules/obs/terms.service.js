import { q, withTx } from '../../db.js';
import { AppError } from '../../http.js';

function termDto(row) {
  return {
    id: Number(row.id), name: row.name, status: row.status,
    closedAt: row.closed_at ? new Date(row.closed_at).toISOString() : null,
  };
}

async function selectCurrentTerm(client, lock = false) {
  const result = await q(client).query(
    `SELECT id, name, status, closed_at FROM obs_terms
      ORDER BY id DESC LIMIT 1${lock ? ' FOR UPDATE' : ''}`,
  );
  if (!result.rowCount) throw new AppError(404, 'NOT_FOUND', 'Current term not found.');
  return result.rows[0];
}

/** Lock the current term in the caller's transaction to serialize grade writes with term closure. */
export async function assertTermOpen(client) {
  const term = await selectCurrentTerm(client, true);
  if (term.status === 'CLOSED') throw new AppError(409, 'TERM_CLOSED', 'The current term is closed; grades are locked.');
  return term;
}

export async function getCurrentTerm() {
  return termDto(await selectCurrentTerm(null));
}

export async function closeCurrentTerm() {
  return withTx(async (client) => {
    const term = await selectCurrentTerm(client, true);
    if (term.status === 'CLOSED') throw new AppError(409, 'TERM_CLOSED', 'The current term is already closed.');

    const closed = await client.query(
      `UPDATE obs_terms SET status = 'CLOSED', closed_at = NOW()
        WHERE id = $1 RETURNING id, name, status, closed_at`, [term.id],
    );
    const inserted = await client.query(
      `INSERT INTO obs_final_transcripts (term_id, student_id, course_id, course_code, course_name, course_grade)
       SELECT $1, e.student_id, c.id, c.code, c.name, t.course_grade
         FROM obs_enrollments e
         JOIN obs_courses c ON c.id = e.course_id
         LEFT JOIN obs_transcripts t ON t.enrollment_id = e.id
        WHERE e.status = 'APPROVED'
       RETURNING student_id`, [term.id],
    );
    await client.query(
      `INSERT INTO notifications (user_id, message)
       SELECT DISTINCT e.student_id, $1
         FROM obs_enrollments e
        WHERE e.status = 'APPROVED'`,
      [`Your official transcript for ${term.name} is ready.`],
    );
    return { term: termDto(closed.rows[0]), finalizedRows: inserted.rowCount };
  });
}

export async function officialTranscript(studentId) {
  const term = await selectCurrentTerm(null);
  if (term.status === 'OPEN') return { term: termDto(term), rows: [] };
  const result = await q().query(
    `SELECT course_id, course_code, course_name, course_grade, finalized_at
       FROM obs_final_transcripts
      WHERE term_id = $1 AND student_id = $2
      ORDER BY course_code, course_id`, [term.id, studentId],
  );
  return {
    term: termDto(term),
    rows: result.rows.map((row) => ({
      courseId: Number(row.course_id), courseCode: row.course_code, courseName: row.course_name,
      courseGrade: row.course_grade === null ? null : Number(row.course_grade),
      finalizedAt: new Date(row.finalized_at).toISOString(),
    })),
  };
}
