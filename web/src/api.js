const WAITS = [400, 1200]; // ms before asking again when the network lets us down
const PATIENCE = 8_000;    // ms for one answer

/** What went wrong, in words for the player. `over` means the match no longer exists. */
export class Trouble extends Error {
  constructor(message, over = false) {
    super(message);
    this.over = over;
  }
}

async function post(path, body) {
  const res = await fetch(`/api${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(PATIENCE),
  });
  const reply = await res.json();
  if (!res.ok) throw new Trouble(reply.error, reply.over);
  return reply;
}

// The server gives the same answer to the same move, so it is safe to ask again.
async function ask(path, body) {
  for (const wait of WAITS) {
    try {
      return await post(path, body);
    } catch (err) {
      if (err instanceof Trouble) throw err;
      await new Promise((done) => setTimeout(done, wait));
    }
  }
  return post(path, body).catch((err) => {
    throw err instanceof Trouble ? err : new Trouble('No answer from the street. Check your connection.');
  });
}

/** Starts a match and returns its opening and a function that makes the next move. */
export async function startMatch(game) {
  const { id, ...opening } = await ask('/matches', { game });
  let turn = 0;
  return {
    opening,
    async move(move) {
      const reply = await ask(`/matches/${id}/moves`, { turn, ...move });
      turn++;
      return reply;
    },
  };
}
