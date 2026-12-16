import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { as, closePool, resetDb, tokenFor } from './helpers.js';
import { config } from '../src/config.js';
import { requireAuth, requireRole } from '../src/middleware/auth.js';
import { errorHandler } from '../src/http.js';

let admin; let professor; let student;

// An isolated test-only route verifies the middleware before SCRUM-26 adds real protected endpoints.
// This route is deliberately not registered in the production buildApp().
const roleTestApp = express();
roleTestApp.get('/api/test/admin-only', requireAuth, requireRole('ADMIN'), (_req, res) =>
  res.status(200).json({ data: { ok: true } }));
roleTestApp.use(errorHandler);

before(async () => {
  await resetDb();
  admin = await tokenFor('admin@kronos.local');
  professor = await tokenFor('professor@kronos.local');
  student = await tokenFor('student@kronos.local');
});

after(closePool);

test('admin-only test route allows ADMIN and rejects PROFESSOR and STUDENT', async () => {
  for (const [role, token] of [['ADMIN', admin], ['PROFESSOR', professor], ['STUDENT', student]]) {
    const response = await request(roleTestApp)
      .get('/api/test/admin-only')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(response.status, role === 'ADMIN' ? 200 : 403, role);
    if (role !== 'ADMIN') assert.equal(response.body.error.code, 'FORBIDDEN');
  }
});

test('real admin-only endpoints reject PROFESSOR and STUDENT', async () => {
  const endpoints = [
    {
      method: 'post',
      path: '/api/obs/courses',
      expectedAdminStatus: 201,
      body: {
        code: 'ROLEACCESS26',
        name: 'Role access test course',
        professorId: 2,
        schedules: [{ dayOfWeek: 6, startTime: '09:00', endTime: '10:00' }],
      },
    },
    {
      method: 'get',
      path: '/api/admin/users?role=PROFESSOR',
      expectedAdminStatus: 200,
    },
  ];

  for (const endpoint of endpoints) {
    for (const [role, client] of [['ADMIN', admin], ['PROFESSOR', professor], ['STUDENT', student]]) {
      const requestBuilder = as(client)[endpoint.method](endpoint.path);
      if (endpoint.body) requestBuilder.send(endpoint.body);
      const response = await requestBuilder;
      assert.equal(response.status, role === 'ADMIN' ? endpoint.expectedAdminStatus : 403, `${role} ${endpoint.method.toUpperCase()} ${endpoint.path}`);
      if (role !== 'ADMIN') assert.equal(response.body.error.code, 'FORBIDDEN');
    }
  }

  // The catalog is intentionally available to every signed-in role; its create endpoint is admin-only.
  for (const client of [admin, professor, student]) {
    assert.equal((await as(client).get('/api/obs/courses')).status, 200);
  }
});

test('test route rejects missing, wrongly signed, none-algorithm, and expired tokens', async () => {
  const wrongSecret = jwt.sign({ sub: '1', role: 'ADMIN' }, 'not-the-configured-secret', { algorithm: 'HS256' });
  const none = [Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url'),
    Buffer.from(JSON.stringify({ sub: '1', role: 'ADMIN' })).toString('base64url'), ''].join('.');
  const expired = jwt.sign({ sub: '1', role: 'ADMIN', exp: Math.floor(Date.now() / 1000) - 60 }, config.jwtSecret, { algorithm: 'HS256' });
  for (const token of [null, wrongSecret, none, expired]) {
    const requestBuilder = request(roleTestApp).get('/api/test/admin-only');
    if (token) requestBuilder.set('Authorization', `Bearer ${token}`);
    const response = await requestBuilder;
    assert.equal(response.status, 401);
    assert.equal(response.body.error.code, 'UNAUTHENTICATED');
  }
});
