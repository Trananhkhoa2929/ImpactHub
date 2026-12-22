import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createServerlessApp } from '../index.js';
import { validateDeploymentEnv } from '../src/deployment/vercel-app.js';
import { migrations } from '../src/deployment/migrations.generated.js';
import { openDatabase, migrate } from '../src/db.js';
import { readdir, readFile } from 'node:fs/promises';

const config = {
  DATABASE_URL: 'postgresql://demo:fake@db.example.com/demo?sslmode=require',
  JWT_SECRET: 'x'.repeat(48),
  CLOUDINARY_URL: 'cloudinary://fake:fake@demo',
  CLIENT_ORIGIN: 'https://web.example.com',
  PUBLIC_API_URL: 'https://api.example.com',
};

test('Vercel validates credentials, HTTPS and same-origin Google callback without leaking secrets', () => {
  assert.doesNotThrow(() => validateDeploymentEnv(config));
  assert.throws(() => validateDeploymentEnv({ ...config, PAY_SANDBOX_HOSTED: 'true' }), /PAY_SANDBOX_VNPAY_HASH_SECRET/);
  assert.doesNotThrow(() => validateDeploymentEnv({ ...config, PAY_SANDBOX_HOSTED: 'true', PAY_SANDBOX_VNPAY_HASH_SECRET: 'ab'.repeat(32) }));
  assert.throws(() => validateDeploymentEnv({}), /DATABASE_URL.*JWT_SECRET.*CLOUDINARY_URL.*CLIENT_ORIGIN/);
  assert.throws(() => validateDeploymentEnv({ ...config, DATABASE_URL: 'postgresql://a:b@localhost/db?sslmode=require' }), /DATABASE_URL/);
  assert.throws(() => validateDeploymentEnv({ ...config, CLIENT_ORIGIN: 'http://localhost:3001' }), /CLIENT_ORIGIN/);
  assert.throws(() => validateDeploymentEnv({ ...config, GOOGLE_CLIENT_ID: 'test' }), /Google OAuth/i);
  assert.doesNotThrow(() => validateDeploymentEnv({ ...config, GOOGLE_CLIENT_ID: 'fake', GOOGLE_CLIENT_SECRET: 'fake', GOOGLE_REDIRECT_URI: 'https://web.example.com/api/auth/google/callback' }));
});

test('packaged migrations match canonical SQL and apply idempotently', async () => {
  const dir = new URL('../../database/migrations/', import.meta.url);
  const names = (await readdir(dir)).filter(name => /^\d+.*\.sql$/.test(name)).sort();
  assert.deepEqual(migrations.map(m => m.name), names);
  for (const m of migrations) assert.equal(m.sql, (await readFile(new URL(m.name, dir), 'utf8')).replace(/\r\n/g, '\n'));
  const db = await openDatabase({ memory: true });
  try {
    await migrate(db, { migrations });
    await migrate(db, { migrations });
    const result = await db.query('SELECT name FROM schema_migrations ORDER BY name');
    assert.deepEqual(result.rows.map(row => row.name), names);
  } finally { await db.close(); }
});

test('serverless handler fails closed, retries initialization, and reuses a warm handler', async () => {
  let attempts = 0;
  const app = createServerlessApp(async () => {
    if (++attempts === 1) throw new Error('private test secret');
    const inner = express();
    inner.use(express.json());
    inner.get('/api/health', (_, res) => res.json({ status: 'ok' }));
    inner.post('/api/echo', (req, res) => res.json(req.body));
    return inner;
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  try {
    const failed = await fetch(origin + '/api/health');
    assert.equal(failed.status, 503);
    assert.doesNotMatch(await failed.text(), /private test secret/);
    const responses = await Promise.all([fetch(origin + '/api/health'), fetch(origin + '/api/health')]);
    for (const response of responses) assert.deepEqual(await response.json(), { status: 'ok' });
    const echo = await fetch(origin + '/api/echo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"hello":true}' });
    assert.deepEqual(await echo.json(), { hello: true });
    assert.equal(attempts, 2);
  } finally { await new Promise(resolve => server.close(resolve)); }
});
