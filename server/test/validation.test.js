import test from 'node:test';
import assert from 'node:assert/strict';
import { text, email, password, integer, id, choice, date, image } from '../src/validation.js';
const invalid = fn => assert.throws(fn, e => e.status === 400);
test('text and email equivalence partitions', () => {
  assert.equal(text(' abc ', 'Name', 3), 'abc');
  assert.equal(text(null, 'Name', 3, false), '');
  invalid(() => text('abcd', 'Name', 3));
  invalid(() => text('', 'Name', 3));
  invalid(() => text(123, 'Name', 3));
  assert.equal(email(' A@Example.com '), 'a@example.com');
  invalid(() => email('invalid@'));
});
test('password and numeric boundary values', () => {
  assert.equal(password('abcdefgh1'), 'abcdefgh1');
  invalid(() => password('abcdef1'));
  invalid(() => password('abcdefgh'));
  invalid(() => password('a'.repeat(72)+'1'));
  assert.equal(integer(10000, 'Amount', 10000, 100000), 10000);
  assert.equal(integer(100000, 'Amount', 10000, 100000), 100000);
  for (const v of [9999,100001,10000.5,'10000',NaN]) invalid(() => integer(v, 'Amount', 10000, 100000));
  assert.equal(id('1'), 1);
  invalid(() => id('0'));
});
test('allowed choices, future date and image validation', () => {
  assert.equal(choice('Draft',['Draft','Pending'],'status'),'Draft');
  invalid(() => choice('Approved',['Draft','Pending'],'status'));
  const future = new Date(Date.now()+86400000*2).toISOString().slice(0,10);
  assert.equal(date(future),future);
  assert.equal(date('',false),null);
  invalid(() => date('2024-02-30'));
  invalid(() => date('2000-01-01'));
  assert.equal(image(null),null);
  invalid(() => image('data:image/png;base64,AAAA'));
  invalid(() => image('data:image/gif;base64,AAAA'));
});
