import { Router } from 'express';
import { AppError, ok } from '../../http.js';
import { requireRole } from '../../middleware/auth.js';
import { parseId } from '../../lib/validation.js';
import { accessibleCourse, professorCourse } from './access.js';
import {
  assignmentById, createAssignment, listAssignments, listCourses,
  publishAssignment, validateCreate,
} from './assignments.service.js';

const router = Router();
const asyncRoute = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

async function assignmentForUser(assignmentId, user) {
  const row = await assignmentById(assignmentId);
  if (!row) throw new AppError(404, 'NOT_FOUND', 'Assignment not found.');
  await accessibleCourse(row.course_id, user);
  if (user.role === 'STUDENT' && row.status === 'Draft') {
    throw new AppError(404, 'NOT_FOUND', 'Assignment not found.');
  }
  return row;
}

router.get('/courses', requireRole('STUDENT', 'PROFESSOR'), asyncRoute(async (req, res) => {
  return ok(res, await listCourses(req.user));
}));

router.get('/courses/:id/assignments', requireRole('STUDENT', 'PROFESSOR'), asyncRoute(async (req, res) => {
  const courseId = parseId(req.params.id, 'courseId');
  await accessibleCourse(courseId, req.user);
  return ok(res, await listAssignments(courseId, req.user));
}));

router.post('/courses/:id/assignments', requireRole('PROFESSOR'), asyncRoute(async (req, res) => {
  const courseId = parseId(req.params.id, 'courseId');
  await professorCourse(courseId, req.user);
  await validateCreate(req.body);
  return ok(res, await createAssignment({
    courseId,
    title: req.body.title,
    description: req.body.description,
    deadline: req.body.deadline,
  }), 201);
}));

async function assignmentResponse(assignmentId, user) {
  const row = await assignmentForUser(assignmentId, user);
  return {
    id: Number(row.id), courseId: Number(row.course_id), title: row.title,
    description: row.description, deadline: row.deadline ? new Date(row.deadline).toISOString() : null,
    status: row.status, createdAt: row.created_at ? new Date(row.created_at).toISOString() : undefined,
  };
}

router.get('/assignments/:id', requireRole('STUDENT', 'PROFESSOR'), asyncRoute(async (req, res) => {
  return ok(res, await assignmentResponse(parseId(req.params.id), req.user));
}));

router.patch('/assignments/:id/status', requireRole('PROFESSOR'), asyncRoute(async (req, res) => {
  const assignmentId = parseId(req.params.id);
  const row = await assignmentForUser(assignmentId, req.user);
  if (req.body?.status !== 'Published') {
    throw new AppError(409, 'INVALID_STATE_TRANSITION', 'Invalid assignment state transition.', [{ currentStatus: row.status }]);
  }
  return ok(res, await publishAssignment(assignmentId, req.user.id));
}));

export default router;
