import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { VnpayAdapter } from '../src/modules/donation/vnpay.adapter.js';
const config = { baseUrl: 'http://127.0.0.1:4242', tmnCode: 'TESTONLY', hashSecret: 'test-only', returnUrl: 'http://localhost/return' };

test('adapter signs loopback-only checkout, exact minor units and Vietnam timestamps', () => {
  const adapter = new VnpayAdapter(config);
  const url = new URL(adapter.createCheckout({ id: '11111111-1111-4111-8111-111111111111', amount: 10000n }, new Date('2026-12-05T03:00:00Z'), '::ffff:127.0.0.1').checkoutUrl);
  assert.equal(url.origin, 'http://127.0.0.1:4242');
  assert.equal(url.searchParams.get('vnp_Amount'), '1000000');
  assert.equal(url.searchParams.get('vnp_CreateDate'), '20261205100000');
  assert.equal(url.searchParams.get('vnp_ExpireDate'), '20261205101500');
  const hash = url.searchParams.get('vnp_SecureHash'); url.searchParams.delete('vnp_SecureHash');
  assert.equal(createHmac('sha512', 'test-only').update(url.search.slice(1)).digest('hex'), hash);
});

test('adapter refuses external gateway endpoints and invalid signatures', () => {
  assert.equal(new VnpayAdapter({ ...config, baseUrl: 'https://sandbox.vnpayment.vn' }).configured, false);
  assert.equal(new VnpayAdapter({ ...config, baseUrl: 'http://example.com' }).configured, false);
  assert.equal(new VnpayAdapter(config).verifyIpn({ vnp_SecureHash: 'bad' }), null);
});
