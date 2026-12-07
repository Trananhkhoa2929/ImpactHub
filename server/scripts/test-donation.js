import { spawnSync } from 'node:child_process';

// Integration tests create/drop only their own temporary schema, never public.
const url = process.env.DONATION_TEST_DATABASE_URL || process.env.DATABASE_URL;
if (!url) {
  console.error('Set DATABASE_URL or DONATION_TEST_DATABASE_URL to run donation tests.');
  process.exitCode = 1;
} else {
  const result = spawnSync(process.execPath, ['--test', 'test/donation.test.js', 'test/vnpay-adapter.test.js', 'test/donation-api.integration.test.js'], {
    env: { ...process.env, DONATION_TEST_DATABASE_URL: url }, stdio: 'inherit',
  });
  process.exitCode = result.status ?? 1;
}
