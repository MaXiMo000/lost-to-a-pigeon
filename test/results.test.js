import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createResults } from '../server/results.js';

const results = createResults('a secret for these tests'), address = results.write('pigeon/7');

test('a result is real as long as its address is not changed', () => {
  assert.match(address, /^pigeon\/7\/[\w-]{22}$/);
  assert.equal(results.isReal(address), true);
  for (const other of [address.replace('7', '9'), address.replace('pigeon', 'chimp'), address.replace('/7/', '/07/')]) assert.equal(results.isReal(other), false, other);
  assert.equal(createResults('another secret').isReal(address), false);
});

test('nothing else is a result', () => {
  const signature = address.slice(-22);
  for (const text of ['', '/', '///', 'pigeon', 'pigeon/7', 'pigeon/7/', signature, `/${signature}`, address.slice(1), address.slice(0, -1), `${address}AA`, `${address}/`, `${address}/${signature}`, 'é'.repeat(27), 'A'.repeat(5000)]) assert.equal(results.isReal(text), false, text);
});
