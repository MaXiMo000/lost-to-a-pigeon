import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { get } from 'node:http';
import { after, before, test } from 'node:test';
import { startServer } from '../server/app.js';
import { GAMES } from '../server/games/index.js';
import { contentPolicy, createPages } from '../server/pages.js';
import { WEB_ROOT, createStatic } from '../server/static.js';

const origin = 'https://pigeon.example', settings = { port: 0, host: '127.0.0.1', origin, secret: 'a secret for these tests', addressHeader: 'x-visitor' };
let site, referee; // one serves everything, the other only plays matches for pages that are elsewhere
before(async () => { [site, referee] = await Promise.all([startServer(settings), startServer({ ...settings, apiOnly: true })]); });
after(() => Promise.all([site.close(), referee.close()]));

const post = (path, body, { visitor = '203.0.113.1', type = 'application/json', method = 'POST', at = site } = {}) => fetch(`${at.url}/api${path}`, {
  method,
  headers: { 'Content-Type': type, 'X-Visitor': visitor },
  body: method === 'GET' ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
});
const page = async (path) => (await fetch(site.url + path)).text();
const meta = (html, name) => html.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)">`))?.[1];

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
  const [mine, swaps] = reply.score, signed = new URL(reply.link, origin).search, isReal = async (result) => (await post(`/results/${result}`, null, { method: 'GET' })).json();
  assert.equal(swaps, 0);
  assert.ok(reply.link.startsWith(`pigeon/${mine}/?signed=`));

  const shared = await fetch(`${site.url}/${reply.link}`), html = await shared.text();
  assert.equal(shared.status, 200);
  assert.ok(html.includes(`data-view="shared" data-game="pigeon" data-card="${mine}"`));
  assert.match(html, mine > 4 ? /<title>I beat a pigeon, / : /<title>I lost to a pigeon, /);
  assert.deepEqual(await isReal(`pigeon/${mine}${signed}`), { real: true });
  assert.deepEqual(await isReal(`pigeon/${9 - mine}${signed}`), { real: false });
  assert.deepEqual(await isReal(`pigeon/${mine}`), { real: false });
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
    [404, '/results/', null, { method: 'GET' }],
    [404, `/matches/${'A'.repeat(22)}/moves`, { turn: 0, cup: 0 }],
    [405, '/matches', null, { method: 'GET' }],
    [405, '/results/pigeon/9?signed=x', {}],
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
  for (const path of ['/', '/pigeon/', '/nothing', '/health', '/src/main.js', '/api/matches']) {
    const { headers } = await fetch(site.url + path), policy = headers.get('content-security-policy');
    assert.equal(headers.get('x-content-type-options'), 'nosniff', path);
    assert.equal(headers.get('x-frame-options'), 'DENY', path);
    assert.ok(!policy.includes('unsafe'), path);
    assert.ok(policy.includes("default-src 'none'"), path);
  }
  const res = await fetch(site.url), html = await res.text(), inline = [...html.matchAll(/<script(?![^>]*(?:\bsrc=|ld\+json))[^>]*>([\s\S]*?)<\/script>/g)];
  assert.equal(inline.length, 1);
  assert.ok(res.headers.get('content-security-policy').includes(`'sha256-${createHash('sha256').update(inline[0][1]).digest('base64')}'`));
});

test('only the site itself can be read', async () => {
  for (const path of ['/../package.json', '/..%2fpackage.json', '/src/../../server/main.js', '//etc/passwd', '/%2e%2e/.env', '/.env', '/index.html', '/src', '/__proto__', '/pigeon/10/', '/pigeon/7/a', '/%']) {
    const { status, text } = await ask(path);
    assert.equal(status, 404, path);
    assert.ok(text.includes('data-view="wall"'), path);
  }
  assert.equal((await ask('//')).status, 400);
  assert.deepEqual([(await ask('/pigeon')).status, (await fetch(`${site.url}/pigeon/7?signed=x`)).url], [301, `${site.url}/pigeon/7/?signed=x`]);
});

