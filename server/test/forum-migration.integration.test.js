import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { migrate, openDatabase } from '../src/db.js';

const target = '0008_forum_publish_at_once.sql';
const directory = new URL('../../database/migrations/', import.meta.url);

test('0008 publishes waiting posts, keeps rejected posts out of public view and removes both states', async t => {
  const db = await openDatabase({ memory: true });
  t.after(() => db.close());
  await db.query('CREATE TABLE schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
  for (const name of (await readdir(directory)).filter(file => file.endsWith('.sql')).sort()) {
    if (name >= target) continue;
    const sql = (await readFile(new URL(name, directory), 'utf8')).replace(/CREATE EXTENSION IF NOT EXISTS pgcrypto;/i, '');
    await db.transaction(tx => tx.exec(sql));
    await db.query('INSERT INTO schema_migrations(name) VALUES ($1)', [name]);
  }
  const { rows: [{ id: author }] } = await db.query(
    "INSERT INTO user_account (full_name, email, password_hash) VALUES ('Author', 'author@impacthub.test', 'x') RETURNING id");
  for (const status of ['PENDING', 'REJECTED', 'PUBLISHED', 'HIDDEN', 'REMOVED', 'DELETED']) {
    await db.query('INSERT INTO post (author_id, content, status) VALUES ($1, $2, $3)', [author, status, status]);
  }
  await migrate(db);
  const { rows } = await db.query('SELECT content, status FROM post');
  assert.deepEqual(Object.fromEntries(rows.map(row => [row.content, row.status])), {
    PENDING: 'PUBLISHED', REJECTED: 'HIDDEN', PUBLISHED: 'PUBLISHED', HIDDEN: 'HIDDEN', REMOVED: 'REMOVED', DELETED: 'DELETED',
  });
  const { rows: [created] } = await db.query("INSERT INTO post (author_id, content) VALUES ($1, 'New') RETURNING status", [author]);
  assert.equal(created.status, 'PUBLISHED');
  for (const status of ['PENDING', 'REJECTED']) {
    await assert.rejects(db.query('INSERT INTO post (author_id, content, status) VALUES ($1, $2, $2)', [author, status]), /post_status_check/);
  }
});
