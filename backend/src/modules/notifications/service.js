import { AppError } from '../../http.js';
import { q } from '../../db.js';

const number = (value) => Number(value);

export function notificationDto(row) {
  return {
    id: number(row.id),
    message: row.message,
    isRead: row.is_read,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

/** Create a student's notification using the caller's transaction when provided. */
export async function createStudentNotification(client, studentId, message) {
  const result = await q(client).query(
    `INSERT INTO notifications (user_id, message)
     SELECT id, $2 FROM users WHERE id = $1 AND role = 'STUDENT'
     RETURNING id`,
    [studentId, message],
  );
  if (!result.rowCount) throw new AppError(404, 'NOT_FOUND', 'Student not found.');
  return number(result.rows[0].id);
}

/** Notify only students with an approved enrollment in the published course. */
export async function notifyApprovedCourseStudents(client, courseId, message) {
  const result = await q(client).query(
    `INSERT INTO notifications (user_id, message)
     SELECT student_id, $2 FROM obs_enrollments
      WHERE course_id = $1 AND status = 'APPROVED'
     RETURNING id`,
    [courseId, message],
  );
  return result.rowCount;
}

export async function listNotifications(userId) {
  const result = await q().query(
    `SELECT id, message, is_read, created_at
       FROM notifications WHERE user_id = $1
      ORDER BY created_at DESC, id DESC`,
    [userId],
  );
  return result.rows.map(notificationDto);
}

export async function unreadNotificationCount(userId) {
  const result = await q().query(
    'SELECT COUNT(*)::int AS count FROM notifications WHERE user_id = $1 AND is_read = FALSE',
    [userId],
  );
  return result.rows[0].count;
}

export async function getNotification(notificationId, userId) {
  const result = await q().query(
    `SELECT id, user_id, message, is_read, created_at
       FROM notifications WHERE id = $1`,
    [notificationId],
  );
  const row = result.rows[0];
  if (!row) throw new AppError(404, 'NOT_FOUND', 'Notification not found.');
  if (number(row.user_id) !== number(userId)) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have access to this notification.');
  }
  return notificationDto(row);
}

export async function markNotificationRead(notificationId, userId) {
  const owned = await q().query(
    'SELECT user_id FROM notifications WHERE id = $1',
    [notificationId],
  );
  if (!owned.rows[0]) throw new AppError(404, 'NOT_FOUND', 'Notification not found.');
  if (number(owned.rows[0].user_id) !== number(userId)) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have access to this notification.');
  }
  const updated = await q().query(
    `UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2
     RETURNING id, message, is_read, created_at`,
    [notificationId, userId],
  );
  return notificationDto(updated.rows[0]);
}
