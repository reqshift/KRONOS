import { Router } from 'express';
import { AppError } from '../../http.js';
import assignments from './assignments.js';

const router = Router();

router.use((req, _res, next) => {
  if (req.user?.role === 'ADMIN') return next(new AppError(403, 'FORBIDDEN', 'Insufficient role.'));
  return next();
});

router.use(assignments);

export default router;
