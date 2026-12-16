import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app, closePool, resetDb } from './helpers.js';

const PASSWORD = 'Kronos2026!'; // synthetic seed password
import { authStats, resetAuthStats } from '../src/modules/auth/service.js';
import { clearRateLimits } from '../src/modules/auth/routes.js';
import { config } from '../src/config.js';

beforeEach(async () => {
  await resetDb();
  clearRateLimits();
  resetAuthStats();
});

test('login returns the JWT and public user', async () => {
  const response = await request(app).post('/api/auth/login').send({ email: 'student@kronos.local', password: PASSWORD });
  assert.equal(response.status, 200);
  assert.equal(response.body.data.user.email, 'student@kronos.local');
  assert.equal(response.body.data.user.studentNo, '230200101');
  assert.ok(response.body.data.token);
});

test('wrong password is unauthenticated and unknown emails still bcrypt compare', async () => {
  const known = await request(app).post('/api/auth/login').set('X-Forwarded-For', '10.0.0.11')
    .send({ email: 'student@kronos.local', password: 'wrong' });
  const unknown = await request(app).post('/api/auth/login').set('X-Forwarded-For', '10.0.0.12')
    .send({ email: 'missing@kronos.local', password: 'wrong' });
  assert.equal(known.status, 401);
  assert.equal(unknown.status, 401);
  assert.equal(authStats.bcryptComparisons, 2);
});

test('the sixth failed login is rate limited before bcrypt', async () => {
  const ip = '10.0.0.13';
  for (let i = 0; i < 5; i += 1) {
    const response = await request(app).post('/api/auth/login').set('X-Forwarded-For', ip)
      .send({ email: `bad-${i}@kronos.local`, password: 'wrong' });
    assert.equal(response.status, 401);
  }
  const comparisons = authStats.bcryptComparisons;
  const blocked = await request(app).post('/api/auth/login').set('X-Forwarded-For', ip)
    .send({ email: 'another@kronos.local', password: 'wrong' });
  assert.equal(blocked.status, 429);
  assert.equal(blocked.body.error.code, 'TOO_MANY_ATTEMPTS');
  assert.equal(authStats.bcryptComparisons, comparisons);
});

test('parallel failures reserve the five available attempts before bcrypt', async () => {
  const responses = await Promise.all(Array.from({ length: 20 }, () => request(app)
    .post('/api/auth/login')
    .send({ email: 'parallel@kronos.local', password: 'wrong' })));
  assert.equal(responses.filter((response) => response.status === 401).length, 5);
  assert.equal(responses.filter((response) => response.status === 429).length, 15);
});

test('forwarded-for variants cannot create a second client identity behind loopback', async () => {
  const first = await request(app).post('/api/auth/login')
    .set('X-Forwarded-For', '198.51.100.8, 127.0.0.1')
    .send({ email: 'spoofed@kronos.local', password: 'wrong' });
  assert.equal(first.status, 401);
  const attempts = await Promise.all(Array.from({ length: 5 }, (_, index) => request(app)
    .post('/api/auth/login')
    .set('X-Forwarded-For', `${index + 1}.0.0.1, 127.0.0.1`)
    .send({ email: 'spoofed@kronos.local', password: 'wrong' })));
  assert.ok(attempts.some((response) => response.status === 429));
});

test('successful logins do not use up the attempts of their address', async () => {
  for (let i = 0; i < 12; i += 1) {
    const r = await request(app).post('/api/auth/login').send({ email: 'student@kronos.local', password: PASSWORD });
    assert.equal(r.status, 200);
  }
  if (config.mockSso) {
    for (let i = 0; i < 12; i += 1) {
      assert.equal((await request(app).post('/api/auth/sso/mock').send({ email: 'admin@kronos.local' })).status, 200);
    }
  }
});

test('mock SSO exists only when MOCK_SSO=true; protected endpoints reject missing tokens', async () => {
  const sso = await request(app).post('/api/auth/sso/mock').send({ email: 'admin@kronos.local' });
  const accounts = await request(app).get('/api/auth/sso/mock/accounts');
  if (config.mockSso) {
    assert.equal(sso.status, 200);
    assert.equal(sso.body.data.user.role, 'ADMIN');
    assert.equal(accounts.status, 200);
    assert.ok(accounts.body.data.some((x) => x.email === 'student@kronos.local'));
  } else {
    assert.equal(sso.status, 404);
    assert.equal(accounts.status, 404);
  }
  const protectedResponse = await request(app).get('/api/auth/me');
  assert.equal(protectedResponse.status, 401);
});

after(async () => closePool());
