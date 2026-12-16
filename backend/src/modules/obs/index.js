import { Router } from 'express';
import courses from './courses.js';

/** OBS module router: each story adds its sub-router here. */
const router = Router();
router.use(courses);

export default router;
