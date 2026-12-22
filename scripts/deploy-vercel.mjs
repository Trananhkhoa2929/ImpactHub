// Deployment from the exact committed PA5 branch; no GitHub/Vercel Git app required.
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { setTimeout as sleep } from 'node:timers/promises';
import { validateDeploymentEnv } from '../server/src/deployment/vercel-app.js';
import { reportGoogleLogin } from './check-google-login.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const git = (args, options = {}) => execFileSync('git', ['-C', root, ...args], { maxBuffer: 128 * 1024 * 1024, ...options });
const ref = 'deploy/vercel-pa5';
const configPath = resolve(root, '.env.vercel.local');
const statePath = resolve(root, '.vercel', 'impacthub-projects.json');
const dryRun = process.argv.includes('--dry-run');
// The full checkout is available locally. Fail before upload if SQL has drifted.
execFileSync(process.execPath, ['scripts/generate-vercel-migrations.js', '--check'], { cwd: resolve(root, 'server'), stdio: 'inherit' });
const sha = git(['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const branch = git(['branch', '--show-current'], { encoding: 'utf8' }).trim();
if (branch !== ref) throw new Error('Switch to ' + ref + ' before deploying.');
if (git(['status', '--porcelain', '--untracked-files=no'], { encoding: 'utf8' }).trim()) throw new Error('Commit or revert tracked changes before deploying.');

const entries = git(['ls-tree', '-r', '-z', sha, '--', 'server', 'demo-ui', 'database', '.nvmrc'], { encoding: 'utf8' })
  .split('\0').filter(Boolean).map(row => {
    const tab = row.indexOf('\t');
    const [mode, type, oid] = row.slice(0, tab).split(' ');
    return { mode, type, oid, file: row.slice(tab + 1) };
  }).filter(entry => !/(^|\/)\.env(?:\.|$)|(^|\/)(node_modules|\.next|\.vercel|\.data|uploads|test-results)(\/|$)|\.(pem|key|pfx|p12)$/i.test(entry.file));
const items = entries.map(entry => {
  if (entry.type !== 'blob' || !['100644', '100755'].includes(entry.mode)) throw new Error('Unsupported tracked file: ' + entry.file);
  const data = git(['cat-file', 'blob', entry.oid]);
  return { file: entry.file, data, sha: createHash('sha1').update(data).digest('hex'), size: data.length };
});
for (const required of ['server/index.js', 'server/vercel.json', 'server/package-lock.json', 'server/src/deployment/migrations.generated.js', 'demo-ui/vercel.json', 'demo-ui/package-lock.json', 'database/migrations/0008_forum_publish_at_once.sql']) {
  if (!items.some(item => item.file === required)) throw new Error('Commit is missing ' + required);
}
console.log('Deployment source: ' + ref + ' @ ' + sha + '; ' + items.length + ' files, ' + items.reduce((n, f) => n + f.size, 0) + ' bytes.');
if (dryRun) {
  console.log('DRY RUN: immutable Git source validated; no Vercel requests or secret reads.');
  process.exit(0);
}

if (!existsSync(configPath)) throw new Error('Copy .env.vercel.example to .env.vercel.local and fill required keys.');
const e = parseEnv(readFileSync(configPath, 'utf8'));
if (!e.VERCEL_TOKEN) throw new Error('Set VERCEL_TOKEN in .env.vercel.local.');
if (!/^[a-z0-9-]{3,40}$/.test(e.VERCEL_PROJECT_PREFIX || 'impacthub-khoa')) throw new Error('Invalid VERCEL_PROJECT_PREFIX.');
const prefix = e.VERCEL_PROJECT_PREFIX || 'impacthub-khoa';
const apiName = prefix + '-api';
const webName = prefix + '-web';
const apiOrigin = 'https://' + apiName + '.vercel.app';
const webOrigin = 'https://' + webName + '.vercel.app';
if (!e.JWT_SECRET) {
  e.JWT_SECRET = randomBytes(48).toString('hex');
  appendFileSync(configPath, '\nJWT_SECRET=' + e.JWT_SECRET + '\n', { mode: 0o600 });
  console.log('Generated and saved a stable JWT_SECRET in the local ignored configuration.');
}
const env = {
  DATABASE_URL: e.DATABASE_URL,
  JWT_SECRET: e.JWT_SECRET,
  CLOUDINARY_URL: e.CLOUDINARY_URL,
  CLIENT_ORIGIN: webOrigin,
  PUBLIC_API_URL: apiOrigin,
  COOKIE_SECURE: 'true',
  // Always sent: variables are only upserted, so leaving it out would keep an earlier 'true'.
  PAY_SANDBOX_HOSTED: e.PAY_SANDBOX_HOSTED === 'true' ? 'true' : 'false',
};
if (e.GOOGLE_CLIENT_ID || e.GOOGLE_CLIENT_SECRET) Object.assign(env, {
  GOOGLE_CLIENT_ID: e.GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET: e.GOOGLE_CLIENT_SECRET,
  GOOGLE_REDIRECT_URI: webOrigin + '/api/auth/google/callback',
});
if (env.PAY_SANDBOX_HOSTED === 'true') env.PAY_SANDBOX_VNPAY_HASH_SECRET = e.PAY_SANDBOX_VNPAY_HASH_SECRET;
validateDeploymentEnv(env);
if (Boolean(e.ADMIN_EMAIL) !== Boolean(e.ADMIN_PASSWORD)) throw new Error('Set both ADMIN_EMAIL and ADMIN_PASSWORD, or neither.');
const remote = git(['ls-remote', 'origin', 'refs/heads/' + ref], { encoding: 'utf8', env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' } }).trim().split(/\s+/)[0];
if (remote !== sha) throw new Error('Local commit must match the pushed GitHub deployment branch.');

async function request(path, { method = 'GET', body, raw, allow404 = false, headers = {} } = {}) {
  const url = new URL(path, 'https://api.vercel.com');
  if (e.VERCEL_TEAM_ID) url.searchParams.set('teamId', e.VERCEL_TEAM_ID);
  for (let attempt = 0; attempt < 4; attempt++) {
    const response = await fetch(url, {
      method, redirect: 'error', signal: AbortSignal.timeout(60000),
      headers: { Authorization: 'Bearer ' + e.VERCEL_TOKEN, ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: raw ?? (body ? JSON.stringify(body) : undefined),
    });
    if (response.status === 404 && allow404) return null;
    if (response.ok) {
      const payload = await response.text();
      return payload ? JSON.parse(payload) : {};
    }
    // Mutating project/deployment requests are not retried automatically (avoid duplicates).
    if ((method === 'GET' || path === '/v2/files') && (response.status === 429 || response.status >= 500) && attempt < 3) {
      await sleep(1500 * (2 ** attempt));
      continue;
    }
    let code = '';
    try { code = (await response.json())?.error?.code || ''; } catch {}
    throw new Error(method + ' ' + url.pathname + ' failed: HTTP ' + response.status + ' ' + String(code).replace(/[^a-zA-Z0-9_-]/g, ''));
  }
}

const { mkdirSync } = await import('node:fs');
mkdirSync(resolve(root, '.vercel'), { recursive: true });
const state = existsSync(statePath) ? JSON.parse(readFileSync(statePath, 'utf8')) : { projects: {} };
const save = () => writeFileSync(statePath, JSON.stringify(state, null, 2) + '\n', { mode: 0o600 });

async function ensureProject(name, directory, framework, buildCommand) {
  const expected = { name, rootDirectory: directory, framework, buildCommand, installCommand: 'npm ci' };
  let project = await request('/v9/projects/' + name, { allow404: true });
  if (project) {
    if (state.projects[name]?.id !== project.id || project.rootDirectory !== directory || project.framework !== framework) {
      throw new Error('Existing project ' + name + ' is not owned by this deployment receipt; choose a new prefix rather than overwriting it.');
    }
  } else {
    project = await request('/v11/projects', { method: 'POST', body: expected });
    state.projects[name] = { id: project.id, directory, framework };
    save();
  }
  // The deployment endpoint does not reliably override project-level settings.
  if (project.buildCommand !== buildCommand || project.nodeVersion !== '24.x') {
    project = await request('/v9/projects/' + project.id, { method: 'PATCH', body: { buildCommand, nodeVersion: '24.x' } });
  }
  const domain = name + '.vercel.app';
  const domainPath = '/v9/projects/' + project.id + '/domains/' + domain;
  let entry = await request(domainPath, { allow404: true });
  if (!entry) entry = await request('/v10/projects/' + project.id + '/domains', { method: 'POST', body: { name: domain } });
  if (!entry.verified) throw new Error('Verify the reserved Vercel production domain: ' + domain);
  return { ...expected, id: project.id, domain };
}

async function setEnv(project, values) {
  const variables = Object.entries(values).map(([key, value]) => ({ key, value, type: 'encrypted', target: ['production'] }));
  await request('/v10/projects/' + project.id + '/env?upsert=true', { method: 'POST', body: variables });
}

async function uploadFiles() {
  const unique = [...new Map(items.map(file => [file.sha, file])).values()];
  let next = 0, done = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (next < unique.length) {
      const file = unique[next++];
      await request('/v2/files', { method: 'POST', raw: file.data, headers: {
        'Content-Type': 'application/octet-stream', 'Content-Length': String(file.size), 'x-vercel-digest': file.sha,
      } });
      if (++done % 50 === 0 || done === unique.length) console.log('Uploaded ' + done + '/' + unique.length + ' unique file blobs.');
    }
  }));
}

async function deploy(project) {
  const files = items.map(({ file, sha, size }) => ({ file, sha, size }));
  const deployment = await request('/v13/deployments?forceNew=1', { method: 'POST', body: {
    name: project.name, project: project.id, target: 'production',
    files, projectSettings: { rootDirectory: project.rootDirectory, framework: project.framework, buildCommand: project.buildCommand, installCommand: 'npm ci', nodeVersion: '24.x' },
    meta: { impactHubCommit: sha, impactHubBranch: ref },
  } });
  state.projects[project.name].lastDeployment = deployment.id;
  save();
  for (let count = 0; count < 180; count++) {
    const status = await request('/v13/deployments/' + deployment.id);
    if (['ERROR', 'CANCELED'].includes(status.readyState)) {
      // Log only a provider error code, never the raw provider message (which might contain secrets).
      const code = String(status.errorCode || 'UNKNOWN').replace(/[^a-zA-Z0-9_-]/g, '');
      throw new Error(project.name + ' deployment ' + deployment.id + ': ' + status.readyState + ' (' + code + '). Inspect Vercel build logs.');
    }
    if (status.readyState === 'READY' && status.aliasAssigned) {
      console.log(project.name + ': READY (' + deployment.id + ')');
      return;
    }
    if (count % 6 === 0) console.log(project.name + ': ' + status.readyState);
    await sleep(5000);
  }
  throw new Error('Timed out waiting for deployment ' + deployment.id + '; inspect Vercel dashboard.');
}

async function health(origin) {
  for (let attempt = 0; attempt < 10; attempt++) {
    try {
      const res = await fetch(origin + '/api/health', { redirect: 'error', signal: AbortSignal.timeout(30000) });
      if (res.ok && (await res.json()).status === 'ok') return;
    } catch {}
    await sleep(3000);
  }
  throw new Error('Health check failed: ' + origin + '/api/health. Check runtime logs and credentials.');
}

const api = await ensureProject(apiName, 'server', 'express', 'npm run vercel:build-check');
const web = await ensureProject(webName, 'demo-ui', 'nextjs', 'npm run build');
await setEnv(api, env);
await setEnv(web, { IMPACTHUB_API_URL: apiOrigin });
await uploadFiles();
await deploy(api);
await health(apiOrigin);
if (e.ADMIN_EMAIL && e.ADMIN_PASSWORD && !state.projects[api.name].adminCreated) {
  const serverRoot = resolve(root, 'server');
  if (!existsSync(resolve(serverRoot, 'node_modules', 'bcryptjs'))) {
    if (process.platform === 'win32') execFileSync('cmd.exe', ['/d', '/c', 'npm.cmd ci'], { cwd: serverRoot, stdio: 'inherit' });
    else execFileSync('npm', ['ci'], { cwd: serverRoot, stdio: 'inherit' });
  }
  execFileSync(process.execPath, ['scripts/create-admin.js'], {
    cwd: serverRoot, stdio: 'inherit', env: { ...process.env, NODE_ENV: 'production', DATABASE_URL: env.DATABASE_URL,
      JWT_SECRET: env.JWT_SECRET, ADMIN_EMAIL: e.ADMIN_EMAIL, ADMIN_PASSWORD: e.ADMIN_PASSWORD, ADMIN_NAME: e.ADMIN_NAME || 'ImpactHub Administrator' },
  });
  state.projects[api.name].adminCreated = true;
  save();
}
await deploy(web);
await health(webOrigin);
const page = await fetch(webOrigin + '/login', { signal: AbortSignal.timeout(30000) });
if (!page.ok) throw new Error('Login page returned HTTP ' + page.status);
console.log('VERIFIED: ' + webOrigin + ' and ' + apiOrigin + '/api/health');
// The release is already live here; a Google problem is fixed in Google Cloud, not by a new deployment.
if (!(await reportGoogleLogin(webOrigin))) process.exitCode = 1;
