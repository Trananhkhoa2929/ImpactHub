import pg from 'pg';
import { env } from './env.js';

// DATE columns (campaign.deadline) stay 'YYYY-MM-DD' strings: the deadline is a Vietnam calendar date (PA3 §4.5),
// so it must not be shifted by the server time zone.
pg.types.setTypeParser(1082, (value) => value);
// BIGINT money columns in VND fit safely in a JS number (< 2^53).
pg.types.setTypeParser(20, (value) => Number(value));

// Lazy creation: running the empty API does not require a database yet.
export function createPool() {
  if (!env.databaseUrl) {
    throw new Error('Set DATABASE_URL in server/.env before connecting to PostgreSQL.');
  }
  return new pg.Pool({
    connectionString: env.databaseUrl,
    max: 5,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 10000,
  });
}

let sharedPool;
export function getPool() {
  sharedPool ??= createPool();
  return sharedPool;
}
