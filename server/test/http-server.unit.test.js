import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Agent, createServer, get } from 'node:http';
import { setTimeout as wait } from 'node:timers/promises';
import { configureProxyKeepAlive } from '../src/http-server.js';

test('Issue #114: a pooled API connection remains reusable after six idle seconds', async () => {
  let connections = 0;
  const server = configureProxyKeepAlive(createServer((_req, res) => res.end('ok')));
  server.on('connection', () => connections++);
  assert.equal(server.keepAliveTimeout, 65_000);
  assert.equal(server.headersTimeout, 66_000);
  assert.ok(server.headersTimeout > server.keepAliveTimeout);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const agent = new Agent({ keepAlive: true, maxSockets: 1 });
  const request = () => new Promise((resolve, reject) => {
    get({ host:'127.0.0.1', port:server.address().port, path:'/api/health', agent }, res => {
      assert.equal(res.statusCode, 200);
      res.resume(); res.once('end', resolve);
    }).once('error', reject);
  });
  try {
    await request();
    await wait(6100);
    await request();
    assert.equal(connections, 1, 'the same TCP connection must be reused');
  } finally { agent.destroy(); await new Promise(resolve => server.close(resolve)); }
});
