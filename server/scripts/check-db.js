import { openDatabase } from '../src/db.js';

let db;
try {
  db = await openDatabase();
  await db.query('SELECT 1');
  console.log(`Database connection OK (${db.kind}). No migrations or seed data were applied.`);
} catch (error) {
  console.error(`Database connection failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await db?.close();
}
