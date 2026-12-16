import bcrypt from 'bcrypt';
import { q } from '../../db.js';
import { config } from '../../config.js';
import { signToken } from '../../middleware/auth.js';

// A valid bcrypt hash keeps unknown-email attempts comparable to known users.
export const DUMMY_PASSWORD_HASH = '$2b$10$JQqgE30vfOrH5EGB6MOiL.aiBkdbuiBTK6Xx/HIEsOifmmFqonZfC';
export const authStats = { bcryptComparisons: 0 };

export function resetAuthStats() {
  authStats.bcryptComparisons = 0;
}

async function compare(password, hash) {
  authStats.bcryptComparisons += 1;
  return bcrypt.compare(password, hash);
}

export async function findUserByEmail(email, client) {
  const result = await q(client).query(
    'SELECT id, name, email, password_hash, role, student_no FROM users WHERE lower(email) = lower($1)',
    [email]);
  return result.rows[0] || null;
}

export async function findUserById(id, client) {
  const result = await q(client).query(
    'SELECT id, name, email, role, student_no FROM users WHERE id = $1',
    [id]);
  return result.rows[0] || null;
}

export function publicUser(user) {
  return {
    id: Number(user.id),
    name: user.name,
    role: user.role,
    email: user.email,
    studentNo: user.student_no ?? user.studentNo ?? null,
  };
}

export function authResponse(user) {
  const normalized = publicUser(user);
  return { token: signToken(normalized), user: normalized };
}

export async function authenticatePassword(email, password, client) {
  const user = await findUserByEmail(email, client);
  const valid = await compare(password, user?.password_hash || DUMMY_PASSWORD_HASH);
  return valid && user ? user : null;
}

export async function authenticateMockSso(email, client) {
  return findUserByEmail(email, client);
}

export async function mockAccounts(client) {
  const result = await q(client).query(
    'SELECT email, name, role FROM users ORDER BY name, id');
  return result.rows.map(({ email, name, role }) => ({ email, name, role }));
}

export { config };
