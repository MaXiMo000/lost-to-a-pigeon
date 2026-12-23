import { randomBytes } from 'node:crypto';
import { startServer } from './app.js';

const { PORT, HOST, SITE_URL, RENDER_EXTERNAL_URL, RESULT_SECRET, ADDRESS_HEADER, NODE_ENV } = process.env;
const production = NODE_ENV === 'production', address = SITE_URL || RENDER_EXTERNAL_URL;

if (production && (RESULT_SECRET ?? '').length < 32) {
  console.error('Set RESULT_SECRET to at least 32 random characters. See .env.example.');
  process.exit(1);
}

const app = await startServer({
  port: Number(PORT) || 8080,
  host: HOST || '0.0.0.0',
  origin: address && new URL(address).origin,
  secret: RESULT_SECRET || randomBytes(32), // without one, share links last until the next restart
  addressHeader: ADDRESS_HEADER?.toLowerCase(),
  production,
});
console.log(`Lost to a Pigeon is at ${app.url}`);

for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => app.close().then(() => process.exit(0)));
