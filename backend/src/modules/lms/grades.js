import { Router } from 'express';
import { AppError, ok } from '../../http.js';
import { requireRole } from '../../middleware/auth.js';
import { parseId } from '../../lib/validation.js';
import { assignmentById } from './assignments.service.js';
import { accessibleCourse } from './access.js';
import { assignmentRoster, gradeForStudent, listGrades, publishGrades, saveGrades } from './grades.service.js';

const router = Router();
const asyncRoute = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

async function assignmentForUser(assignmentId, user) {
  const assignment = await assignmentById(assignmentId);
  if (!assignment) throw new AppError(404, 'NOT_FOUND', 'Assignment not found.');
  await accessibleCourse(assignment.course_id, user);
  if (user.role === 'STUDENT' && assignment.status === 'Draft') throw new AppError(404, 'NOT_FOUND', 'Assignment not found.');
  return assignment;
}

router.get('/assignments/:id/roster', requireRole('PROFESSOR'), asyncRoute(async (req, res) => {
  return ok(res, await assignmentRoster(parseId(req.params.id), req.user.id));
}));

router.put('/assignments/:id/grades', requireRole('PROFESSOR'), asyncRoute(async (req, res) => {
  return ok(res, await saveGrades(parseId(req.params.id), req.user.id, req.body));
}));

router.get('/assignments/:id/grades/me', requireRole('STUDENT'), asyncRoute(async (req, res) => {
  const assignmentId = parseId(req.params.id);
  const assignment = await assignmentForUser(assignmentId, req.user);
  return ok(res, assignment.status === 'Graded' ? await gradeForStudent(assignmentId, req.user.id) : null);
}));

router.get('/assignments/:id/grades', requireRole('PROFESSOR'), asyncRoute(async (req, res) => {
  return ok(res, await listGrades(parseId(req.params.id), req.user.id));
}));

router.post('/assignments/:id/publish-grades', requireRole('PROFESSOR'), asyncRoute(async (req, res) => {
  return ok(res, await publishGrades(parseId(req.params.id), req.user.id));
}));

export default router;
