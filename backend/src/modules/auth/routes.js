import { Router } from 'express';
import { config } from '../../config.js';
import { AppError, ok } from '../../http.js';
import { requireAuth } from '../../middleware/auth.js';
import {
  authResponse,
  authenticateMockSso,
  authenticatePassword,
  findUserById,
  mockAccounts,
} from './service.js';
import {
  clearRateLimits,
  isRateLimited,
  releaseFailure,
  resetRateLimit,
  reserveFailures,
} from './rateLimit.js';

const router = Router();
const failureMessage = 'Invalid email or password.';

function validation(details) {
  return new AppError(400, 'VALIDATION_ERROR', 'The provided data is invalid.', details);
}

function emailFrom(req) {
  return typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
}

function keys(req, email) {
  return [`ip:${req.ip}`, `email:${email}`];
}

function checkLimits(req, email) {
  if (!reserveFailures(keys(req, email))) {
    throw new AppError(429, 'TOO_MANY_ATTEMPTS', 'Too many failed attempts. Try again later.');
  }
}

function checkSsoLimit(req) {
  if (!reserveFailures([`ip:${req.ip}`])) {
    throw new AppError(429, 'TOO_MANY_ATTEMPTS', 'Too many failed attempts. Try again later.');
  }
}

function failedLogin(req, email) {
  throw new AppError(401, 'UNAUTHENTICATED', failureMessage);
}

function loginValidation(body) {
  const details = [];
  if (typeof body?.email !== 'string' || !body.email.trim()) {
    details.push({ field: 'email', message: 'Email is required.' });
  }
  if (typeof body?.password !== 'string' || !body.password) {
    details.push({ field: 'password', message: 'Password is required.' });
  }
  return details;
}

router.post('/login', async (req, res, next) => {
  try {
    const details = loginValidation(req.body);
    if (details.length) throw validation(details);
    const email = emailFrom(req);
    checkLimits(req, email);
    const user = await authenticatePassword(email, req.body.password);
    if (!user) failedLogin(req, email);
    // Success: the reserved slots were not failures. Clear the email key, give the IP slot back.
    resetRateLimit(`email:${email}`);
    releaseFailure(`ip:${req.ip}`);
    return ok(res, authResponse(user));
  } catch (err) {
    return next(err);
  }
});

if (config.mockSso) {
  router.post('/sso/mock', async (req, res, next) => {
    try {
      const email = emailFrom(req);
      if (!email) throw validation([{ field: 'email', message: 'Email is required.' }]);
      checkSsoLimit(req);
      const user = await authenticateMockSso(email);
      if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Invalid email or password.');
      releaseFailure(`ip:${req.ip}`);
      return ok(res, authResponse(user));
    } catch (err) {
      return next(err);
    }
  });

  router.get('/sso/mock/accounts', async (_req, res, next) => {
    try {
      return ok(res, await mockAccounts());
    } catch (err) {
      return next(err);
    }
  });
}

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await findUserById(req.user.id);
    if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Invalid or expired token.');
    return ok(res, authResponse(user).user);
  } catch (err) {
    return next(err);
  }
});

export { clearRateLimits };
export default router;
