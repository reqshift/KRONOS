/** Convert a clock time to minutes since midnight. */
export function toMinutes(time) {
  if (typeof time === 'number') return time;
  const parts = String(time).split(':');
  return Number(parts[0]) * 60 + Number(parts[1]);
}

/** Scan new sessions and existing sessions, returning the first half-open overlap. */
export function findConflict(newSessions, existing, opts = {}) {
  const incoming = newSessions.map((session) => ({
    session,
    day: Number(session.dayOfWeek),
    start: toMinutes(session.startTime),
    end: toMinutes(session.endTime),
  }));
  const enrolled = existing.map((session) => ({
    session,
    day: Number(session.dayOfWeek),
    start: toMinutes(session.startTime),
    end: toMinutes(session.endTime),
  }));
  const counter = opts.counter;

  for (const a of incoming) {
    for (const b of enrolled) {
      if (counter) counter.ops = (counter.ops || 0) + 1;
      if (a.day === b.day && a.start < b.end && b.start < a.end) return b.session;
    }
  }
  return null;
}
