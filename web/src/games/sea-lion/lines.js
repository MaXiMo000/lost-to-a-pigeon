import { ROUNDS } from './beat.js';
import { isWin } from './flyer.js';

// Everything this game says.

export const PLAY = 'Tear off a tab to play', AFTER = { again: 'Play again', share: 'Share', why: 'How she does it' };

export const START = {
  name: 'Lost to a sea lion',
  text: 'Ronan, a real sea lion, kept a steadier beat than ten people. Tear off a tab and try.',
};

/** For someone who follows a link with a score that nobody got. */
export const MADE_UP = 'Somebody made that score up. Tear off a tab and get a real one.';

export const ASK = { listen: 'Tap with her.', ready: 'Tap the pad to start.', warmUp: 'Warm up', tap: 'Tap', again: 'Once more', mute: 'Mute', unmute: 'Unmute' };

const beats = (n) => (n === 1 ? '1\u00a0beat' : `${n}\u00a0beats`);

export const SAY = {
  wait: 'She is putting her headphones on.',
  asleep: 'She has dozed off. It can take her a minute to wake up.',
  warmUp: 'First a warm-up. Turn your sound on, or watch her head.',
  tuning: 'Once on every beat. This one does not count.',
  notYet: 'Not quite. Tap once on every beat, as she drops her head.',
  retune: 'The sound has changed, so warm up again.',
  stopped: 'The beat was cut off. That round starts over.',
  rules: 'Keep the gaps between your taps even. The steadier one wins the round.',
  speed: (round) => `Round ${round + 1} of ${ROUNDS.length}. ${ROUNDS[round].bpm} beats a minute.`,
  practice: 'The first five beats are practice.',
  counts: 'Now every tap counts. Stay in the grey.',
  checking: 'Measuring your gaps.',
};

/** What a round came to. */
export function outcome({ spread, missed, extra, offSpeed, won }, { hers }) {
  if (offSpeed) return 'You drifted away from the beat, so she wins that one.';
  if (missed) return `You missed ${beats(missed)}, so she wins that one.`;
  if (extra) return 'More taps than beats, so she wins that one.';
  const sums = `Your gaps varied by ${spread}\u00a0ms, hers by ${hers}.`;
  return won ? `${sums} Your round.` : `${sums} Her round.`;
}

const score = (mine, hers) => `${mine}\u00a0to\u00a0${hers}`;

/** The words on the flyer that goes up after a match, from the rounds won and the `results` of all of them. */
export function verdict(mine, results) {
  const hers = ROUNDS.length - mine, played = results.map(({ spread }, i) => ({ spread, hers: ROUNDS[i].hers })).filter((r) => r.spread !== undefined);
  const name = isWin(mine) ? 'Found the beat' : START.name;
  const result = isWin(mine) ? `You beat her, ${score(mine, hers)}.` : `She beat you, ${score(hers, mine)}.`;
  if (!played.length) return { name, text: `${result} You never quite found the beat.` };
  const best = played.reduce((a, b) => (b.spread - b.hers < a.spread - a.hers ? b : a));
  return { name, text: `${result} In your best round your gaps varied by ${best.spread}\u00a0ms, hers by ${best.hers}.` };
}

/** The words on the flyer for someone who follows a friend's link. */
export function friend(mine) {
  const hers = ROUNDS.length - mine;
  return isWin(mine)
    ? { name: 'Found the beat', text: `Your friend kept a steadier beat than Ronan, ${score(mine, hers)}. Tear off a tab and see if you can.` }
    : { name: START.name, text: `Ronan beat your friend, ${score(hers, mine)}. Tear off a tab and do better.` };
}

/** What goes out with a share link. */
export function boast(mine) {
  const hers = ROUNDS.length - mine;
  return isWin(mine) ? `I kept a steadier beat than a sea lion, ${mine} to ${hers}. Your turn.` : `I lost to a sea lion, ${hers} to ${mine}. Can you do better?`;
}

/** The words on the sheet that explains the game, next to those in explained.js. */
export const WHY = {
  title: 'How steady you were',
  about: 'Ronan keeps the beat',
  chart: 'How much the gaps between beats varied, in thousandths of a second. Shorter is steadier.',
  speed: (bpm) => `${bpm} beats a minute`,
  rows: ({ hers, people }, result) => [
    { who: 'Ronan', ms: hers },
    ...(result ? [{ who: 'You just now', ms: result.spread, isYou: true }] : []),
    { who: 'People, on average', ms: people },
  ],
  none: 'lost it',
  delay: 'Late sound does not matter',
  play: 'Play the sea lion',
};
