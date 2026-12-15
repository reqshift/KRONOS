import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app, resetDb, closePool } from './helpers.js';
import { pool } from '../src/db.js';

before(resetDb);
after(closePool);

test('health: API up and database reachable', async () => {
  const r = await request(app).get('/api/health');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { data: { status: 'ok' } });
});

test('unknown /api route uses the error envelope', async () => {
  const r = await request(app).get('/api/nope');
  assert.equal(r.status, 404);
  assert.equal(r.body.error.code, 'NOT_FOUND');
});

test('schema has the 12 tables', async () => {
  const { rows } = await pool.query(
    "SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'");
  assert.equal(rows[0].n, 12);
});

test('seed has at least one student, one professor and one admin', async () => {
  const { rows } = await pool.query('SELECT role, count(*)::int AS n FROM users GROUP BY role');
  const by = Object.fromEntries(rows.map((r) => [r.role, r.n]));
  for (const role of ['STUDENT', 'PROFESSOR', 'ADMIN']) assert.ok(by[role] >= 1, role);
});
