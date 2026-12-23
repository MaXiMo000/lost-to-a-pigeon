import { createHmac, timingSafeEqual } from 'node:crypto';

const VERSION = 1, SIGNATURE = 16; // bytes

/**
 * Turns the score of a finished match into a short signed ticket for its share link, and back. The score
 * is in the ticket itself, so links outlive restarts and nothing about players is stored.
 */
export function createResults({ secret, games }) {
  const sign = (head) => createHmac('sha256', secret).update(head).digest().subarray(0, SIGNATURE);

  return {
    write(game, score) {
      const head = Buffer.from([VERSION, game.code, ...score]);
      return Buffer.concat([head, sign(head)]).toString('base64url');
    },

    /** The game and score on a ticket, or null when it was not written here. */
    read(ticket) {
      const bytes = Buffer.from(ticket, 'base64url'), head = bytes.subarray(0, -SIGNATURE);
      if (!head.length || bytes.toString('base64url') !== ticket) return null; // only one way to write each ticket
      if (!timingSafeEqual(sign(head), bytes.subarray(-SIGNATURE))) return null;
      const [version, code, ...score] = head, game = games.find((g) => g.code === code);
      return version === VERSION && game ? { game, score } : null;
    },
  };
}
