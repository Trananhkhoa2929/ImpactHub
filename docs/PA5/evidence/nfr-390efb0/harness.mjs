// Test environment of the forum and moderation system test (PA4 environment E1: local, embedded PGlite database).
// Each case starts from a fresh copy of a seeded database. A small proxy serves the UI build and the API
// under one origin, so four cases can run at the same time, each with its own API process.
import { createRequire } from 'node:module';
import { execFileSync, spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const here = import.meta.dirname;
export const REPO = path.resolve(process.env.REPO_DIR || execFileSync('git', ['-C', here, 'rev-parse', '--show-toplevel']).toString().trim());
const SERVER = path.join(REPO, 'server'), UI = path.join(REPO, 'demo-ui');
export const OUT = path.resolve(process.env.OUT_DIR || path.join(os.tmpdir(), 'impacthub-f02'));
const TEMPLATE = path.join(OUT, 'seeded-db'), SHOTS = path.join(OUT, 'screenshots');
const UI_PORT = Number(process.env.UI_PORT || 3101);
const require = createRequire(path.join(UI, 'package.json'));

export const PASSWORD = 'Demo@2026'; // public demo password of server/scripts/seed-dev.js
export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
/** Date in Vietnam, `days` after today, as YYYY-MM-DD (D of PA4). */
export const day = (days) => new Date(Date.now() + 7 * 3600e3 + days * 864e5).toISOString().slice(0, 10);

// PG_URL (a local, disposable PostgreSQL server, for example postgresql://postgres@127.0.0.1:55439) replaces PGlite:
// every folder name below becomes a database named impacthub_test_<name>, copied from the seeded one before each case.
export const PG_URL = process.env.PG_URL || '';
if (PG_URL && !['127.0.0.1', 'localhost'].includes(new URL(PG_URL).hostname)) throw new Error('PG_URL must be a local server.');
const pgName = (dir) => 'impacthub_test_' + path.basename(dir).replaceAll('-', '_');
const url = (dir) => (PG_URL ? `${PG_URL}/${pgName(dir)}` : '');
async function pgCreate(dir, from) {
  const { Client } = createRequire(path.join(SERVER, 'package.json'))('pg'), client = new Client(PG_URL + '/postgres');
  await client.connect();
  await client.query(`drop database if exists ${pgName(dir)} with (force)`);
  await client.query(`create database ${pgName(dir)}${from ? ' template ' + pgName(from) : ''}`);
  await client.end();
}
function sql(dir, queries) {
  const code = `const {openDatabase}=await import(${JSON.stringify(pathToFileURL(path.join(SERVER, 'src/db.js')).href)});
    const db=await openDatabase();const out=[];
    for(const q of ${JSON.stringify(queries)})out.push((await db.query(q)).rows);
    console.log(JSON.stringify(out));await db.close();`;
  const text = execFileSync('node', ['--input-type=module', '-e', code], { cwd: SERVER, env: { ...process.env, DATABASE_URL: url(dir), IMPACTHUB_DATA_DIR: dir } }).toString();
  return JSON.parse(text.trim().split('\n').at(-1));
}

const user = (email) => `(select id from user_account where email='${email}')`;
export const DONOR1 = 'donor1@impacthub.test', DONOR2 = 'donor2@impacthub.test', DONOR = 'donor@impacthub.test', READER = 'reader@impacthub.test', ORG = 'organizer@impacthub.test';
export const ADMIN = 'admin@impacthub.test';
/** The fixtures of PA4 Table 2.5 that the forum and moderation cases use. */
async function seed() {
  fs.rmSync(TEMPLATE, { recursive: true, force: true });
  if (PG_URL) await pgCreate(TEMPLATE);
  execFileSync('node', ['scripts/seed-dev.js'], { cwd: SERVER, env: { ...process.env, DATABASE_URL: url(TEMPLATE), IMPACTHUB_DATA_DIR: TEMPLATE } });
  const account = (email, name) => [`insert into user_account(email,password_hash,full_name) select '${email}',password_hash,'${name}' from user_account where email='${ORG}'`,
    `insert into user_role(user_id,role_id) values (${user(email)},1)`];
  const post = (text, status = 'PUBLISHED') => `insert into post(author_id,title,content,status) values (${user(DONOR1)},'${text}','${text}','${status}')`;
  const report = (text, email) => `insert into post_report(post_id,reporter_id,reason) values ((select id from post where content='${text}'),${user(email)},'Fixture reason')`;
  sql(TEMPLATE, [...account(DONOR1, 'Donor One'), ...account(DONOR2, 'Donor Two'),
    post('School supplies for Ha Giang'), post('Library books drive'), post('Library books notice', 'HIDDEN'), post('Library books offer', 'REMOVED'), post('Library books deleted', 'DELETED'),
    ...[1, 2, 3, 4, 5, 6, 7].map((n) => post('Post-' + n)), ...[1, 2, 3].flatMap((n) => [report('Post-' + n, DONOR2), report('Post-' + n, DONOR)])]);
}

// PostgreSQL copies a template for one client at a time.
let turn = Promise.resolve();
const copyInTurn = (dir) => (turn = turn.then(() => pgCreate(dir, TEMPLATE)));

/** Creates the files and the seeded database, starts the UI build and opens the browser. */
export async function prepare() {
  fs.mkdirSync(SHOTS, { recursive: true });
  await seed();
  // TC-F02-05: writing an uploaded file fails, as if the image storage were offline.
  fs.writeFileSync(path.join(OUT, 'storage-fault.mjs'), `import fs from 'node:fs';import {syncBuiltinESMExports} from 'node:module';
const write=fs.promises.writeFile;fs.promises.writeFile=(p,...a)=>String(p).includes('/uploads/')?Promise.reject(new Error('simulated storage failure')):write(p,...a);syncBuiltinESMExports();\n`);
  const ui = spawn('node', ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', String(UI_PORT)], { cwd: UI, stdio: 'ignore' });
  await up(`http://127.0.0.1:${UI_PORT}/login`);
  const pw = require('playwright-core');
  const kind = process.env.BROWSER; // firefox | webkit | msedge
  const browser = kind === 'msedge' ? await pw.chromium.launch({ executablePath: process.env.EDGE_PATH }) : await pw[kind].launch();
  return { browser, close: async () => { await browser.close(); ui.kill('SIGTERM'); } };
}

async function up(url) {
  for (let i = 0; i < 150; i++) { try { if ((await fetch(url)).ok) return; } catch { /* not listening yet */ } await sleep(100); }
  throw new Error('No answer from ' + url);
}

export class Environment {
  constructor(browser, worker) {
    this.browser = browser;
    this.port = Number(process.env.BASE_PORT || 4110) + worker * 10;
    this.apiPort = this.port + 1;
    this.url = 'http://127.0.0.1:' + this.port;
    this.dir = path.join(OUT, 'db-' + worker);
    this.proxy = http.createServer((req, res) => {
      const api = /^\/(api|uploads)\//.test(req.url);
      // agent:false opens a new connection per request; a reused one can be closed by the API (ECONNRESET).
      const target = http.request({ agent: false, host: '127.0.0.1', port: api ? this.apiPort : UI_PORT, path: req.url, method: req.method, headers: { ...req.headers, host: '127.0.0.1:' + this.port } },
        (answer) => { res.writeHead(answer.statusCode, answer.headers); answer.pipe(res); });
      target.on('error', (error) => { if (!this.offline) this.proxyErrors.push(`${req.method} ${req.url} ${error.code}`); if (!res.headersSent) res.writeHead(500); res.end('Internal Server Error'); });
      req.pipe(target);
    }).listen(this.port, '127.0.0.1');
  }
  async begin(id, { sql: queries, storageFault } = {}) {
    Object.assign(this, { id, storageFault, shots: 0, contexts: [], checks: [], proxyErrors: [], note: '' });
    await this.stopApi();
    fs.rmSync(this.dir, { recursive: true, force: true });
    if (PG_URL) await copyInTurn(this.dir); else fs.cpSync(TEMPLATE, this.dir, { recursive: true });
    for (const name of fs.readdirSync(SHOTS)) if (name.startsWith(id + '-')) fs.rmSync(path.join(SHOTS, name));
    if (queries) sql(this.dir, queries);
    await this.startApi();
  }
  async startApi() {
    const fault = this.storageFault ? ['--import', pathToFileURL(path.join(OUT, 'storage-fault.mjs')).href] : [];
    this.api = spawn('node', [...fault, 'src/server.js'], { cwd: SERVER, stdio: 'ignore', env: { ...process.env, DATABASE_URL: url(this.dir), PORT: this.apiPort, IMPACTHUB_DATA_DIR: this.dir, PUBLIC_API_URL: this.url, CLIENT_ORIGIN: this.url, JWT_SECRET: 'local-system-test-only' } });
    await up(`http://127.0.0.1:${this.apiPort}/api/health`);
    this.offline = false;
  }
  /** Changes the database of the case; the API is restarted. */
  async change(queries) { await this.stopApi(); sql(this.dir, queries); await this.startApi(); }
  /** Reads the database of the case; the API is restarted. */
  async query(text) { await this.stopApi(); const [rows] = sql(this.dir, [text]); await this.startApi(); return rows; }
  stopApi() {
    this.offline = true;
    return new Promise((done) => {
      if (!this.api || this.api.exitCode !== null || this.api.signalCode) return done();
      this.api.once('exit', done);
      this.api.kill('SIGTERM');
    });
  }
  /** A page of a new browser session; logged in when an email is given, otherwise a guest. */
  async user(email) {
    const context = await this.browser.newContext({ baseURL: this.url, viewport: { width: 1360, height: 900 } });
    context.setDefaultTimeout(30000);
    this.contexts.push(context);
    const page = await context.newPage();
    if (!email) return page;
    await page.goto('/login');
    await page.getByLabel('Email address', { exact: true }).fill(email);
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    await page.waitForURL(/\/campaigns$/, { timeout: 60000 });
    await page.getByRole('button', { name: 'Account menu' }).waitFor();
    return page;
  }
  async shot(page, fullPage = false) { await page.screenshot({ path: path.join(SHOTS, `${this.id}-${++this.shots}.png`), fullPage }).catch(() => {}); }
  /** Records one observation. `actual` is what was seen; the case passes only if every check is ok. */
  check(ok, expected, actual) { this.checks.push({ ok: Boolean(ok), expected, actual: ok ? expected : actual ?? 'not observed' }); }
  async end() { for (const context of this.contexts) await context.close().catch(() => {}); }
  async close() { await this.stopApi(); this.proxy.close(); this.proxy.closeAllConnections(); }
}
