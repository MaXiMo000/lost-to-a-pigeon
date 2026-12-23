import { playMatches } from '../box/match.js';
import { endFlyer, startFlyer } from './flyer.js';
import { AFTER, MADE_UP, PLAY, START, boast, friend, verdict } from './lines.js';
import { playMatch } from './play.js';
import { showWhy } from './why.js';

const game = {
  start: startFlyer,
  playMatch,
  end: (ink, { score: [fries, swaps], fat }) => ({ poster: endFlyer(ink, fries, fat), ...verdict(fries, swaps), boast: boast(fries) }),
  labels: AFTER,
  showWhy,
};

/** The pigeon and his three cups. */
export const pigeon = {
  id: 'pigeon',
  name: START.name,

  madeUp: MADE_UP,

  /** The flyer that starts it, or the one for a friend's match with this many `fries`. */
  open(ink, fries) {
    return { poster: startFlyer(ink, fries), ...(fries === undefined ? START : friend(fries)), tabs: [{ label: PLAY, tears: true, run: (street) => playMatches(street, game) }] };
  },

  explain: () => showWhy(),
};
