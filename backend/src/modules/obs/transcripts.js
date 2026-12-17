import { Router } from 'express';
import { ok } from '../../http.js';
import { requireRole } from '../../middleware/auth.js';
import { transcriptScenario } from './transcripts.service.js';

const router = Router();

router.get('/students/me/transcript-scenario', requireRole('STUDENT'), async (req, res, next) => {
  try { return ok(res, await transcriptScenario(req.user.id)); } catch (err) { return next(err); }
});

export default router;
