import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { as, closePool, resetDb, tokenFor } from './helpers.js';

let professor; let student; let otherStudent;

before(async () => {
  await resetDb();
  professor = as(await tokenFor('professor@kronos.local'));
  student = as(await tokenFor('student@kronos.local'));
  otherStudent = as(await tokenFor('duru@kronos.local'));
});

after(closePool);

test('publishing an assignment creates notifications only for approved course students', async () => {
  const beforeMine = (await student.get('/api/notifications')).body.data;
  const beforeOther = (await otherStudent.get('/api/notifications')).body.data;
  const beforeUnread = (await student.get('/api/notifications/unread-count')).body.data.count;
  const draft = await professor.post('/api/lms/courses/1/assignments').send({
    title: 'Notification test', deadline: '2030-01-01T00:00:00Z',
  });
  assert.equal(draft.status, 201);
  const published = await professor.patch(`/api/lms/assignments/${draft.body.data.id}/status`).send({ status: 'Published' });
  assert.equal(published.status, 200);

  const mine = await student.get('/api/notifications');
  assert.equal(mine.status, 200);
  assert.equal(mine.body.data.length, beforeMine.length + 1);
  const created = mine.body.data.find((item) => item.message === 'SENG330: "Notification test" was published. Deadline: 2030-01-01T00:00:00.000Z');
  assert.ok(created);
  assert.equal(created.isRead, false);
  assert.deepEqual((await student.get('/api/notifications/unread-count')).body.data, { count: beforeUnread + 1 });
  assert.equal((await otherStudent.get('/api/notifications')).body.data.length, beforeOther.length);

  const notificationId = created.id;
  assert.equal((await otherStudent.get(`/api/notifications/${notificationId}`)).status, 403);
  assert.equal((await otherStudent.patch(`/api/notifications/${notificationId}/read`).send({ isRead: true })).status, 403);
  assert.equal((await student.get(`/api/notifications/${notificationId}`)).body.data.isRead, false);
  const read = await student.patch(`/api/notifications/${notificationId}/read`).send({ isRead: true });
  assert.equal(read.status, 200);
  assert.equal(read.body.data.isRead, true);
  assert.deepEqual((await student.get('/api/notifications/unread-count')).body.data, { count: beforeUnread });
});

test('a failed repeat publish does not create another notification', async () => {
  const draft = await professor.post('/api/lms/courses/1/assignments').send({
    title: 'Publish once', deadline: '2030-01-01T00:00:00Z',
  });
  const path = `/api/lms/assignments/${draft.body.data.id}/status`;
  assert.equal((await professor.patch(path).send({ status: 'Published' })).status, 200);
  const beforeFailure = (await student.get('/api/notifications')).body.data.length;
  const rejected = await professor.patch(path).send({ status: 'Published' });
  assert.equal(rejected.status, 409);
  assert.equal((await student.get('/api/notifications')).body.data.length, beforeFailure);
});
