import { Router } from 'express';
import { ok } from '../../http.js';
import { requireRole } from '../../middleware/auth.js';
import { createEnrollment, listEnrollments, processEnrollment, requestEnrollment } from './enrollments.service.js';

const router = Router();

router.post('/enrollments', requireRole('ADMIN', 'STUDENT'), async (req, res, next) => {
  try {
    if (req.user.role === 'STUDENT') {
      return ok(res, await requestEnrollment({ studentId: req.user.id, courseId: req.body?.courseId }), 201);
    }
    return ok(res, await createEnrollment({ studentId: req.body?.studentId, courseId: req.body?.courseId }), 201);
  } catch (error) { return next(error); }
});

router.get('/enrollments/me', requireRole('STUDENT'), async (req, res, next) => {
  try { return ok(res, await listEnrollments({ studentId: req.user.id })); }
  catch (error) { return next(error); }
});

router.patch('/enrollments/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    return ok(res, await processEnrollment({ enrollmentId: req.params.id, status: req.body?.status }));
  } catch (error) { return next(error); }
});

router.get('/enrollments', requireRole('ADMIN'), async (req, res, next) => {
  try {
    return ok(res, await listEnrollments({
      studentId: req.query.studentId,
      courseId: req.query.courseId,
      status: req.query.status,
    }));
  } catch (error) { return next(error); }
});

export default router;
