import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clientAddress, networkOf } from '../server/address.js';
import { createLimiter } from '../server/limiter.js';

test('each network has its own share of every window', () => {
  let time = 5000;
  const hit = createLimiter({ limit: 2, windowMs: 1000, now: () => time });
  assert.deepEqual([hit('a'), hit('a'), hit('a'), hit('b')], [true, true, false, true]);
  time += 999;
  assert.equal(hit('a'), false);
  time += 1;
  assert.equal(hit('a'), true);
});

test('addresses that belong together count as one network', () => {
  for (const [address, network] of [
    ['203.0.113.7', '203.0.113.7'],
    ['::ffff:203.0.113.7', '203.0.113.7'],
    ['::ffff:cb00:7107', '203.0.113.7'],
    ['2001:db8:1:2::1', '2001:db8:1:2::/64'],
    ['2001:DB8:1:2:ffff:ffff:ffff:ffff', '2001:db8:1:2::/64'],
    ['2001:db8:1:3::1', '2001:db8:1:3::/64'],
    ['fe80::1%en0', 'fe80:0:0:0::/64'],
    ['::1', '0:0:0:0::/64'],
    ['unknown', 'unknown'],
  ]) assert.equal(networkOf(address), network);
});

test('a visitor cannot make up an address', () => {
  const from = (headers, header) => clientAddress({ headers, socket: { remoteAddress: '10.0.0.1' } }, header);
  assert.equal(from({ 'x-forwarded-for': '203.0.113.7' }), '10.0.0.1', 'without a proxy the header means nothing');
  assert.equal(from({ 'x-forwarded-for': '1.1.1.1, 203.0.113.7' }, 'x-forwarded-for'), '203.0.113.7', 'only the last one is from the proxy');
  assert.equal(from({ 'x-forwarded-for': '203.0.113.7, nonsense' }, 'x-forwarded-for'), '10.0.0.1');
  assert.equal(from({}, 'x-forwarded-for'), '10.0.0.1');
});
