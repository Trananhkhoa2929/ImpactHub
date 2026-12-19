// Starts nhan7tuoi/pay-sandbox with the local callbacks of Donation Module.
import { buildServer } from 'pay-sandbox';
import { sandboxConfig } from '../src/modules/donation/sandbox.config.js';
const config = sandboxConfig();
const url = new URL(config.baseUrl);
if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(url.hostname)) {
  throw new Error('PAY_SANDBOX_URL must be a local HTTP origin.');
}
const sandbox = await buildServer({ config: {
  host: '127.0.0.1', port: Number(url.port || 4242), providers: { vnpay: {
    tmnCode: config.tmnCode, hashSecret: config.hashSecret, ipnUrl: config.ipnUrl,
    ipnMethod: 'GET', defaultReturnUrl: config.returnUrl,
  } },
} });
try {
  await sandbox.app.listen({ host: '127.0.0.1', port: Number(url.port || 4242) });
  console.log(`pay-sandbox: ${url.origin}/dashboard/`);
  console.log(`Donation Module IPN: ${config.ipnUrl}`);
} catch (error) { console.error(error.message); await sandbox.app.close(); process.exitCode = 1; }
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => { await sandbox.app.close(); process.exit(0); });
