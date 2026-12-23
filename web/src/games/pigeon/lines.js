import { ROUNDS } from './flyer.js';

// Everything the game says. The narrator is a nature documentary that has been on this street too long.

export const PLAY = 'Tear off a tab to play', AFTER = { again: 'Play again', share: 'Share', why: 'Why swapping wins' };

export const START = {
  name: 'Lost to a pigeon',
  text: 'Real pigeons learned to win this game. Students did not. Tear off a tab and try.',
};

/** For someone who follows a link with a score that nobody got. */
export const MADE_UP = 'Somebody made that score up. Tear off a tab and get a real one.';

export const ASK = { pick: 'Pick a cup.', choose: 'Keep your cup, or swap?', keep: 'Keep my cup', swap: 'Swap cups' };

export const SAY = {
  wait: 'He is setting up.',
  asleep: 'He has dozed off. It can take him a minute to wake up.',
  first: 'One of these has a fry under it. He knows which.',
  checking: 'He looks at the other two.',
  // What he does in each round. The last one is for all rounds after that.
  empty: [
    'He knows where the fry is, so the cup he knocks over is always empty.',
    'Empty, as always. He gets whichever cup you leave.',
    'Empty, as always.',
  ],
};

const EATEN = [
  'He eats it. He looks at you while he does.',
  'Gone in one gulp. He has no teeth, so there is no chewing.',
  'That was your fry. It is his now, in every sense.',
  'He saw that coming. You did not.',
  'Down it goes. He is getting rounder.',
  'He was not even hungry.',
  'He did not even taste it.',
  'He makes it look easy. For him it is.',
  'He swallows. Nobody says anything.',
];

const KEPT = [
  'Yours. He is pretending not to care.',
  'You got the fry. He will remember your face.',
  'Your fry. He stares at the place where it was.',
  'You win this one. The mood on the box has changed.',
  'Correct cup. He checks under it anyway.',
  'Yours. He takes this personally.',
  'You got it. He looks at his empty cup, then at you.',
  'The fry is yours. He blinks first.',
  'Yours. He would like to speak to someone.',
];

const shuffled = (lines) => {
  const deck = [...lines];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
};

/** One line after each round, none of them twice in a match. */
export function createNarrator() {
  const eaten = shuffled(EATEN), kept = shuffled(KEPT);
  return (won) => (won ? kept : eaten).pop();
}

// Numbers stay on one line with what they count.
const fries = (n) => (n === 1 ? '1\u00a0fry' : `${n}\u00a0fries`);
const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n}\u00a0times`);
const score = (mine, his) => `${mine}\u00a0to\u00a0${his}`;

/** The words on the flyer that goes up after a match. */
export function verdict(mine, swaps) {
  const his = ROUNDS - mine, won = mine > his, mostly = swaps > ROUNDS / 2;
  const result = won ? `You beat him, ${score(mine, his)}.` : `He ate ${fries(his)}. You got ${mine || 'none'}.`;
  const swapped = swaps === ROUNDS ? 'You swapped every time' : swaps ? `You swapped ${times(swaps)}` : 'You never swapped';
  const why = won
    ? mostly ? `${swapped}, which is how pigeons win.` : `${swapped}, so that was mostly luck.`
    : mostly ? `${swapped}, which is the right idea. He got lucky.` : `${swapped}. That is the whole problem.`;
  return { name: won ? `Found ${fries(mine)}` : START.name, text: `${result} ${why}` };
}

/** The words on the flyer for someone who follows a friend's link. */
export function friend(mine) {
  const his = ROUNDS - mine;
  return mine > his
    ? { name: `Found ${fries(mine)}`, text: `Your friend beat this pigeon, ${score(mine, his)}. Tear off a tab and see if you can.` }
    : { name: START.name, text: `This pigeon ate ${fries(his)}. Your friend got ${mine || 'none'}. Tear off a tab and do better.` };
}

/** What goes out with a share link. */
export function boast(mine) {
  const his = ROUNDS - mine;
  return mine > his ? `I beat a pigeon, ${fries(mine)} to ${his}. Your turn.` : `I lost to a pigeon, ${fries(his)} to ${mine}. Can you do better?`;
}

/** The words on the sheet that explains the game, next to those in explained.js. */
export const WHY = {
  title: 'Why swapping wins',
  puzzle: 'The Monty Hall problem',
  cases: 'All three ways it can go. Pink is the cup you get if you swap.',
  replay: 'Where the fry was in your match. Pink is the cup you took.',
  first: 'Your first cup',
  last: 'The last cup',
  sums: (kept, swapped) => `Keeping your first cup every time would have won you ${fries(kept)}. Swapping every time, ${fries(swapped)}.`,
  hundred: 'A hundred rounds',
  dealt: 'Nine rounds can go against you. Here are a hundred, dealt just now.',
  keep: 'Keep every time',
  swap: 'Swap every time',
  fries,
  deal: 'Deal another hundred',
  swapped: (you) => [
    { who: 'Pigeons on day one', share: 0.36 },
    ...(you === undefined ? [] : [{ who: 'You just now', share: you, isYou: true }]),
    { who: 'Students after 150 rounds', share: 0.66 },
    { who: 'Pigeons on day thirty', share: 0.96 },
  ].sort((a, b) => a.share - b.share).map((row) => ({ ...row, says: `${Math.round(row.share * 100)}%` })),
  play: 'Play the pigeon',
  fair: 'He did not cheat',
  unchecked: 'All nine rounds were set before you picked your first cup, and sealed.',
  sealed: 'All nine rounds were set before you picked your first cup, and sealed. Your browser has just checked every seal, and they all match.',
  broken: (round) => `Round ${round} does not match the seal you were given before it. That should never happen.`,
  show: 'Show the seals',
  how: 'For each round: the note he wrote before you started, then the SHA-256 seal you were sent. The note says the round, the cup with the fry and which empty cup he knocks over if he has two, all counted from 0, and ends in random letters so nobody could guess it from the seal.',
};