test('every page has its own title, words and picture, and says where it is', async () => {
  const cards = GAMES.flatMap(({ id, cards }) => cards.map((_, card) => `/${id}/${card}/`)), own = ['/', ...GAMES.flatMap(({ id }) => [`/${id}/`, `/${id}/why/`])];
  const titles = new Set(), abouts = new Set();
  for (const path of [...own, ...cards]) {
    const html = await page(path), title = html.match(/<title>([^<]*)</)[1], about = meta(html, 'description'), picture = meta(html, 'og:image');
    assert.ok(!html.includes('{{'), path);
    assert.ok(title && about && html.includes(`<h1>${title}</h1>`), path);
    assert.ok(meta(html, 'og:image:alt'), path);
    assert.ok(picture.startsWith(`${origin}/previews/`), path);
    assert.equal((await fetch(picture.replace(origin, site.url))).headers.get('content-type'), 'image/jpeg', picture);
    // A friend's result is shown as itself, but search engines keep the page it leads to.
    const isCard = cards.includes(path);
    assert.ok(html.includes(`<link rel="canonical" href="${origin}${isCard ? `/${path.split('/')[1]}/` : path}">`), path);
    assert.equal(meta(html, 'og:url'), isCard ? undefined : origin + path);
    titles.add(title);
    if (!isCard) abouts.add(about);
  }
  assert.equal(titles.size, own.length + cards.length);
  assert.equal(abouts.size, own.length);

  const map = await page('/sitemap.xml');
  assert.deepEqual([...map.matchAll(/<loc>([^<]*)</g)].map((m) => m[1]), own.map((path) => origin + path));
  assert.ok((await page('/robots.txt')).includes(`Sitemap: ${origin}/sitemap.xml`));
  assert.deepEqual(JSON.parse((await page('/')).match(/ld\+json">(.*?)<\/script>/)[1]).url, `${origin}/`);
});

test('files that cannot change are kept, and the rest are checked', async () => {
  const [, address] = (await page('/')).match(/src="(\/src\/main\.js\?v=[^"]+)"/);
  const kept = await fetch(site.url + address), checked = await fetch(`${site.url}/src/main.js?v=old`);
  assert.match(kept.headers.get('cache-control'), /immutable/);
  assert.equal(checked.headers.get('cache-control'), 'no-cache');
  assert.equal((await fetch(`${site.url}/src/main.js`, { headers: { 'If-None-Match': checked.headers.get('etag') } })).status, 304);
});

test('a server that only plays matches answers the pages and nobody else', async () => {
  const started = await post('/matches', { game: 'pigeon' }, { at: referee });
  assert.equal(started.status, 201);
  assert.equal(started.headers.get('access-control-allow-origin'), origin);
  const asked = await fetch(`${referee.url}/api/matches`, { method: 'OPTIONS', headers: { Origin: 'https://elsewhere.example', 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' } });
  assert.equal(asked.status, 204);
  assert.equal(asked.headers.get('access-control-allow-origin'), origin);
  assert.equal(asked.headers.get('access-control-allow-headers'), 'content-type');
  for (const [from, to] of [['/', '/'], ['/pigeon', '/pigeon/'], ['/pigeon/7/?signed=x', '/pigeon/7/?signed=x'], ['//elsewhere.example', '/']]) {
    const visited = await fetch(referee.url + from, { redirect: 'manual' });
    assert.equal(visited.status, 301);
    assert.equal(visited.headers.get('location'), origin + to);
  }
  assert.equal((await fetch(`${referee.url}/health`)).status, 200);
  assert.equal((await fetch(`${site.url}/api/matches`, { method: 'OPTIONS' })).headers.get('access-control-allow-origin'), null);
});

test('the pages carry the same protection on a host that only serves files', async () => {
  const api = 'https://referee.example', files = createStatic(WEB_ROOT), html = createPages(files, GAMES, { origin, api }).get('/').body.toString();
  assert.ok(html.includes(`<meta http-equiv="Content-Security-Policy" content="${contentPolicy(files, api)}">`));
  assert.ok(html.includes(`connect-src 'self' ${api};`));
  assert.ok(html.includes(`data-api="${api}"`));

  const blueprint = readFileSync(new URL('../render.yaml', import.meta.url), 'utf8'), { headers } = await fetch(site.url);
  const set = Object.fromEntries([...blueprint.matchAll(/path: \/\*\n\s+name: (\S+)\n\s+value: "?(.*?)"?\n/g)].map(([, name, value]) => [name.toLowerCase(), value]));
  for (const name of ['cross-origin-opener-policy', 'permissions-policy', 'referrer-policy', 'x-content-type-options', 'x-frame-options']) assert.equal(set[name], headers.get(name), name);
  assert.ok(headers.get('content-security-policy').endsWith(set['content-security-policy']));
  assert.match(set['strict-transport-security'], /max-age=31536000/);
});
