import { openDatabase } from '../src/db.js';

let db;
try {
  db = await openDatabase();
  await db.query('SELECT 1');
  console.log(db.kind + ' connection OK.');
} catch (error) {
  console.error(`Database connection failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await db?.close();
}
