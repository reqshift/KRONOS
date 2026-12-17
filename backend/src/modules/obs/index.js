import { Router } from 'express';
import courses from './courses.js';
import enrollments from './enrollments.js';
import transcripts from './transcripts.js';

/** OBS module router: each story adds its sub-router here. */
const router = Router();
router.use(courses);
router.use(enrollments);
router.use(transcripts);

export default router;
