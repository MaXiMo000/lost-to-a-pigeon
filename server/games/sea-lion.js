import { BEATS, MOST_TAPS, ROUNDS, gapOf, judge } from '../../web/src/games/sea-lion/beat.js';
import { CHECKED, FAIR, RULES, STEADY, STORY, STUDY } from '../../web/src/games/sea-lion/explained.js';
import { Refusal } from '../matches.js';

const LATEST = BEATS * gapOf(ROUNDS[0].bpm); // ms after the first beat, in the slowest round
const EARLY = 0.9; // a round cannot be over before this much of it has gone by

const LOST = { picture: 'sea-lion-lost', alt: 'A blue flyer that says LOST, to a sea lion. She wears headphones and stands in the word.' };
const FOUND = { picture: 'sea-lion-found', alt: 'A yellow flyer that says FOUND, the beat. A sea lion in headphones stands in the word.' };

/**
 * Tap along to a beat, for three rounds, more steadily than Ronan the sea lion did in the study. The taps are
 * timed in the browser. The server works out the result from them and makes sure that the time for a round has
 * really gone by, but it cannot know who or what made the taps.
 */
export const seaLion = {
  id: 'sea-lion',

  page: {
    title: 'Beat a sea lion at keeping a beat',
    about: 'Ronan is a real sea lion who kept a steadier beat than ten people. Tap along for three rounds and see if you can beat her.',
    text: [RULES],
    ...LOST,
  },
  why: {
    title: 'Ronan, the sea lion who keeps a beat',
    about: 'How a sea lion learned to move to a beat, what scientists measured, and how ten people did on the same test.',
    text: [STEADY, STUDY, FAIR, STORY, CHECKED],
    ...LOST,
  },

  begin: () => ({ state: { round: 0, won: 0, since: Date.now() }, opening: {} }),

  read({ taps }) {
    const sound = Array.isArray(taps) && taps.length <= MOST_TAPS
      && taps.every((tap, i) => Number.isInteger(tap) && tap >= 0 && tap <= LATEST && (!i || tap >= taps[i - 1]));
    if (!sound) throw new Refusal('rules', 'Those taps make no sense.');
    return taps.join();
  },

  play(state, move) {
    const round = ROUNDS[state.round];
    if (!round) throw new Refusal('rules', 'That match is over.');
    if (Date.now() - state.since < BEATS * gapOf(round.bpm) * EARLY) throw new Refusal('rules', 'That round cannot be over yet.');
    const result = judge(move ? move.split(',').map(Number) : [], round);
    if (result.won) state.won++;
    state.round++;
    state.since = Date.now();
    return { ...result, ...(state.round === ROUNDS.length && { score: [state.won] }) };
  },

  cardFor: ([won]) => won,
  cards: ROUNDS.concat(null).map((_, won) => {
    const hers = ROUNDS.length - won;
    return won > hers
      ? { title: `I kept a steadier beat than a sea lion, ${won} to ${hers}`, about: 'Three rounds of tapping along with Ronan. See if you can beat her too.', ...FOUND }
      : { title: `I lost to a sea lion, ${hers} to ${won}`, about: 'Three rounds of tapping along with Ronan. See if you can do better.', ...LOST };
  }),
};
