// Runs the 25 forum and moderation cases of PA4 (TC-F02-01 to 18, TC-F04-15 to 21) in a real browser: node run.mjs [case ID ...]   (see README.md)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { cases } from './cases.mjs';
import { Environment, OUT, PG_URL, REPO, prepare } from './harness.mjs';

const wanted = process.argv.slice(2), unknown = wanted.filter((id) => !cases[id]);
if (unknown.length) throw new Error('Unknown case: ' + unknown);
const git = (...args) => execFileSync('git', ['-C', REPO, ...args]).toString().trim();
const { browser, close } = await prepare();
const file = path.join(OUT, 'results.json');
const results = wanted.length && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : { cases: {} };
results.build = { commit: git('rev-parse', '--short', 'HEAD'), appCommit: git('log', '-1', '--format=%h', '--', 'server/src', 'demo-ui/src', 'database'), localChanges: git('status', '--porcelain', '--', 'server/src', 'demo-ui/src', 'database') !== '' };
results.environment = { level: 'E1 (local)', database: PG_URL ? 'native PostgreSQL' : 'embedded PGlite', browser: 'Chrome ' + browser.version(), node: process.version, system: `${process.platform} ${process.arch}` };
const queue = Object.keys(cases).filter((id) => !wanted.length || wanted.includes(id));
const workers = Math.min(Number(process.env.WORKERS || 4), queue.length);
await Promise.all(Array.from({ length: workers }, (_, i) => i).map(async (worker) => {
  const environment = new Environment(browser, worker);
  while (queue.length) {
    const id = queue.shift(), started = Date.now();
    let error;
    try { await environment.begin(id, cases[id]); await cases[id].run(environment); }
    catch (problem) { error = String(problem.message || problem).slice(0, 600); for (const context of environment.contexts) for (const page of context.pages()) await environment.shot(page); }
    await environment.end();
    const { checks, note, proxyErrors } = environment, pass = !error && checks.length > 0 && checks.every((check) => check.ok);
    results.cases[id] = { result: error ? 'Blocked' : pass ? 'Pass' : 'Fail', source: cases[id].source, at: new Date(started).toISOString(), seconds: Math.round((Date.now() - started) / 1000), checks, ...(note && { note }), ...(error && { error }), ...(proxyErrors.length && { proxyErrors }) };
    console.log(id, results.cases[id].result, results.cases[id].seconds + 's', error || checks.filter((check) => !check.ok).map((check) => check.actual).join(' | '));
  }
  await environment.close();
}));
await close();

results.cases = Object.fromEntries(Object.entries(results.cases).sort(([a], [b]) => a.localeCompare(b)));
const all = Object.entries(results.cases), count = (result) => all.filter(([, c]) => c.result === result).length;
fs.writeFileSync(file, JSON.stringify(results, null, 1) + '\n');
const { build, environment } = results;
const lines = [`Build: ${build.commit}; last commit that changes the application: ${build.appCommit}${build.localChanges ? ' with local changes' : ''}`,
  `Environment: ${environment.level}, ${environment.database}, ${environment.browser}, Node.js ${environment.node}, ${environment.system}`,
  `Result: ${count('Pass')} Pass, ${count('Fail')} Fail, ${count('Blocked')} Blocked of ${all.length}`, ''];
for (const [id, c] of all) {
  lines.push(`${id}  ${c.result}  (${c.at}, ${c.seconds} s)`, `  Expected result from: ${c.source}`);
  for (const check of c.checks) lines.push(check.ok ? `  [ok]   ${check.actual}` : `  [FAIL] expected: ${check.expected}\n         actual:   ${check.actual}`);
  if (c.note) lines.push('  Note: ' + c.note);
  if (c.error) lines.push('  Error: ' + c.error.replace(/\s+/g, ' '));
  lines.push('');
}
fs.writeFileSync(path.join(OUT, 'assertions.log'), lines.join('\n'));
console.log(lines[2], '-', OUT);
process.exit(count('Pass') === all.length ? 0 : 1);
