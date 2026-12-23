import { playMatches } from '../box/match.js';
import { endFlyer, startFlyer } from './flyer.js';
import { AFTER, MADE_UP, PLAY, START, boast, friend, verdict } from './lines.js';
import { playMatch } from './play.js';
import { showWhy } from './why.js';

const game = {
  start: startFlyer,
  playMatch,
  end: (ink, { score: [won], results }) => ({ poster: endFlyer(ink, won), ...verdict(won, results), boast: boast(won) }),
  labels: AFTER,
  showWhy,
};

/** Ronan the sea lion, and a beat to keep. */
export const seaLion = {
  id: 'sea-lion',
  name: START.name,

  madeUp: MADE_UP,

  /** The flyer that starts it, or the one for a friend's match with this many `rounds` won. */
  open(ink, rounds) {
    return { poster: startFlyer(ink, rounds), ...(rounds === undefined ? START : friend(rounds)), tabs: [{ label: PLAY, tears: true, run: (street) => playMatches(street, game) }] };
  },

  explain: () => showWhy(),
};
