import { COLOURS as C } from '../../art/colours.js';
import { Face } from '../../face.js';
import { Poster } from '../../poster.js';
import { ROUNDS } from './beat.js';
import { SeaLion } from './lion.js';

const PLAY = ['Play the', 'sea lion'], AFTER = [['Play again'], ['Share'], ['How she', 'does it']];

export const isWin = (rounds) => rounds > ROUNDS.length - rounds;

function flyer(ink, won, labels) {
  const face = won ? { word: 'FOUND', title: 'the beat' } : { word: 'LOST', title: 'to a sea lion' };
  return new Poster({ face: new Face(ink, { ...face, animal: new SeaLion(ink), dark: true }), paper: won ? C.found : C.sky, labels, across: true });
}

/** The flyer that starts a match, with one tab for each round. With the `rounds` a friend won it shows their match. */
export const startFlyer = (ink, rounds = 0) => flyer(ink, isWin(rounds), ROUNDS.map(() => PLAY));

/** The flyer that goes up when a match is over: LOST, or FOUND when the player won. */
export const endFlyer = (ink, rounds) => flyer(ink, isWin(rounds), AFTER);
