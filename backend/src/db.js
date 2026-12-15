import pg from 'pg';
import { config } from './config.js';

export const pool = new pg.Pool({ connectionString: config.databaseUrl, max: 10 });

/** Query counter (every query sent to PostgreSQL, incl. BEGIN/COMMIT/ROLLBACK); useful in tests to catch N+1 patterns. */
export const stats = { queries: 0 };

export async function query(text, params) {
  stats.queries++;
  return pool.query(text, params);
}

/** Wrap a client so every query is counted. */
function counted(client) {
  return {
    query: (text, params) => { stats.queries++; return client.query(text, params); },
  };
}

/** Run fn(client) inside BEGIN/COMMIT; ROLLBACK on any throw. */
export async function withTx(fn) {
  const raw = await pool.connect();
  const client = counted(raw);
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch { /* connection already broken */ }
    throw err;
  } finally {
    raw.release();
  }
}

/** Use the given transaction client, or the pool. */
export const q = (client) => client ?? { query };
