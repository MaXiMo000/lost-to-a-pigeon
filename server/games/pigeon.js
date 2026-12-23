import { createHash, randomBytes, randomInt } from 'node:crypto';
import { KNOWS, PUZZLE, REASON, RULES, STORY, STUDY } from '../../web/src/games/pigeon/explained.js';
import { Refusal } from '../matches.js';

export const ROUNDS = 9; // odd, so a match never ends level
const CUPS = 3;

// The dealer's note for one round: the round, the cup hiding the fry, and which of two empty cups he
// knocks over when he has the choice. Its hash goes to the player before play and the note itself after the
// round, so anyone can check that nothing moved. The random tail keeps the hash from being guessed.
function deal(round) {
  const fry = randomInt(CUPS), either = randomInt(2);
  const note = `${round}:${fry}:${either}:${randomBytes(16).toString('hex')}`;
  return { fry, either, note, seal: createHash('sha256').update(note).digest('hex') };
}

// The first cup is taken. He knocks over an empty one, never the player's and never the one with the fry.
function pick(state, cup) {
  const { fry, either } = state.deals[state.round];
  const empty = [0, 1, 2].filter((c) => c !== cup && c !== fry);
  state.first = cup;
  state.lifted = empty[empty.length === 1 ? 0 : either];
  return { lifted: state.lifted };
}

// The player keeps the first cup or takes the last one. The pigeon gets whichever is left.
function choose(state, cup) {
  if (cup === state.lifted) throw new Refusal('rules', 'That cup is already empty.');
  const { fry, note } = state.deals[state.round];
  if (cup !== state.first) state.swaps++;
  if (cup === fry) state.fries++;
  state.first = -1;
  state.round++;
  return { fry, note, ...(state.round === ROUNDS && { score: [state.fries, state.swaps] }) };
}

const fries = (n) => (n === 1 ? '1 fry' : `${n} fries`);
const LOST = { picture: 'pigeon-lost', alt: 'A pink flyer that says LOST, to a pigeon. He stands in the word and stares at you.' };

/** Three cups and one fry, for nine rounds, against a pigeon who takes the cup you leave. */
export const pigeon = {
  id: 'pigeon',

  page: {
    title: 'Beat a pigeon at the Monty Hall game',
    about: 'One fry, three cups, nine rounds. Real pigeons learned how to win this game. Students did not. Can you?',
    text: [RULES],
    ...LOST,
  },
  why: {
    title: 'The Monty Hall problem, explained by a pigeon',
    about: 'Three cups, one fry, and a pigeon who knows where it is. Why swapping wins two times in three, and how real pigeons found out.',
    text: [PUZZLE, REASON, KNOWS, STUDY, STORY],
    ...LOST,
  },

  begin() {
    const deals = Array.from({ length: ROUNDS }, (_, round) => deal(round));
    return { state: { deals, round: 0, first: -1, lifted: -1, fries: 0, swaps: 0 }, opening: { seals: deals.map((d) => d.seal) } };
  },

  read({ cup }) {
    if (!Number.isInteger(cup) || cup < 0 || cup >= CUPS) throw new Refusal('rules', 'Pick one of the three cups.');
    return cup;
  },

  play(state, cup) {
    if (state.round === ROUNDS) throw new Refusal('rules', 'That match is over.');
    return state.first < 0 ? pick(state, cup) : choose(state, cup);
  },

  cardFor: ([mine]) => mine,
  cards: Array.from({ length: ROUNDS + 1 }, (_, mine) => {
    const his = ROUNDS - mine;
    return mine > his
      ? { title: `I beat a pigeon, ${fries(mine)} to ${his}`, about: 'Three cups, one fry, nine rounds. See if you can beat him too.', picture: `pigeon-${mine}`, alt: `A yellow flyer that says FOUND, ${fries(mine)}. A pigeon stands in the word and stares at you.` }
      : { title: `I lost to a pigeon, ${fries(his)} to ${mine}`, about: 'Three cups, one fry, nine rounds. See if you can do better.', ...LOST };
  }),
};
