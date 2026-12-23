const SERVER = document.body.dataset.api; // where matches are played, or nothing when that is this site itself
const PATIENCE = 90_000; // ms to go on asking; a server that was asleep can take a minute to answer
const ONE_TRY = 15_000;  // ms for one answer
const PAUSE = 1_000;     // ms before asking again

/** What went wrong, in words for the player. `over` means the match no longer exists. */
export class Trouble extends Error {
  constructor(message, over = false) {
    super(message);
    this.over = over;
  }
}

async function request(path, body) {
  const res = await fetch(`${SERVER}/api${path}`, {
    ...(body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(ONE_TRY),
  });
  const reply = await res.json();
  if (!res.ok) throw new Trouble(reply.error, reply.over);
  return reply;
}

// The server gives the same answer to the same move, so it is safe to ask again.
async function ask(path, body) {
  const until = performance.now() + PATIENCE;
  for (;;) {
    try {
      return await request(path, body);
    } catch (err) {
      if (err instanceof Trouble) throw err;
      if (!navigator.onLine || performance.now() > until) throw new Trouble('No answer from the street. Check your connection.');
      await new Promise((done) => setTimeout(done, PAUSE));
    }
  }
}

/** Wakes the server up early, in case it is asleep by the time a match starts. */
export function wake() {
  if (SERVER) fetch(`${SERVER}/health`).catch(() => {});
}

/** True unless the server says that it never signed this result, such as pigeon/7. */
export const isReal = (result, signed) => ask(`/results/${result}?${new URLSearchParams({ signed })}`).then(({ real }) => real, () => true);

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
