import { Router } from 'express';
import { AppError } from '../../http.js';
import assignments from './assignments.js';
import grades from './grades.js';

const router = Router();

router.use((req, _res, next) => {
  if (req.user?.role === 'ADMIN') return next(new AppError(403, 'FORBIDDEN', 'Insufficient role.'));
  return next();
});

router.use(assignments);
router.use(grades);

export default router;
