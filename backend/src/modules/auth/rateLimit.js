const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;
const failures = new Map();

function current(key, now = Date.now()) {
  const entry = failures.get(key);
  if (!entry || now - entry.startedAt >= WINDOW_MS) {
    failures.delete(key);
    return null;
  }
  return entry;
}

export function isRateLimited(key, now = Date.now()) {
  return (current(key, now)?.count || 0) >= MAX_FAILURES;
}

export function recordFailure(key, now = Date.now()) {
  const entry = current(key, now);
  if (entry) entry.count += 1;
  else failures.set(key, { startedAt: now, count: 1 });
}

// Reserve a failure slot synchronously before any asynchronous password work.
export function reserveFailure(key, now = Date.now()) {
  if (isRateLimited(key, now)) return false;
  recordFailure(key, now);
  return true;
}

export function reserveFailures(keys, now = Date.now()) {
  if (keys.some((key) => isRateLimited(key, now))) return false;
  keys.forEach((key) => recordFailure(key, now));
  return true;
}

/** Give back a reserved slot (the attempt succeeded, so it was not a failure). */
export function releaseFailure(key, now = Date.now()) {
  const entry = current(key, now);
  if (entry) entry.count = Math.max(0, entry.count - 1);
}

export function resetRateLimit(key) {
  failures.delete(key);
}

export function clearRateLimits() {
  failures.clear();
}

export const rateLimitConstants = { WINDOW_MS, MAX_FAILURES };
