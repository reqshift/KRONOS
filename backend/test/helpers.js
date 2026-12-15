import { readFile } from 'node:fs/promises';
import request from 'supertest';
import { pool } from '../src/db.js';
import { buildApp } from '../src/app.js';
import { signToken } from '../src/middleware/auth.js';

export const app = buildApp();

/** Recreate schema + seed (tests run sequentially, --test-concurrency=1). */
export async function resetDb() {
  const schema = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8');
  const seed = await readFile(new URL('../db/seed.sql', import.meta.url), 'utf8');
  await pool.query(schema);
  await pool.query(seed);
}

/** JWT for a seeded user, looked up by email (until US-01 adds the login endpoint). */
export async function tokenFor(email) {
  const { rows } = await pool.query('SELECT id, role FROM users WHERE email = $1', [email]);
  if (!rows[0]) throw new Error(`no seeded user ${email}`);
  return signToken(rows[0]);
}

export const as = (token) => ({
  get: (u) => request(app).get(u).set('Authorization', `Bearer ${token}`),
  post: (u) => request(app).post(u).set('Authorization', `Bearer ${token}`),
  put: (u) => request(app).put(u).set('Authorization', `Bearer ${token}`),
  patch: (u) => request(app).patch(u).set('Authorization', `Bearer ${token}`),
  delete: (u) => request(app).delete(u).set('Authorization', `Bearer ${token}`),
});

export async function closePool() { await pool.end(); }
