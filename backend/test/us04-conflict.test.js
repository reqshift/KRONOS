import test from 'node:test';
import assert from 'node:assert/strict';
import { findConflict, toMinutes } from '../src/lib/algo/conflict.js';

test('conflict algorithm uses half-open intervals and preserves first-match order', () => {
  assert.equal(toMinutes('09:30'), 570);
  assert.equal(toMinutes('09:30:00'), 570);
  assert.equal(toMinutes(600), 600);
  const existing = [
    { courseCode: 'FIRST', dayOfWeek: 3, startTime: '10:30', endTime: '11:50' },
    { courseCode: 'SECOND', dayOfWeek: 3, startTime: '10:00', endTime: '12:00' },
  ];
  assert.equal(findConflict([{ dayOfWeek: 3, startTime: '11:50', endTime: '12:30' }], [existing[0]]), null);
  assert.equal(findConflict([{ dayOfWeek: 3, startTime: '11:00', endTime: '12:30' }], existing).courseCode, 'FIRST');
  assert.equal(findConflict([{ dayOfWeek: 2, startTime: '10:00', endTime: '12:00' }], existing), null);
  const counter = { ops: 0 };
  findConflict([{ dayOfWeek: 3, startTime: '09:00', endTime: '09:30' }, { dayOfWeek: 3, startTime: '11:00', endTime: '12:30' }], existing, { counter });
  assert.equal(counter.ops, 3);
});
