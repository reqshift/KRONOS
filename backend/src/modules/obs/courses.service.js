import { q, withTx } from '../../db.js';
import { AppError } from '../../http.js';
import { parseId, validation } from '../../lib/validation.js';

const CLOCK = /^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;
const minutes = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const timeText = (value) => (typeof value === 'string' ? value.slice(0, 5) : value);

export function scheduleFromRow(row) {
  return { dayOfWeek: Number(row.day_of_week), startTime: timeText(row.start_time), endTime: timeText(row.end_time) };
}

function validateSchedules(schedules) {
  const details = [];
  if (!Array.isArray(schedules) || schedules.length < 1) {
    details.push({ field: 'schedules', message: 'At least one schedule is required.' });
    return details;
  }
  schedules.forEach((schedule, index) => {
    const prefix = `schedules[${index}]`;
    const day = Number(schedule?.dayOfWeek);
    if (!Number.isInteger(day) || day < 1 || day > 7) details.push({ field: `${prefix}.dayOfWeek`, message: 'Day must be an integer from 1 to 7.' });
    const startOk = typeof schedule?.startTime === 'string' && CLOCK.test(schedule.startTime);
    const endOk = typeof schedule?.endTime === 'string' && CLOCK.test(schedule.endTime);
    if (!startOk) details.push({ field: `${prefix}.startTime`, message: 'Start time must be HH:MM or HH:MM:SS.' });
    if (!endOk) details.push({ field: `${prefix}.endTime`, message: 'End time must be HH:MM or HH:MM:SS.' });
    if (startOk && endOk && minutes(schedule.endTime) <= minutes(schedule.startTime)) {
      details.push({ field: `${prefix}.endTime`, message: 'End time must be later than start time.' });
    }
  });
  return details;
}

function mapCourse(row, schedules = []) {
  return {
    id: Number(row.id),
    code: row.code,
    name: row.name,
    professorId: Number(row.professor_id),
    professorName: row.professor_name,
    schedules,
  };
}

/** All courses with their weekly sessions (one query); professorId limits to that professor's courses. */
export async function listCourses(professorId = null, client) {
  const result = await q(client).query(`
    SELECT c.id, c.code, c.name, c.professor_id, u.name AS professor_name,
           s.id AS schedule_id, s.day_of_week, s.start_time, s.end_time
    FROM obs_courses c
    JOIN users u ON u.id = c.professor_id
    LEFT JOIN obs_course_schedules s ON s.course_id = c.id
    WHERE ($1::bigint IS NULL OR c.professor_id = $1)
    ORDER BY c.id, s.day_of_week, s.start_time, s.id`, [professorId]);
  const courses = [];
  let current;
  for (const row of result.rows) {
    if (!current || current.id !== Number(row.id)) { current = mapCourse(row, []); courses.push(current); }
    if (row.schedule_id !== null) current.schedules.push(scheduleFromRow(row));
  }
  return courses;
}

/** Course + all its sessions in one transaction (US-03). */
export async function createCourse(body) {
  const details = [];
  if (typeof body?.code !== 'string' || !body.code.trim()) details.push({ field: 'code', message: 'Course code is required.' });
  else if (body.code.trim().length > 30) details.push({ field: 'code', message: 'Course code is at most 30 characters.' });
  if (typeof body?.name !== 'string' || !body.name.trim()) details.push({ field: 'name', message: 'Course name is required.' });
  else if (body.name.trim().length > 150) details.push({ field: 'name', message: 'Course name is at most 150 characters.' });
  try { parseId(body?.professorId, 'professorId'); } catch (err) { details.push(...err.details); }
  details.push(...validateSchedules(body?.schedules));
  if (details.length) throw validation(details);

  const code = body.code.trim();
  const name = body.name.trim();
  const professorId = Number(body.professorId);
  const schedules = body.schedules;
  try {
    return await withTx(async (client) => {
      const professor = await client.query('SELECT name, role FROM users WHERE id = $1', [professorId]);
      if (!professor.rowCount || professor.rows[0].role !== 'PROFESSOR') {
        throw validation([{ field: 'professorId', message: 'professorId must identify a PROFESSOR.' }]);
      }
      const inserted = await client.query(
        'INSERT INTO obs_courses (code, name, professor_id) VALUES ($1, $2, $3) RETURNING id, code, name, professor_id',
        [code, name, professorId]);
      const course = inserted.rows[0];
      const values = [];
      const params = [];
      schedules.forEach((s, i) => {
        values.push(`($${i * 4 + 1}, $${i * 4 + 2}, $${i * 4 + 3}, $${i * 4 + 4})`);
        params.push(course.id, Number(s.dayOfWeek), s.startTime, s.endTime);
      });
      await client.query(`INSERT INTO obs_course_schedules (course_id, day_of_week, start_time, end_time) VALUES ${values.join(', ')}`, params);
      return mapCourse({ ...course, professor_name: professor.rows[0].name },
        schedules.map((s) => ({ dayOfWeek: Number(s.dayOfWeek), startTime: timeText(s.startTime), endTime: timeText(s.endTime) })));
    });
  } catch (err) {
    if (err.code === '23505') throw new AppError(409, 'DUPLICATE_COURSE_CODE', 'A course with this code already exists.');
    throw err;
  }
}
