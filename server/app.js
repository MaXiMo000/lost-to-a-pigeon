import { createServer } from 'node:http';
import { createApi } from './api.js';
import { clientAddress, networkOf } from './address.js';
import { GAMES } from './games/index.js';
import { createMatches } from './matches.js';
import { contentPolicy, createPages } from './pages.js';
import { createResults } from './results.js';
import { WEB_ROOT, createStatic } from './static.js';

const plain = (res, status, text, headers = {}) => res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', ...headers }).end(text);

/**
 * Starts the site and its API. `origin` is its public address, such as https://example.com, `secret` signs
 * result links, and `addressHeader` is where a proxy in front passes on the visitor's address. With `apiOnly`
 * the pages are at `origin` as plain files (see export.js), and this server only plays the matches for them.
 */
export async function startServer({ port = 8080, host = '0.0.0.0', origin, apiOnly = false, secret, addressHeader, production = false }) {
  const results = createResults(secret);
  const matches = createMatches({
    games: GAMES,
    onEnd(game, score) {
      if (production) console.log(`A match of ${game.id} ended ${score.join(', ')}.`);
      return results.write(`${game.id}/${game.cardFor(score)}`);
    },
  });
  const api = createApi(matches, results), site = createStatic(WEB_ROOT), pages = createPages(site, GAMES, { origin });

  const headers = {
    'Content-Security-Policy': `${contentPolicy(site)}; frame-ancestors 'none'`,
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    ...(production && { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' }),
    ...(apiOnly && { 'Access-Control-Allow-Origin': origin }),
  };

  async function route(req, res) {
    const url = URL.parse(req.url, 'http://site');
    if (!url) return plain(res, 400, 'That address could not be read.');
    if (apiOnly && req.method === 'OPTIONS') return res.writeHead(204, { 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Max-Age': '7200' }).end();
    if (url.pathname.startsWith('/api/')) return api(req, res, url.pathname, networkOf(clientAddress(req, addressHeader)));
    if (req.method !== 'GET' && req.method !== 'HEAD') return plain(res, 405, 'Use GET.', { Allow: 'GET, HEAD' });
    if (url.pathname === '/health') return plain(res, 200, 'ok');
    if (apiOnly) return plain(res, 301, 'The site has moved.', { Location: origin + url.pathname });
    if (site.sendFile(req, res, url)) return;

    // A shared result has a signature after its card, which the page asks the API about.
    const page = pages.get(url.pathname) ?? pages.get(url.pathname.match(/^(\/[^/]+\/\d+)\/[\w-]+$/)?.[1]);
    site.sendPage(req, res, page ?? pages.get('/'), page ? 200 : 404);
  }

  const server = createServer({
    maxHeaderSize: 8 * 1024,
    headersTimeout: 5_000,
    requestTimeout: 10_000,
    connectionsCheckingInterval: 2_500, // how often the two limits above are looked at
    keepAliveTimeout: 75_000, // longer than a proxy keeps a connection, so it never picks one that is closing
  }, async (req, res) => {
    for (const name in headers) res.setHeader(name, headers[name]);
    try {
      await route(req, res);
    } catch (err) {
      if (err.code === 'ECONNRESET') return; // the visitor left
      console.error(`${req.method} request failed:`, err);
      if (!res.headersSent) plain(res, 500, 'Something went wrong.');
      else res.destroy();
    }
  });

  await new Promise((resolve, reject) => server.once('error', reject).listen(port, host, resolve));
  return {
    url: `http://localhost:${server.address().port}`,
    close: () => new Promise((resolve) => {
      server.close(resolve);
      server.closeIdleConnections();
    }),
  };
}
