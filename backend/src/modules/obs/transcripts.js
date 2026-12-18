import { Router } from 'express';
import { ok } from '../../http.js';
import { requireRole } from '../../middleware/auth.js';
import { transcriptScenario } from './transcripts.service.js';
import { closeCurrentTerm, getCurrentTerm, officialTranscript } from './terms.service.js';

const router = Router();

router.get('/students/me/transcript-scenario', requireRole('STUDENT'), async (req, res, next) => {
  try { return ok(res, await transcriptScenario(req.user.id)); } catch (err) { return next(err); }
});

router.get('/terms/current', async (_req, res, next) => {
  try { return ok(res, await getCurrentTerm()); } catch (err) { return next(err); }
});

router.post('/terms/current/close', requireRole('ADMIN'), async (_req, res, next) => {
  try { return ok(res, await closeCurrentTerm()); } catch (err) { return next(err); }
});

router.get('/students/me/transcript', requireRole('STUDENT'), async (req, res, next) => {
  try { return ok(res, await officialTranscript(req.user.id)); } catch (err) { return next(err); }
});

export default router;
