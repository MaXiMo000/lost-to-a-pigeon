import { randomBytes } from 'node:crypto';

const IDLE_FOR = 30 * 60_000; // ms a match waits for the next move before it is forgotten
const MOST_MATCHES = 20_000;

/** Why a request was refused: `missing` when there is no such thing, `rules` when it is not allowed now. */
export class Refusal extends Error {
  constructor(kind, message) {
    super(message);
    this.kind = kind;
  }
}

/**
 * Runs matches of any game in games/. A match is played here and not in the browser: a player sends
 * moves, one turn at a time, and gets back only what that move shows them. `onEnd` makes the link to a
 * finished match.
 *
 * Matches are kept in memory, least recently played first.
 * shortcut: one process, and a restart ends open matches. Move them to a shared store to run several.
 */
export function createMatches({ games, onEnd, now = Date.now, idleFor = IDLE_FOR, most = MOST_MATCHES }) {
  const matches = new Map();

  function forget() {
    for (const [id, match] of matches) {
      if (matches.size <= most && now() - match.playedAt < idleFor) break;
      matches.delete(id);
    }
  }

  function find(id) {
    forget();
    const match = matches.get(id);
    if (!match) throw new Refusal('missing', 'That match is over. Start a new one.');
    match.playedAt = now();
    matches.delete(id); // put it back at the end of the queue
    matches.set(id, match);
    return match;
  }

  return {
    start(name) {
      const game = games.find((g) => g.id === name);
      if (!game) throw new Refusal('missing', 'There is no such game.');
      const id = randomBytes(16).toString('base64url'), { state, opening } = game.begin();
      matches.set(id, { game, state, turns: [], playedAt: now() });
      forget();
      return { id, ...opening };
    },

    /**
     * Makes the move for a turn, counted from 0. Sending the same move again gives the same answer, so
     * a lost reply can be asked for again, but a move that was made cannot be changed.
     */
    move(id, body) {
      const { game, state, turns } = find(id), { turn } = body, move = game.read(body);
      if (!Number.isInteger(turn) || turn < 0 || turn > turns.length) throw new Refusal('rules', 'It is not time for that move.');
      if (turn < turns.length) {
        if (turns[turn].move !== move) throw new Refusal('rules', 'That move is already made.');
        return turns[turn].reply;
      }
      const reply = game.play(state, move);
      if (reply.score) reply.link = onEnd(game, reply.score);
      turns.push({ move, reply });
      return reply;
    },
  };
}
