import { Router } from 'express';
import { q } from '../../db.js';
import { ok } from '../../http.js';
import { validation } from '../../lib/validation.js';
import { requireRole } from '../../middleware/auth.js';

const router = Router();
const ROLES = new Set(['PROFESSOR', 'STUDENT']);

/** GET /api/admin/users?role=PROFESSOR|STUDENT (role required). No user CRUD in the MVP. */
router.get('/users', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const { role } = req.query;
    if (!ROLES.has(role)) throw validation([{ field: 'role', message: 'role must be PROFESSOR or STUDENT.' }]);
    const result = await q().query(
      'SELECT id, name, email, role, student_no FROM users WHERE role = $1 ORDER BY name, id', [role]);
    return ok(res, result.rows.map((r) => ({ id: Number(r.id), name: r.name, email: r.email, role: r.role, studentNo: r.student_no })));
  } catch (err) { return next(err); }
});

export default router;
