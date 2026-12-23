import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { brotliCompressSync } from 'node:zlib';

/** The folder with everything the browser gets. */
export const WEB_ROOT = fileURLToPath(new URL('../web', import.meta.url));

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8',
};
const KEEP = 'public, max-age=31536000, immutable';

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)]));

function entry(body, type) {
  const hash = createHash('sha256').update(body).digest('base64url').slice(0, 16);
  return { body, type, hash, etag: `"${hash}"`, brotli: /^text|xml/.test(type) ? brotliCompressSync(body) : null };
}

// The modules a page script loads: it and everything it imports, followed through `from '...'`.
function modulesFrom(files, start) {
  const found = new Set(), queue = [start];
  while (queue.length) {
    const url = queue.pop();
    if (found.has(url) || !files.has(url)) continue;
    found.add(url);
    for (const [, path] of files.get(url).body.toString().matchAll(/\bfrom\s*'(\.{1,2}\/[^']+)'/g)) queue.push(new URL(path, `http://page${url}`).pathname);
  }
  return [...found].sort();
}

/**
 * Serves the site from memory. Every file is read once at startup, so a request can only ever name a
 * file from that list and never touches the disk.
 *
 * The page links its styles, icon and script by content hash (?v=hash) and an import map does the same
 * for the modules, so browsers keep them for a year and fetch only what changed. `template` is that page,
 * and `inlineScripts` the Content-Security-Policy hash that allows its import map.
 */
export function createStatic(root) {
  const files = new Map();
  for (const file of walk(root)) {
    const type = TYPES[extname(file)];
    if (type) files.set(`/${relative(root, file).split(sep).join('/')}`, entry(readFileSync(file), type));
  }

  const hashed = (url) => `${url}?v=${files.get(url).hash}`;
  for (const [url, file] of files) {
    if (file.type !== TYPES['.css']) continue;
    const css = file.body.toString().replace(/url\("([^":?#]+)"\)/g, (all, path) => {
      const to = new URL(path, `http://page${url}`).pathname;
      return files.has(to) ? `url("${hashed(to)}")` : all;
    });
    files.set(url, entry(Buffer.from(css), file.type));
  }
  const modules = modulesFrom(files, '/src/main.js');
  const importMap = JSON.stringify({ imports: Object.fromEntries(modules.map((url) => [url, hashed(url)])) });
  const template = files.get('/index.html').body.toString()
    .replace(/ (href|src)="(\/[^":?#]+)"/g, (all, attr, path) => (files.has(path) ? ` ${attr}="${hashed(path)}"` : all))
    .replace('<script type="module"', () => [
      `<script type="importmap">${importMap}</script>`,
      ...modules.map((url) => `<link rel="modulepreload" href="${hashed(url)}">`),
      '<script type="module"',
    ].join('\n'));
  files.delete('/index.html');

  function send(req, res, file, cache, status = 200) {
    const headers = { 'Content-Type': file.type, 'Cache-Control': cache, ETag: file.etag, Vary: 'Accept-Encoding' };
    if (status === 200 && req.headers['if-none-match']?.split(',').some((tag) => tag.trim().replace(/^W\//, '') === file.etag)) {
      res.writeHead(304, headers).end();
      return;
    }
    const small = file.brotli && /\bbr\b/.test(req.headers['accept-encoding'] ?? '');
    const body = small ? file.brotli : file.body;
    res.writeHead(status, { ...headers, 'Content-Length': body.length, ...(small && { 'Content-Encoding': 'br' }) });
    res.end(req.method === 'HEAD' ? undefined : body);
  }

  return {
    files,
    template,
    hashed,
    inlineScripts: `'sha256-${createHash('sha256').update(importMap).digest('base64')}'`,

    /** Adds a file that is not on the disk. */
    addFile(url, text) { files.set(url, entry(Buffer.from(text), TYPES[extname(url)])); },

    /** Makes a page that sendPage can send. */
    page: (html) => entry(Buffer.from(html), TYPES['.html']),

    sendPage: (req, res, page, status) => send(req, res, page, 'no-cache', status),

    /** Sends the file at a path, or returns false when there is none. */
    sendFile(req, res, url) {
      const file = files.get(url.pathname);
      // A hashed URL always has the same content; anything else is checked back each time.
      if (file) send(req, res, file, url.searchParams.get('v') === file.hash ? KEEP : 'no-cache');
      return Boolean(file);
    },
  };
}
