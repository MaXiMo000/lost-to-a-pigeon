import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createApi } from './api.js';
import { clientAddress, networkOf } from './address.js';
import { GAMES } from './games/index.js';
import { createMatches } from './matches.js';
import { createPages } from './pages.js';
import { createResults } from './results.js';
import { createStatic } from './static.js';

const WEB_ROOT = fileURLToPath(new URL('../web', import.meta.url));

// Everything comes from this site and nothing else may frame it. Text can never become markup or script:
// trusted types turn the browser functions that would do that into errors.
const policy = (inlineScripts) => [
  "default-src 'none'", `script-src 'self' ${inlineScripts}`, "style-src 'self'", "font-src 'self'", "img-src 'self'", "connect-src 'self'",
  "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'", "require-trusted-types-for 'script'", "trusted-types 'none'",
].join('; ');

const plain = (res, status, text, headers = {}) => res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', ...headers }).end(text);

/**
 * Starts the site and its API. `origin` is its public address, such as https://example.com, `secret` signs
 * result links, and `addressHeader` is where a proxy in front passes on the visitor's address.
 */
export async function startServer({ port = 8080, host = '0.0.0.0', origin, secret, addressHeader, production = false }) {
  const results = createResults({ secret, games: GAMES });
  const api = createApi(createMatches({ games: GAMES, onEnd: results.write }));
  const site = createStatic(WEB_ROOT), pages = createPages(site, GAMES, origin);

  const headers = {
    'Content-Security-Policy': policy(site.inlineScripts),
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    ...(production && { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' }),
  };

  async function route(req, res) {
    const url = URL.parse(req.url, 'http://site');
    if (!url) return plain(res, 400, 'That address could not be read.');
    if (url.pathname.startsWith('/api/')) return api(req, res, url.pathname, networkOf(clientAddress(req, addressHeader)));
    if (req.method !== 'GET' && req.method !== 'HEAD') return plain(res, 405, 'Use GET.', { Allow: 'GET, HEAD' });
    if (url.pathname === '/health') return plain(res, 200, 'ok');
    if (site.sendFile(req, res, url)) return;

    const result = url.pathname.startsWith('/r/') && results.read(url.pathname.slice(3));
    const page = url.pathname === '/' ? pages.wall : result ? pages.result(result) : pages.flyer(url.pathname.slice(1));
    site.sendPage(req, res, page ?? pages.wall, page ? 200 : 404);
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
