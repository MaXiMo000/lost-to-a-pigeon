import { showWhy } from './why.js';
import { ROUNDS, endFlyer, startFlyer } from './flyer.js';
import { AFTER, MADE_UP, PLAY, START, boast, friend, verdict } from './lines.js';
import { playMatch } from './play.js';

// A fresh flyer whose first tab is already off, for matches that do not start at the flyer.
function startedFlyer(ink) {
  const poster = startFlyer(ink), tab = poster.tabs[Math.floor(ROUNDS / 2)];
  tab.torn = 1;
  tab.gone = true;
  return poster;
}

async function play(street) {
  const { stage } = street;
  let match = await playMatch(street);
  while (!match) {
    stage.paste(startedFlyer(stage.ink));
    match = await playMatch(street);
  }
  const [fries, swaps] = match.score, poster = endFlyer(stage.ink, fries, match.fat);
  await street.live(stage.lookDown(0));
  await street.live(stage.paste(poster));
  street.present({
    poster,
    ...verdict(fries, swaps),
    tabs: [
      { label: AFTER.again, tears: true, run: () => { stage.paste(startedFlyer(stage.ink)); return play(street); } },
      { label: AFTER.share, run: () => street.share(boast(fries), match.link) },
      { label: AFTER.why, run: () => showWhy(match) },
    ],
  });
}

/** The pigeon and his three cups. */
export const pigeon = {
  id: 'pigeon',
  name: START.name,

  madeUp: MADE_UP,

  /** The flyer that starts it, or the one for a friend's match with this many `fries`. */
  open(ink, fries) {
    return { poster: startFlyer(ink, fries), ...(fries === undefined ? START : friend(fries)), tabs: [{ label: PLAY, tears: true, run: play }] };
  },

  explain: () => showWhy(),
};
