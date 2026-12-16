import express from 'express';
import { ok, errorHandler, notFound } from './http.js';
import { query } from './db.js';
import authRoutes from './modules/auth/routes.js';
import obsRoutes from './modules/obs/index.js';
import adminRoutes from './modules/admin/routes.js';
import { requireAuth } from './middleware/auth.js';

export function buildApp() {
  const app = express();
  app.set('trust proxy', 'loopback');
  // Request log: method, path, status, duration. No bodies, no headers (tokens stay out of the log).
  app.use((req, res, next) => {
    const t = process.hrtime.bigint();
    res.on('finish', () => {
      const ms = Number(process.hrtime.bigint() - t) / 1e6;
      console.log(`${new Date().toISOString()} ${req.method} ${req.originalUrl.split('?')[0]} ${res.statusCode} ${ms.toFixed(1)}ms`);
    });
    next();
  });
  app.use(express.json({ limit: '1mb' }));

  // Public health check: API is up and the database answers.
  app.get('/api/health', async (_req, res, next) => {
    try {
      await query('SELECT 1');
      ok(res, { status: 'ok' });
    } catch (e) { next(e); }
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/obs', requireAuth, obsRoutes);
  app.use('/api/admin', requireAuth, adminRoutes);
  // Module routers are added by their stories (one Express app, modular monolith).
  //   app.use('/api/lms', requireAuth, lmsRoutes);               // US-05 .. US-10
  //   app.use('/api/notifications', requireAuth, notificationRoutes); // US-12
  // Every /api route except login needs a valid JWT (requireAuth); roles via requireRole.

  app.use('/api', notFound);
  app.use(errorHandler);
  return app;
}
