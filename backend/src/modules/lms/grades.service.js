import { query, withTx } from '../../db.js';
import { AppError } from '../../http.js';
import { validation } from '../../lib/validation.js';
import { closeExpiredAssignment } from './assignments.service.js';
import { syncPublishedAssignment } from '../integration/grades.service.js';
import { assertTermOpen } from '../obs/terms.service.js';

const number = (value) => Number(value);

function gradeDto(row) {
  return {
    assignmentId: number(row.assignment_id),
    studentId: number(row.student_id),
    score: number(row.score),
    gradedAt: new Date(row.graded_at).toISOString(),
  };
}

function validateGradeShape(body) {
  const details = [];
  const grades = body?.grades;
  if (!Array.isArray(grades)) {
    throw validation([{ field: 'grades', message: 'Grades must be an array.' }]);
  }
  const seen = new Set();
  grades.forEach((grade, index) => {
    const prefix = `grades[${index}]`;
    const studentId = Number(grade?.studentId);
    if (!Number.isInteger(studentId) || studentId <= 0) {
      details.push({ field: `${prefix}.studentId`, message: 'Student ID must be a positive integer.' });
    } else if (seen.has(studentId)) {
      details.push({ field: `${prefix}.studentId`, message: 'Student IDs must be unique.' });
    } else seen.add(studentId);

    if (!Number.isInteger(grade?.score) || grade.score < 0 || grade.score > 100) {
      details.push({ field: `${prefix}.score`, message: 'Score must be an integer from 0 through 100.' });
    }
  });
  return { grades, details };
}

async function assignmentRow(client, assignmentId, { lock = false } = {}) {
  const result = await client.query(
    `SELECT a.id, a.course_id, a.title, a.status, c.code AS course_code, c.professor_id
       FROM lms_assignments a JOIN obs_courses c ON c.id = a.course_id
      WHERE a.id = $1${lock ? ' FOR UPDATE OF a' : ''}`,
    [assignmentId],
  );
  return result.rows[0] || null;
}

function assertOwned(row, professorId) {
  if (!row) throw new AppError(404, 'NOT_FOUND', 'Assignment not found.');
  if (number(row.professor_id) !== number(professorId)) {
    throw new AppError(403, 'FORBIDDEN', 'You do not own this assignment.');
  }
}

export async function assignmentRoster(assignmentId, professorId) {
  await closeExpiredAssignment(assignmentId);
  const assignment = await assignmentRow({ query }, assignmentId);
  assertOwned(assignment, professorId);
  const result = await query(
    `SELECT a.id AS assignment_id, e.student_id, u.student_no, u.name,
            s.id AS submission_id, s.original_name, s.submitted_at, g.score
       FROM lms_assignments a
       JOIN obs_courses c ON c.id = a.course_id
       JOIN obs_enrollments e ON e.course_id = a.course_id AND e.status = 'APPROVED'
       JOIN users u ON u.id = e.student_id
       LEFT JOIN lms_submissions s ON s.assignment_id = a.id AND s.student_id = e.student_id
       LEFT JOIN lms_grades g ON g.assignment_id = a.id AND g.student_id = e.student_id
      WHERE a.id = $1 AND c.professor_id = $2
      ORDER BY u.name, e.student_id`,
    [assignmentId, professorId],
  );
  return result.rows.map((row) => ({
    assignmentId: number(row.assignment_id),
    studentId: number(row.student_id),
    studentNo: row.student_no,
    name: row.name,
    submission: row.submission_id ? {
      id: number(row.submission_id),
      originalName: row.original_name,
      submittedAt: new Date(row.submitted_at).toISOString(),
    } : null,
    score: row.score === null ? null : number(row.score),
  }));
}

export async function saveGrades(assignmentId, professorId, body) {
  await closeExpiredAssignment(assignmentId);
  const { grades, details: shapeDetails } = validateGradeShape(body);
  return withTx(async (client) => {
    await assertTermOpen(client);
    const assignment = await assignmentRow(client, assignmentId, { lock: true });
    assertOwned(assignment, professorId);
    if (!['Published', 'Closed'].includes(assignment.status)) {
      throw new AppError(409, 'INVALID_STATE_TRANSITION', 'Grades can only be saved for Published or Closed assignments.', [{ currentStatus: assignment.status }]);
    }
    const ids = grades.map((grade) => Number(grade?.studentId))
      .filter((studentId) => Number.isInteger(studentId) && studentId > 0);
    const enrolled = await client.query(
      `SELECT e.student_id, s.id AS submission_id
         FROM obs_enrollments e
         LEFT JOIN lms_submissions s ON s.assignment_id = $2 AND s.student_id = e.student_id
        WHERE e.course_id = $1 AND e.status = 'APPROVED' AND e.student_id = ANY($3::bigint[])`,
      [assignment.course_id, assignment.id, ids],
    );
    const byStudent = new Map(enrolled.rows.map((row) => [number(row.student_id), row]));
    const details = [...shapeDetails];
    grades.forEach((grade, index) => {
      const studentId = Number(grade?.studentId);
      if (!Number.isInteger(studentId) || studentId <= 0) return;
      const row = byStudent.get(studentId);
      if (!row) details.push({ field: `grades[${index}].studentId`, message: 'Student must be approved in this course.' });
      else if (!row.submission_id && assignment.status !== 'Closed') {
        details.push({ field: `grades[${index}].studentId`, message: 'A student without a submission can be graded only after the assignment is closed.' });
      }
    });
    if (details.length) throw validation(details);

    for (const grade of grades) {
      await client.query(
        `INSERT INTO lms_grades (assignment_id, student_id, score, graded_by)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (assignment_id, student_id) DO UPDATE
           SET score = EXCLUDED.score, graded_by = EXCLUDED.graded_by, graded_at = NOW()`,
        [assignment.id, Number(grade.studentId), grade.score, professorId],
      );
    }
    return {
      assignmentId: number(assignment.id),
      grades: grades.map((grade) => ({ studentId: Number(grade.studentId), score: grade.score })),
    };
  });
}

