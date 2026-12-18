import { q, withTx } from '../../db.js';
import { AppError } from '../../http.js';
import { parseId, validation } from '../../lib/validation.js';
import { findConflict } from '../../lib/algo/conflict.js';

const STATUSES = new Set(['PENDING', 'APPROVED', 'REJECTED']);

function timeText(value) {
  return typeof value === 'string' ? value.slice(0, 5) : value;
}

function schedulesFromRows(rows) {
  return rows.filter((row) => row.schedule_id !== null).map((row) => ({
    dayOfWeek: Number(row.day_of_week),
    startTime: timeText(row.start_time),
    endTime: timeText(row.end_time),
  }));
}

function mapEnrollment(row, schedules = []) {
  return {
    id: Number(row.id), studentId: Number(row.student_id), studentName: row.student_name,
    studentNo: row.student_no, courseId: Number(row.course_id), courseCode: row.course_code,
    courseName: row.course_name, status: row.status, schedules,
    ...(row.created_at ? { createdAt: new Date(row.created_at).toISOString() } : {}),
  };
}

function conflictError(conflict) {
  return new AppError(409, 'SCHEDULE_CONFLICT', 'Course schedule conflicts with an existing enrollment.', [{
    conflictingCourseName: conflict.courseName,
    conflictingCourseCode: conflict.courseCode,
    dayOfWeek: conflict.dayOfWeek,
    startTime: timeText(conflict.startTime),
    endTime: timeText(conflict.endTime),
  }]);
}

async function courseWithSchedules(courseId, client) {
  const result = await client.query(
    `SELECT c.id, c.code, c.name, c.professor_id,
            s.id AS schedule_id, s.day_of_week, s.start_time, s.end_time
       FROM obs_courses c
       LEFT JOIN obs_course_schedules s ON s.course_id = c.id
      WHERE c.id = $1
      ORDER BY s.day_of_week, s.start_time, s.id`,
    [courseId],
  );
  if (!result.rowCount) throw new AppError(404, 'NOT_FOUND', 'Course not found.');
  const first = result.rows[0];
  return { id: Number(first.id), code: first.code, name: first.name, schedules: schedulesFromRows(result.rows) };
}

async function existingSessions(studentId, client, statuses = ['APPROVED', 'PENDING']) {
  const result = await client.query(
    `SELECT e.course_id, c.name AS course_name, c.code AS course_code,
            s.day_of_week, s.start_time, s.end_time
       FROM obs_enrollments e
       JOIN obs_courses c ON c.id = e.course_id
       JOIN obs_course_schedules s ON s.course_id = e.course_id
      WHERE e.student_id = $1 AND e.status = ANY($2::varchar[])
      ORDER BY e.id, s.id`,
    [studentId, statuses],
  );
  return result.rows.map((row) => ({
    courseId: Number(row.course_id), courseName: row.course_name, courseCode: row.course_code,
    dayOfWeek: Number(row.day_of_week), startTime: timeText(row.start_time), endTime: timeText(row.end_time),
  }));
}

async function createInTransaction(client, studentId, courseId, status = 'APPROVED') {
  const course = await courseWithSchedules(courseId, client);
  const student = await client.query('SELECT id, name, student_no, role FROM users WHERE id = $1', [studentId]);
  if (!student.rowCount || student.rows[0].role !== 'STUDENT') {
    throw validation([{ field: 'studentId', message: 'studentId must identify a STUDENT.' }]);
  }
  const duplicate = await client.query(
    'SELECT id FROM obs_enrollments WHERE student_id = $1 AND course_id = $2', [studentId, courseId],
  );
  if (duplicate.rowCount) throw new AppError(409, 'ALREADY_ENROLLED', 'The student is already enrolled in this course.');
  const conflict = findConflict(course.schedules, await existingSessions(studentId, client));
  if (conflict) throw conflictError(conflict);
  try {
    const inserted = await client.query(
      `INSERT INTO obs_enrollments (student_id, course_id, status)
      VALUES ($1, $2, $3)
       RETURNING id, student_id, course_id, status, created_at`,
      [studentId, courseId, status],
    );
    return mapEnrollment({
      ...inserted.rows[0], student_name: student.rows[0].name, student_no: student.rows[0].student_no,
      course_code: course.code, course_name: course.name,
    }, course.schedules);
  } catch (error) {
    if (error.code === '23505') throw new AppError(409, 'ALREADY_ENROLLED', 'The student is already enrolled in this course.');
    throw error;
  }
}

