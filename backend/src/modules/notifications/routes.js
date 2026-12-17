import { Router } from 'express';
import { AppError, ok } from '../../http.js';
import { requireRole } from '../../middleware/auth.js';
import { parseId } from '../../lib/validation.js';
import { getNotification, listNotifications, markNotificationRead, unreadNotificationCount } from './service.js';

const router = Router();
const asyncRoute = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

router.use(requireRole('STUDENT'));

router.get('/', asyncRoute(async (req, res) => ok(res, await listNotifications(req.user.id))));

router.get('/unread-count', asyncRoute(async (req, res) => (
  ok(res, { count: await unreadNotificationCount(req.user.id) })
)));

router.get('/:id', asyncRoute(async (req, res) => (
  ok(res, await getNotification(parseId(req.params.id, 'notificationId'), req.user.id))
)));

router.patch('/:id/read', asyncRoute(async (req, res) => {
  if (req.body?.isRead !== undefined && req.body.isRead !== true) {
    throw new AppError(400, 'VALIDATION_ERROR', 'isRead must be true.');
  }
  return ok(res, await markNotificationRead(parseId(req.params.id, 'notificationId'), req.user.id));
}));

export default router;
