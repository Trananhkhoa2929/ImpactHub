const args = process.argv.slice(2);
const pglite = args.length === 1 && args[0] === '--pglite';
const url = process.env.DATABASE_URL?.trim();
let db;
try {
  if (args.length && !pglite) throw new Error('Usage: npm run db:check [-- --pglite]');
  if (pglite) {
    if (url) throw new Error('DATABASE_URL is set. Remove --pglite to check PostgreSQL.');
    if (process.env.NODE_ENV === 'production') throw new Error('PGlite is for local development only.');
    // Never open the app data directory: another process may already own it.
    const { openDatabase } = await import('../src/db.js');
    db = await openDatabase({ memory: true });
    await db.query('SELECT 1');
    console.log('PGlite in-memory smoke check OK. PostgreSQL and the persistent PGlite directory were not checked or modified.');
  } else {
    if (!url) {
      throw new Error('DATABASE_URL is not set; PostgreSQL was not checked. For an intentional local PGlite smoke check, run npm run db:check -- --pglite.');
    }
    const parsed = new URL(url);
    if (!['postgres:', 'postgresql:'].includes(parsed.protocol) || !parsed.hostname || !parsed.pathname.slice(1)) {
      throw new Error('DATABASE_URL must be a PostgreSQL URL with an explicit host and database name.');
    }
    // PostgreSQL-only connection check; this path cannot fall back to PGlite.
    const { createPool } = await import('../src/config/database.js');
    db = createPool();
    await db.query('SELECT 1');
    console.log('PostgreSQL connection OK. No migrations or seed data were applied.');
  }
} catch (error) {
  console.error(`Database check failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  if (db) {
    if (pglite) await db.close();
    else await db.end();
  }
}
