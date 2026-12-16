import { Router } from 'express';
import { ok } from '../../http.js';
import { requireRole } from '../../middleware/auth.js';
import { createCourse, listCourses } from './courses.service.js';

const router = Router();

/** Catalog: every signed-in role (decision 8a). Professors may ask for their own courses with ?mine=1. */
router.get('/courses', async (req, res, next) => {
  try {
    const mine = req.query.mine === '1' && req.user.role === 'PROFESSOR' ? req.user.id : null;
    return ok(res, await listCourses(mine));
  } catch (err) { return next(err); }
});

router.post('/courses', requireRole('ADMIN'), async (req, res, next) => {
  try { return ok(res, await createCourse(req.body), 201); } catch (err) { return next(err); }
});

export default router;
