import { mkdir, readdir, readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { createPool } from './config/database.js';

const normalize = (r) => ({ ...r, rowCount: r.affectedRows ?? r.rows?.length ?? 0 });
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export async function openDatabase({ memory = false } = {}) {
  if (process.env.DATABASE_URL && !memory) {
    const pool = createPool();
    try {
      await pool.query('SELECT 1');
    } catch (error) {
      await pool.end().catch(() => {});
      throw error;
    }
    return {
      kind: 'postgresql',
      query: (sql, args) => pool.query(sql, args),
      transaction: async (fn) => {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          const result = await fn({ query: (sql, args) => client.query(sql, args), exec: (sql) => client.query(sql) });
          await client.query('COMMIT');
          return result;
        } catch (error) {
          await client.query('ROLLBACK');
          throw error;
        } finally {
          client.release();
        }
      },
      close: () => pool.end(),
    };
  }
  if (process.env.NODE_ENV === 'production' && !memory) throw new Error('DATABASE_URL is required in production');
  const dir = resolve(process.env.IMPACTHUB_DATA_DIR || resolve(root, '.data', 'postgres'));
  if (!memory) await mkdir(dir, { recursive: true });
  const pg = await PGlite.create(memory ? 'memory://' : dir);
  return {
    kind: 'pglite',
    query: async (sql, args) => normalize(await pg.query(sql, args)),
    transaction: (fn) =>
      pg.transaction((tx) =>
        fn({
          kind: 'pglite',
          query: async (sql, args) => normalize(await tx.query(sql, args)),
          exec: (sql) => tx.exec(sql),
        }),
      ),
    close: () => pg.close(),
  };
}
export async function migrate(db, { migrations } = {}) {
  const dir = resolve(root, '..', 'database', 'migrations');
  await db.transaction(async (tx) => {
    if (db.kind === 'postgresql') await tx.query('SELECT pg_advisory_xact_lock(825611)');
    await tx.exec(
      'CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())',
    );
    const applied = new Set((await tx.query('SELECT name FROM schema_migrations')).rows.map((r) => r.name));
    const entries =
      migrations ??
      (await readdir(dir))
        .filter((f) => /^\d+.*\.sql$/.test(f))
        .sort()
        .map((name) => ({ name }));
    for (const { name: file, sql: bundledSql } of entries) {
      if (applied.has(file)) continue;
      let sql = bundledSql ?? (await readFile(resolve(dir, file), 'utf8'));
      // gen_random_uuid is built into PostgreSQL 13+; embedded PGlite has no pgcrypto extension by default.
      if (db.kind === 'pglite') sql = sql.replace(/CREATE EXTENSION IF NOT EXISTS pgcrypto;/i, '');
      await tx.exec(sql);
      await tx.query('INSERT INTO schema_migrations(name) VALUES ($1)', [file]);
    }
  });
}
export async function one(db, sql, args = []) {
  return (await db.query(sql, args)).rows[0];
}
export async function audit(db, user, action, type, id, details = {}) {
  await db.query('INSERT INTO audit_events(actor_id,action,entity_type,entity_id,details) VALUES ($1,$2,$3,$4,$5)', [
    user,
    action,
    type,
    id,
    JSON.stringify(details),
  ]);
}
