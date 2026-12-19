import { createServer } from 'node:net';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const next = fileURLToPath(new URL('../node_modules/next/dist/bin/next', import.meta.url));
const host = '127.0.0.1';
const preferredPort = Number(process.env.PORT || 5173);
if (!Number.isInteger(preferredPort) || preferredPort < 1 || preferredPort > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.');
}

function available(port) {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', error => {
      if (['EADDRINUSE', 'EACCES'].includes(error.code)) resolve(false);
      else reject(error);
    });
    probe.listen(port, host, () => probe.close(() => resolve(true)));
  });
}

let port = preferredPort;
while (!(await available(port))) {
  console.log(`Port ${port} is busy; trying the next port.`);
  port += 1;
  if (port > Math.min(preferredPort + 20, 65535)) {
    throw new Error('No free development port found. Stop an unused dev server or set PORT.');
  }
}
console.log(`Starting demo UI at http://${host}:${port}`);
const child = spawn(process.execPath, [next, 'dev', '--hostname', host, '--port', String(port), ...process.argv.slice(2)], {
  cwd: root,
  stdio: 'inherit',
});
child.once('error', error => { console.error(error.message); process.exitCode = 1; });
child.once('exit', (code, signal) => { process.exitCode = signal ? 1 : code ?? 1; });
