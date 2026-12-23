import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createResults } from '../server/results.js';

const results = createResults('a secret for these tests'), address = results.write('pigeon/7'), signature = address.split('=')[1];

test('a result is real as long as neither it nor its signature is changed', () => {
  assert.match(address, /^pigeon\/7\/\?signed=[\w-]{22}$/);
  assert.equal(results.isReal('pigeon/7', signature), true);
  for (const other of ['pigeon/9', 'chimp/7', 'pigeon/07', 'pigeon/7/', 'pigeon', '']) assert.equal(results.isReal(other, signature), false, other);
  for (let i = 0; i < signature.length; i++) {
    const changed = signature.slice(0, i) + (signature[i] === 'A' ? 'B' : 'A') + signature.slice(i + 1);
    assert.equal(results.isReal('pigeon/7', changed), false, changed);
  }
  for (const text of ['', 'null', signature.slice(1), `${signature}A`, `${signature}=`, ` ${signature}`, 'é'.repeat(11), 'A'.repeat(5000)]) assert.equal(results.isReal('pigeon/7', text), false, text);
  assert.equal(createResults('another secret').isReal('pigeon/7', signature), false);
});
