import { Router } from 'express';
import { AppError } from '../../http.js';
import assignments from './assignments.js';
import grades from './grades.js';
import materials from './materials.js';
import submissions from './submissions.js';

const router = Router();

router.use((req, _res, next) => {
  if (req.user?.role === 'ADMIN') return next(new AppError(403, 'FORBIDDEN', 'Insufficient role.'));
  return next();
});

router.use(assignments);
router.use(submissions);
router.use(grades);
router.use(materials);

export default router;
