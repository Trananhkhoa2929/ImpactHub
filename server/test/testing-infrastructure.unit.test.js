import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const runner = fileURLToPath(new URL('../scripts/run-tests.js', import.meta.url));
const campaign = 'postgresql://test:fake@127.0.0.1:5432/impacthub_test';
const donation = 'postgresql://test:fake@127.0.0.1:5432/impacthub_donation_test';

// Every input below must fail BEFORE discovery or opening a database connection.
const cases = [
  ['missing URLs', { TEST_DATABASE_URL: '', DONATION_TEST_DATABASE_URL: '' }, /Set both PostgreSQL test URLs/],
  ['remote host', { TEST_DATABASE_URL: 'postgresql://test:fake@example.com/impacthub_test' }, /must use a local PostgreSQL database/],
  ['development database', { TEST_DATABASE_URL: 'postgresql://test:fake@localhost/impacthub_dev' }, /must use a local PostgreSQL database/],
  ['query override', { TEST_DATABASE_URL: campaign + '?host=example.com' }, /must use a local PostgreSQL database/],
  ['shared test database through host aliases', { DONATION_TEST_DATABASE_URL: 'postgresql://test:fake@localhost:5432/impacthub_test' }, /Use two different PostgreSQL test databases/],
  ['development URL reuse', { DATABASE_URL: 'postgresql://other:fake@localhost:5432/impacthub_test' }, /must not point at DATABASE_URL/],
  ['malformed URL', { TEST_DATABASE_URL: 'not-a-url-with-secret' }, /must be a valid local PostgreSQL test URL/],
];
for (const [name, overrides, message] of cases) {
  test(`database guard rejects ${name}`, () => {
    const result = spawnSync(process.execPath, [runner, 'postgres'], {
      env: { ...process.env, DATABASE_URL: '', TEST_DATABASE_URL: campaign, DONATION_TEST_DATABASE_URL: donation, ...overrides },
      encoding: 'utf8', timeout: 10_000,
    });
    assert.equal(result.error, undefined);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, message);
    assert.doesNotMatch(result.stdout, /Running postgres:/);
  });
}
