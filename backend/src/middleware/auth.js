import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { AppError } from '../http.js';

/** Verifies the Bearer JWT; sets req.user = { id: Number, role }. */
export function requireAuth(req, _res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return next(new AppError(401, 'UNAUTHENTICATED', 'Missing token.'));
  try {
    const p = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
    req.user = { id: Number(p.sub), role: p.role };
    return next();
  } catch {
    return next(new AppError(401, 'UNAUTHENTICATED', 'Invalid or expired token.'));
  }
}

export const requireRole = (...roles) => (req, _res, next) =>
  roles.includes(req.user?.role)
    ? next()
    : next(new AppError(403, 'FORBIDDEN', 'Insufficient role.'));

export const signToken = (user) =>
  jwt.sign({ sub: String(user.id), role: user.role }, config.jwtSecret, { algorithm: 'HS256', expiresIn: config.jwtTtl });