export async function createEnrollment({ studentId: rawStudentId, courseId: rawCourseId }) {
  const studentId = parseId(rawStudentId, 'studentId');
  const courseId = parseId(rawCourseId, 'courseId');
  return withTx(async (client) => {
    await client.query('SELECT pg_advisory_xact_lock($1)', [studentId]);
    return createInTransaction(client, studentId, courseId);
  });
}

export async function requestEnrollment({ studentId: rawStudentId, courseId: rawCourseId }) {
  const studentId = parseId(rawStudentId, 'studentId');
  const courseId = parseId(rawCourseId, 'courseId');
  return withTx(async (client) => {
    await client.query('SELECT pg_advisory_xact_lock($1)', [studentId]);
    return createInTransaction(client, studentId, courseId, 'PENDING');
  });
}

export async function processEnrollment({ enrollmentId: rawEnrollmentId, status }) {
  const enrollmentId = parseId(rawEnrollmentId, 'enrollmentId');
  if (!['APPROVED', 'REJECTED'].includes(status)) {
    throw validation([{ field: 'status', message: 'status must be APPROVED or REJECTED.' }]);
  }
  return withTx(async (client) => {
    const current = await client.query(
      'SELECT student_id FROM obs_enrollments WHERE id = $1', [enrollmentId],
    );
    if (!current.rowCount) throw new AppError(404, 'NOT_FOUND', 'Enrollment not found.');
    const studentId = Number(current.rows[0].student_id);
    await client.query('SELECT pg_advisory_xact_lock($1)', [studentId]);
    await client.query(
      'SELECT id FROM obs_enrollments WHERE student_id = $1 FOR UPDATE', [studentId],
    );
    const rows = await client.query(
      `SELECT e.id, e.student_id, su.name AS student_name, su.student_no,
              e.course_id, c.code AS course_code, c.name AS course_name, e.status, e.created_at,
              s.id AS schedule_id, s.day_of_week, s.start_time, s.end_time
         FROM obs_enrollments e
         JOIN users su ON su.id = e.student_id
         JOIN obs_courses c ON c.id = e.course_id
         LEFT JOIN obs_course_schedules s ON s.course_id = e.course_id
        WHERE e.id = $1
        ORDER BY s.day_of_week, s.start_time, s.id
        FOR UPDATE OF e`, [enrollmentId],
    );
    const enrollment = grouped(rows.rows)[0];
    if (enrollment.status !== 'PENDING') {
      throw new AppError(409, 'INVALID_STATE_TRANSITION', 'Only PENDING enrollments can be processed.');
    }
    if (status === 'APPROVED') {
      const course = await courseWithSchedules(enrollment.courseId, client);
      const conflict = findConflict(course.schedules,
        await existingSessions(studentId, client, ['APPROVED']));
      if (conflict) throw conflictError(conflict);
    }
    const updated = await client.query(
      'UPDATE obs_enrollments SET status = $2 WHERE id = $1 RETURNING status',
      [enrollmentId, status],
    );
    return { ...enrollment, status: updated.rows[0].status };
  });
}

function grouped(rows) {
  const result = [];
  let current;
  for (const row of rows) {
    if (!current || current.id !== Number(row.id)) {
      current = mapEnrollment(row, []);
      result.push(current);
    }
    if (row.schedule_id !== null) current.schedules.push({
      dayOfWeek: Number(row.day_of_week), startTime: timeText(row.start_time), endTime: timeText(row.end_time),
    });
  }
  return result;
}

export async function listEnrollments({ studentId: rawStudentId, courseId: rawCourseId, status }) {
  const params = [];
  const clauses = [];
  if (rawStudentId !== undefined) { params.push(parseId(rawStudentId, 'studentId')); clauses.push(`e.student_id = $${params.length}`); }
  if (rawCourseId !== undefined) { params.push(parseId(rawCourseId, 'courseId')); clauses.push(`e.course_id = $${params.length}`); }
  if (status !== undefined) {
    if (!STATUSES.has(status)) throw validation([{ field: 'status', message: 'status must be PENDING, APPROVED, or REJECTED.' }]);
    params.push(status); clauses.push(`e.status = $${params.length}`);
  }
  const result = await q().query(
    `SELECT e.id, e.student_id, su.name AS student_name, su.student_no,
            e.course_id, c.code AS course_code, c.name AS course_name, e.status, e.created_at,
            s.id AS schedule_id, s.day_of_week, s.start_time, s.end_time
       FROM obs_enrollments e
       JOIN users su ON su.id = e.student_id
       JOIN obs_courses c ON c.id = e.course_id
       LEFT JOIN obs_course_schedules s ON s.course_id = e.course_id
      ${clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''}
      ORDER BY e.id, s.day_of_week, s.start_time, s.id`,
    params,
  );
  return grouped(result.rows);
}
