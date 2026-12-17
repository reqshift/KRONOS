import { Router } from 'express';
import courses from './courses.js';
import enrollments from './enrollments.js';

/** OBS module router: each story adds its sub-router here. */
const router = Router();
router.use(courses);
router.use(enrollments);

export default router;
