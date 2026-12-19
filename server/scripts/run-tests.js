import { readdir, readFile } from 'node:fs/promises';
import { resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { parseEnv } from 'node:util';

// Keep node:test and the existing test/ layout. New modules use explicit suffixes.
const root = fileURLToPath(new URL('../', import.meta.url));
const mode = process.argv[2] || 'all';
if (!['unit', 'integration', 'postgres', 'all'].includes(mode)) throw new Error(`Unknown test suite: ${mode}`);
const env = { ...process.env };
try {
  const local = parseEnv(await readFile(resolve(root, '.env.test'), 'utf8'));
  for (const [key, value] of Object.entries(local)) env[key] ??= value;
} catch (error) { if (error.code !== 'ENOENT') throw error; }

function validateDatabase(value, name) {
  let url;
  try { url = new URL(value); } catch { throw new Error(`${name} must be a valid local PostgreSQL test URL.`); }
  const database = decodeURIComponent(url.pathname.slice(1));
  if (!['postgres:', 'postgresql:'].includes(url.protocol) ||
      !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || url.search || url.hash ||
      !/(^|[_-])test([_-]|$)/i.test(database) || /(^|[_-])(prod|production|dev|development)([_-]|$)/i.test(database)) {
    throw new Error(`${name} must use a local PostgreSQL database with a separate 'test' name segment, e.g. impacthub_test.`);
  }
  for (const shared of [process.env.DATABASE_URL, env.DATABASE_URL]) {
    if (!shared) continue;
    let other;
    try { other = new URL(shared); } catch { throw new Error('DATABASE_URL is invalid; clear it before running PostgreSQL tests.'); }
    const sameHost = url.hostname === other.hostname || ['localhost', '127.0.0.1', '[::1]'].includes(other.hostname);
    if (sameHost && (url.port || '5432') === (other.port || '5432') && url.pathname === other.pathname) {
      throw new Error(`${name} must not point at DATABASE_URL.`);
    }
  }
  return `loopback:${url.port || '5432'}/${database}`;
}
const pgNames = ['TEST_DATABASE_URL', 'DONATION_TEST_DATABASE_URL'];
const needsPostgres = mode === 'postgres';
if (needsPostgres || (mode === 'all' && pgNames.some(name => env[name]))) {
  for (const name of pgNames) {
    if (!env[name]) throw new Error(`Set both PostgreSQL test URLs in server/.env.test before running PostgreSQL tests. Missing ${name}.`);
  }
  const databases = pgNames.map(name => validateDatabase(env[name], name));
  if (databases[0] === databases[1]) throw new Error('Use two different PostgreSQL test databases: the campaign suite resets public.');
}
// Never load .env or let tests fall back to persistent development data/services.
delete env.DATABASE_URL;
env.NODE_ENV = 'test';
env.CLOUDINARY_URL = '';
env.JWT_SECRET = 'testing-only-secret-not-for-deployment';

const legacy = {
  'campaign.test.js': 'unit',
  'donation.test.js': 'unit',
  'vnpay-adapter.test.js': 'unit',
  'integrated-workflows.test.js': 'integration',
  'qa-regression.test.js': 'integration',
  'campaign-api.integration.test.js': 'postgres',
  'donation-api.integration.test.js': 'postgres',
};
async function discover(dir) {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = resolve(dir, entry.name);
    if (entry.isDirectory()) files.push(...await discover(path));
    else if (entry.name.endsWith('.test.js')) {
      const kind = legacy[relative(resolve(root, 'test'), path).replaceAll('\\', '/')] ||
        (entry.name.endsWith('.unit.test.js') ? 'unit' : entry.name.endsWith('.postgres.test.js') ? 'postgres' : entry.name.endsWith('.integration.test.js') ? 'integration' : null);
      if (!kind) throw new Error(`Give ${entry.name} a .unit.test.js, .integration.test.js or .postgres.test.js suffix.`);
      if (kind === mode || (mode === 'all' && (kind !== 'postgres' || pgNames.every(name => env[name])))) files.push(path);
    }
  }
  return files.sort();
}
const files = await discover(resolve(root, 'test'));
if (!files.length) throw new Error(`No ${mode} tests discovered.`);
if (mode === 'all' && !pgNames.some(name => env[name])) {
  console.log('PostgreSQL suites not selected: configure .env.test and run npm run test:integration:postgres. Local integration uses isolated PGlite.');
}
console.log(`Running ${mode}: ${files.length} test files`);
const child = spawn(process.execPath, ['--test', ...files], { cwd: root, env, stdio: 'inherit' });
child.on('error', error => { console.error(error.message); process.exitCode = 1; });
child.on('exit', (code, signal) => { process.exitCode = signal ? 1 : code ?? 1; });
