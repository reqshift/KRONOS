import { AppError } from '../../http.js';
import { getCourse, isEnrolled } from '../obs/access.js';

export async function accessibleCourse(courseId, user, client) {
  const course = await getCourse(courseId, client);
  if (!course) throw new AppError(404, 'NOT_FOUND', 'Course not found.');
  if (user.role === 'PROFESSOR' && course.professorId === Number(user.id)) return course;
  if (user.role === 'STUDENT' && await isEnrolled(user.id, courseId, client)) return course;
  throw new AppError(403, 'FORBIDDEN', 'You do not have access to this course.');
}

export async function professorCourse(courseId, user, client) {
  const course = await getCourse(courseId, client);
  if (!course) throw new AppError(404, 'NOT_FOUND', 'Course not found.');
  if (user.role !== 'PROFESSOR' || course.professorId !== Number(user.id)) {
    throw new AppError(403, 'FORBIDDEN', 'You do not own this course.');
  }
  return course;
}
