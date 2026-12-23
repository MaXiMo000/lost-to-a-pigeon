import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { get } from 'node:http';
import { after, before, test } from 'node:test';
import { startServer } from '../server/app.js';
import { GAMES } from '../server/games/index.js';
import { createResults } from '../server/results.js';

const origin = 'https://pigeon.example', secret = 'a secret for these tests';
let site;
before(async () => { site = await startServer({ port: 0, host: '127.0.0.1', origin, secret, addressHeader: 'x-visitor' }); });
after(() => site.close());

const post = (path, body, { visitor = '203.0.113.1', type = 'application/json', method = 'POST' } = {}) => fetch(`${site.url}/api${path}`, {
  method,
  headers: { 'Content-Type': type, 'X-Visitor': visitor },
  body: method === 'GET' ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
});

// Asks for a path exactly as it is written, which fetch would tidy up first.
const ask = (path) => new Promise((resolve, reject) => {
  get({ port: new URL(site.url).port, host: '127.0.0.1', path }, (res) => {
    let text = '';
    res.on('data', (chunk) => { text += chunk; }).on('end', () => resolve({ status: res.statusCode, text }));
  }).on('error', reject);
});

test('a whole match can be played, and its result shared', async () => {
  const started = await post('/matches', { game: 'pigeon' }), { id } = await started.json();
  assert.equal(started.status, 201);
  let reply;
  for (let turn = 0; turn < 18; turn++) reply = await (await post(`/matches/${id}/moves`, { turn, cup: 0 })).json();
  const [mine, swaps] = reply.score;
  assert.equal(swaps, 0);

  const shared = await fetch(`${site.url}/r/${reply.ticket}`), page = await shared.text();
  assert.equal(shared.status, 200);
  assert.ok(page.includes(`data-view="shared" data-game="pigeon" data-score="${mine},0"`));
  assert.match(page, mine > 4 ? /<title>I beat a pigeon, / : /<title>I lost to a pigeon, /);

  const forged = reply.ticket.replace(/^..../, (head) => (head === 'AQEJ' ? 'AQEI' : 'AQEJ')); // nine fries
  assert.equal((await fetch(`${site.url}/r/${forged}`)).status, 404);
});

test('requests that make no sense are refused', async () => {
  const { id } = await (await post('/matches', { game: 'pigeon' })).json(), moves = `/matches/${id}/moves`;
  for (const [status, path, body, options] of [
    [400, '/matches', '{"game":'],
    [400, '/matches', '["pigeon"]'],
    [400, '/matches', 'null'],
    [404, '/matches', { game: 'chess' }],
    [404, '/matches', {}],
    [404, '/nothing', {}],
    [404, `/matches/${'A'.repeat(22)}/moves`, { turn: 0, cup: 0 }],
    [405, '/matches', null, { method: 'GET' }],
    [409, moves, { turn: 0, cup: 3 }],
    [409, moves, { turn: 0, cup: '0' }],
    [409, moves, { turn: 1, cup: 0 }],
    [413, '/matches', { game: 'x'.repeat(300) }],
    [415, '/matches', 'game=pigeon', { type: 'application/x-www-form-urlencoded' }],
    [415, '/matches', '{"game":"pigeon"}', { type: 'text/plain' }],
  ]) {
    const res = await post(path, body, options), { error } = await res.json();
    assert.equal(res.status, status, `${path} ${JSON.stringify(body)}`);
    assert.equal(typeof error, 'string');
  }
});

test('one network cannot start matches without end', async () => {
  const start = async (visitor) => (await post('/matches', { game: 'pigeon' }, { visitor })).status;
  const tries = await Promise.all(Array.from({ length: 70 }, (_, i) => start(`2001:db8::${i.toString(16)}`)));
  assert.equal(tries.filter((status) => status === 201).length, 60);
  assert.equal(tries.filter((status) => status === 429).length, 10);
  assert.equal(await start('2001:db8:0:1::1'), 201);
});

test('every answer has the security headers, and the policy allows no inline script but the import map', async () => {
  for (const path of ['/', '/pigeon', '/nothing', '/health', '/src/main.js', '/api/matches']) {
    const { headers } = await fetch(site.url + path), policy = headers.get('content-security-policy');
    assert.equal(headers.get('x-content-type-options'), 'nosniff', path);
    assert.equal(headers.get('x-frame-options'), 'DENY', path);
    assert.ok(!policy.includes('unsafe'), path);
    assert.ok(policy.includes("default-src 'none'"), path);
  }
  const page = await fetch(site.url), html = await page.text(), inline = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)];
  assert.equal(inline.length, 1);
  assert.ok(page.headers.get('content-security-policy').includes(`'sha256-${createHash('sha256').update(inline[0][1]).digest('base64')}'`));
});

test('only the site itself can be read', async () => {
  for (const path of ['/../package.json', '/..%2fpackage.json', '/src/../../server/main.js', '//etc/passwd', '/%2e%2e/.env', '/.env', '/index.html', '/src', '/__proto__', '/r/', '/%']) {
    const { status, text } = await ask(path);
    assert.equal(status, 404, path);
    assert.ok(text.includes('<title>Lost to a Pigeon</title>'), path);
  }
  assert.equal((await ask('//')).status, 400);
});

test('every link shows a picture', async () => {
  const { write } = createResults({ secret, games: GAMES }), [pigeon] = GAMES;
  const results = Array.from({ length: 10 }, (_, fries) => `/r/${write(pigeon, [fries, 0])}`);
  for (const path of ['/', ...GAMES.map((game) => `/${game.id}`), ...results]) {
    const html = await (await fetch(site.url + path)).text(), [, picture] = html.match(/<meta property="og:image" content="([^"]+)">/);
    assert.ok(picture.startsWith(`${origin}/previews/`), path);
    assert.equal((await fetch(picture.replace(origin, site.url))).headers.get('content-type'), 'image/jpeg', picture);
  }
});

test('files that cannot change are kept, and the rest are checked', async () => {
  const html = await (await fetch(site.url)).text(), [, address] = html.match(/src="(\/src\/main\.js\?v=[^"]+)"/);
  const kept = await fetch(site.url + address), checked = await fetch(`${site.url}/src/main.js?v=old`);
  assert.match(kept.headers.get('cache-control'), /immutable/);
  assert.equal(checked.headers.get('cache-control'), 'no-cache');
  assert.equal((await fetch(`${site.url}/src/main.js`, { headers: { 'If-None-Match': checked.headers.get('etag') } })).status, 304);
});
