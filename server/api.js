import { Refusal } from './matches.js';
import { createLimiter } from './limiter.js';

const BODY_LIMIT = 256; // bytes; a move is 20, or 180 for a round of taps
const STARTS_PER_MINUTE = 60, MOVES_PER_MINUTE = 900; // from one network, which can be a whole school
const MOVES = /^\/api\/matches\/([\w-]{22})\/moves$/, RESULTS = '/api/results/';

class HttpError extends Error {
  constructor(status, message, headers) {
    super(message);
    this.status = status;
    this.headers = headers;
  }
}

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(body));
}

// Other sites cannot send this content type without asking first, and only this site ever gets a yes, so
// matches can only be played from here.
async function readJson(req) {
  if (!/^application\/json\b/.test(req.headers['content-type'] ?? '')) throw new HttpError(415, 'Send JSON.');
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > BODY_LIMIT) throw new HttpError(413, 'That request is too large.', { Connection: 'close' });
    chunks.push(chunk);
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (body && typeof body === 'object' && !Array.isArray(body)) return body;
  } catch {
    // falls through to the error below
  }
  throw new HttpError(400, 'That request could not be read.');
}

/** The JSON API. The returned handler answers every path under /api/. */
export function createApi(matches, results) {
  const mayStart = createLimiter({ limit: STARTS_PER_MINUTE }), mayMove = createLimiter({ limit: MOVES_PER_MINUTE });

  const allow = (hit, network) => {
    if (!hit(network)) throw new HttpError(429, 'Too many tries from here. Wait a minute, then go on.', { 'Retry-After': '60' });
  };

  async function answer(req, res, { pathname: path, searchParams }, network) {
    const id = path.match(MOVES)?.[1], result = path.startsWith(RESULTS) && path.slice(RESULTS.length);
    if (!id && !result && path !== '/api/matches') throw new HttpError(404, 'Nothing here.');
    const method = result ? 'GET' : 'POST';
    if (req.method !== method) throw new HttpError(405, `Use ${method}.`, { Allow: method });
    allow(id || result ? mayMove : mayStart, network);
    if (result) return send(res, 200, { real: results.isReal(result, searchParams.get('signed') ?? '') });
    const body = await readJson(req);
    if (id) send(res, 200, matches.move(id, body));
    else send(res, 201, matches.start(body.game));
  }

  return async function handle(req, res, url, network) {
    try {
      await answer(req, res, url, network);
    } catch (err) {
      if (err instanceof Refusal) send(res, err.kind === 'missing' ? 404 : 409, { error: err.message, over: err.kind === 'missing' });
      else if (err instanceof HttpError) send(res, err.status, { error: err.message }, err.headers);
      else throw err;
    }
  };
}