export async function listGrades(assignmentId, professorId) {
  await closeExpiredAssignment(assignmentId);
  const assignment = await assignmentRow({ query }, assignmentId);
  assertOwned(assignment, professorId);
  const result = await query(
    `SELECT assignment_id, student_id, score, graded_at
       FROM lms_grades WHERE assignment_id = $1 ORDER BY student_id`,
    [assignmentId],
  );
  return result.rows.map(gradeDto);
}

export async function gradeForStudent(assignmentId, studentId) {
  const result = await query(
    `SELECT a.status, g.assignment_id, g.student_id, g.score, g.graded_at
       FROM lms_assignments a
       JOIN obs_enrollments e ON e.course_id = a.course_id AND e.student_id = $2 AND e.status = 'APPROVED'
       LEFT JOIN lms_grades g ON g.assignment_id = a.id AND g.student_id = e.student_id
      WHERE a.id = $1`,
    [assignmentId, studentId],
  );
  if (!result.rows[0]) throw new AppError(403, 'FORBIDDEN', 'You are not approved in this course.');
  const row = result.rows[0];
  if (row.status !== 'Graded' || row.assignment_id === null) return null;
  return gradeDto(row);
}

export async function publishGrades(assignmentId, professorId) {
  await closeExpiredAssignment(assignmentId);
  return withTx(async (client) => {
    await assertTermOpen(client);
    const assignment = await assignmentRow(client, assignmentId, { lock: true });
    assertOwned(assignment, professorId);
    if (!['Published', 'Closed'].includes(assignment.status)) {
      throw new AppError(409, 'INVALID_STATE_TRANSITION', 'Only Published or Closed assignments can have grades published.', [{ currentStatus: assignment.status }]);
    }
    if (assignment.status === 'Published') {
      await client.query("UPDATE lms_assignments SET status = 'Closed' WHERE id = $1", [assignment.id]);
      assignment.status = 'Closed';
    }
    const ungraded = await client.query(
      `SELECT e.student_id, u.name
         FROM obs_enrollments e
         JOIN lms_submissions s ON s.assignment_id = $1 AND s.student_id = e.student_id
         JOIN users u ON u.id = e.student_id
         LEFT JOIN lms_grades g ON g.assignment_id = $1 AND g.student_id = e.student_id
        WHERE e.course_id = $2 AND e.status = 'APPROVED' AND g.id IS NULL
        ORDER BY u.name`,
      [assignment.id, assignment.course_id],
    );
    if (ungraded.rowCount) {
      throw new AppError(409, 'UNGRADED_SUBMISSIONS', 'Every submitted assignment must be graded before publishing.', ungraded.rows.map((row) => ({
        studentId: number(row.student_id), name: row.name,
      })));
    }

    const zeroed = await client.query(
      `INSERT INTO lms_grades (assignment_id, student_id, score, graded_by)
       SELECT $1, e.student_id, 0, $3
         FROM obs_enrollments e
         LEFT JOIN lms_submissions s ON s.assignment_id = $1 AND s.student_id = e.student_id
         LEFT JOIN lms_grades g ON g.assignment_id = $1 AND g.student_id = e.student_id
        WHERE e.course_id = $2 AND e.status = 'APPROVED'
          AND s.id IS NULL AND g.id IS NULL
       RETURNING id`,
      [assignment.id, assignment.course_id, professorId],
    );
    await client.query("UPDATE lms_assignments SET status = 'Graded' WHERE id = $1", [assignment.id]);
    const transcripts = await syncPublishedAssignment(client, {
      courseId: number(assignment.course_id),
      courseCode: assignment.course_code,
      title: assignment.title,
    });
    return {
      assignmentId: number(assignment.id),
      status: 'Graded',
      zeroed: zeroed.rowCount,
      transcripts,
    };
  });
}
