import { COLOURS as C } from '../../art/colours.js';
import { Face } from '../../face.js';
import { Poster } from '../../poster.js';
import { Bird } from './bird.js';

export const ROUNDS = 9;

const PLAY = ['Play the', 'pigeon'], AFTER = [['Play again'], ['Share'], ['Why swapping', 'wins']];

const isWin = (fries) => fries > ROUNDS - fries;

function flyer(ink, { fries = 0, fat = 0.4, labels }) {
  const won = isWin(fries), face = { word: won ? 'FOUND' : 'LOST', title: won ? `${fries} fries` : 'to a pigeon' };
  return new Poster({
    face: new Face(ink, { ...face, animal: new Bird(ink, { fat }) }),
    paper: won ? C.found : C.flyer,
    labels,
    across: labels.length < ROUNDS,
  });
}

/** The flyer that starts a match, with one tab for each round. With `fries` it shows a friend's match. */
export const startFlyer = (ink, fries) => flyer(ink, { fries, labels: Array(ROUNDS).fill(PLAY) });

/** The flyer that goes up when a match is over: LOST, or FOUND when the player won. */
export const endFlyer = (ink, fries, fat) => flyer(ink, { fries, fat, labels: AFTER });
