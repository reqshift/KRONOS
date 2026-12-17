import { query, withTx } from '../../db.js';
import { AppError } from '../../http.js';
import { validation } from '../../lib/validation.js';
import { notifyApprovedCourseStudents } from '../notifications/service.js';

const number = (value) => Number(value);

export function assignmentDto(row) {
  return {
    id: number(row.id),
    courseId: number(row.course_id),
    title: row.title,
    description: row.description,
    deadline: row.deadline ? new Date(row.deadline).toISOString() : null,
    status: row.status,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : undefined,
  };
}

function assignmentDetails(body) {
  const details = [];
  if (typeof body?.title !== 'string' || !body.title.trim()) {
    details.push({ field: 'title', message: 'Title is required.' });
  } else if (body.title.trim().length > 150) {
    details.push({ field: 'title', message: 'Title is at most 150 characters.' });
  }
  const isoDeadline = typeof body?.deadline === 'string'
    && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(body.deadline)
    && !Number.isNaN(new Date(body.deadline).getTime());
  if (!isoDeadline) {
    details.push({ field: 'deadline', message: 'Deadline is required and must be a valid ISO date.' });
  }
  return details;
}

export async function listCourses(user) {
  const result = await query(
    user.role === 'STUDENT'
      ? `SELECT c.id, c.code, c.name, c.professor_id, u.name AS professor_name
           FROM obs_courses c JOIN users u ON u.id = c.professor_id
          WHERE EXISTS (
            SELECT 1 FROM obs_enrollments e
             WHERE e.course_id = c.id AND e.student_id = $1 AND e.status = 'APPROVED'
          ) ORDER BY c.code, c.id`
      : `SELECT c.id, c.code, c.name, c.professor_id, u.name AS professor_name
           FROM obs_courses c JOIN users u ON u.id = c.professor_id
          WHERE c.professor_id = $1 ORDER BY c.code, c.id`,
    [user.id],
  );
  return result.rows.map((row) => ({
    id: number(row.id), code: row.code, name: row.name,
    professorId: number(row.professor_id), professorName: row.professor_name,
  }));
}

export async function listAssignments(courseId, user) {
  await query(
    `UPDATE lms_assignments SET status = 'Closed'
      WHERE course_id = $1 AND status = 'Published' AND deadline <= CURRENT_TIMESTAMP`,
    [courseId],
  );
  const result = await query(
    'SELECT id, course_id, title, description, deadline, status, created_at FROM lms_assignments WHERE course_id = $1 ORDER BY deadline NULLS LAST, id',
    [courseId],
  );
  return result.rows
    .filter((row) => user.role === 'PROFESSOR' || row.status !== 'Draft')
    .map(assignmentDto);
}

export async function closeExpiredAssignment(assignmentId, client = { query }) {
  await client.query(
    `UPDATE lms_assignments SET status = 'Closed'
      WHERE id = $1 AND status = 'Published' AND deadline <= CURRENT_TIMESTAMP`,
    [assignmentId],
  );
}

export async function assignmentById(assignmentId) {
  await closeExpiredAssignment(assignmentId);
  const result = await query(
    `SELECT a.id, a.course_id, a.title, a.description, a.deadline, a.status, a.created_at,
            c.professor_id
       FROM lms_assignments a JOIN obs_courses c ON c.id = a.course_id
      WHERE a.id = $1`,
    [assignmentId],
  );
  return result.rows[0] || null;
}

export async function createAssignment({ courseId, title, description, deadline }) {
  const result = await query(
    `INSERT INTO lms_assignments (course_id, title, description, deadline)
     VALUES ($1, $2, $3, $4) RETURNING id, course_id, title, description, deadline, status, created_at`,
    [courseId, title.trim(), description ?? null, deadline],
  );
  return assignmentDto(result.rows[0]);
}

export async function validateCreate(body) {
  const details = assignmentDetails(body);
  if (details.length) throw validation(details);
}

export async function publishAssignment(assignmentId, professorId) {
  return withTx(async (client) => {
    const result = await client.query(
      `SELECT a.id, a.course_id, a.title, a.description, a.deadline, a.status, a.created_at,
              c.professor_id, c.code AS course_code
         FROM lms_assignments a JOIN obs_courses c ON c.id = a.course_id
        WHERE a.id = $1 FOR UPDATE OF a`,
      [assignmentId],
    );
    const row = result.rows[0];
    if (!row) throw new AppError(404, 'NOT_FOUND', 'Assignment not found.');
    if (Number(row.professor_id) !== Number(professorId)) {
      throw new AppError(403, 'FORBIDDEN', 'You do not own this assignment.');
    }
    if (row.status !== 'Draft') {
      throw new AppError(409, 'INVALID_STATE_TRANSITION', 'Invalid assignment state transition.', [{ currentStatus: row.status }]);
    }
    if (typeof row.title !== 'string' || !row.title.trim() || !row.deadline || new Date(row.deadline) <= new Date()) {
      throw validation([{ field: 'assignment', message: 'Title and a future deadline are required.' }]);
    }
    const updated = await client.query(
      `UPDATE lms_assignments SET status = 'Published'
        WHERE id = $1
        RETURNING id, course_id, title, description, deadline, status, created_at`,
      [assignmentId],
    );
    await notifyApprovedCourseStudents(
      client,
      row.course_id,
      `${row.course_code}: "${row.title}" was published. Deadline: ${new Date(row.deadline).toISOString()}`,
    );
    return assignmentDto(updated.rows[0]);
  });
}
