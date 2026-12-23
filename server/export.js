// Writes the whole site to dist/ as plain files, for a host that only serves files. Matches are then played on
// a server elsewhere, at API_URL.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GAMES } from './games/index.js';
import { createPages } from './pages.js';
import { WEB_ROOT, createStatic } from './static.js';

const OUT = fileURLToPath(new URL('../dist', import.meta.url));
const { SITE_URL, API_URL } = process.env;
if (!SITE_URL || !API_URL) {
  console.error('Set SITE_URL to where these files will be, and API_URL to the server that plays the matches.');
  process.exit(1);
}

const site = createStatic(WEB_ROOT), pages = createPages(site, GAMES, { origin: new URL(SITE_URL).origin, api: new URL(API_URL).origin });

function write(path, { body }) {
  const file = join(OUT, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, body);
}

rmSync(OUT, { recursive: true, force: true });
for (const [path, file] of site.files) write(path, file);
for (const [path, page] of pages) write(`${path}/index.html`, page);
write('/404.html', pages.get('/'));
console.log(`${pages.size} pages and ${site.files.size} files are in dist/`);
