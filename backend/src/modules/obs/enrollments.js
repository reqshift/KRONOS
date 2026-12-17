import { Router } from 'express';
import { ok } from '../../http.js';
import { requireRole } from '../../middleware/auth.js';
import { createEnrollment, listEnrollments } from './enrollments.service.js';

const router = Router();

router.post('/enrollments', requireRole('ADMIN'), async (req, res, next) => {
  try {
    return ok(res, await createEnrollment({ studentId: req.body?.studentId, courseId: req.body?.courseId }), 201);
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
