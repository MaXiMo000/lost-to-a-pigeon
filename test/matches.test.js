import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Refusal, createMatches } from '../server/matches.js';

// A game of three moves, each of them a number.
const counting = {
  id: 'counting',
  begin: () => ({ state: { sum: 0, moves: 0 }, opening: { hello: true } }),
  read: ({ add }) => add,
  play(state, add) {
    state.sum += add;
    return { sum: state.sum, ...(++state.moves === 3 && { score: [state.sum] }) };
  },
};
const setUp = (options) => createMatches({ games: [counting], onEnd: (game, score) => `${game.id} ${score}`, ...options });
const refused = (kind) => (err) => err instanceof Refusal && err.kind === kind;

test('the same move sent again gets the same answer and counts once', () => {
  const matches = setUp(), { id } = matches.start('counting');
  assert.deepEqual(matches.move(id, { turn: 0, add: 5 }), { sum: 5 });
  assert.deepEqual(matches.move(id, { turn: 0, add: 5 }), { sum: 5 });
  assert.deepEqual(matches.move(id, { turn: 1, add: 1 }), { sum: 6 });
  const last = { sum: 8, score: [8], ticket: 'counting 8' };
  assert.deepEqual(matches.move(id, { turn: 2, add: 2 }), last);
  assert.deepEqual(matches.move(id, { turn: 2, add: 2 }), last);
});

test('a move cannot be changed, skipped or made up', () => {
  const matches = setUp(), { id } = matches.start('counting');
  matches.move(id, { turn: 0, add: 5 });
  assert.throws(() => matches.move(id, { turn: 0, add: 6 }), refused('rules'));
  for (const turn of [2, -1, 0.5, '1', null, undefined]) assert.throws(() => matches.move(id, { turn, add: 1 }), refused('rules'), `turn ${turn}`);
  assert.deepEqual(matches.move(id, { turn: 1, add: 1 }), { sum: 6 });
});

test('there is no such game or match', () => {
  const matches = setUp();
  for (const name of ['chess', '__proto__', undefined, {}]) assert.throws(() => matches.start(name), refused('missing'));
  assert.throws(() => matches.move('nobody', { turn: 0, add: 1 }), refused('missing'));
});

test('a match that nobody plays is forgotten', () => {
  let time = 0;
  const matches = setUp({ now: () => time, idleFor: 1000 }), { id } = matches.start('counting');
  time = 999;
  matches.move(id, { turn: 0, add: 1 });
  time = 1998;
  matches.move(id, { turn: 1, add: 1 });
  time = 2998;
  assert.throws(() => matches.move(id, { turn: 2, add: 1 }), refused('missing'));
});

test('when there are too many, the one played longest ago goes', () => {
  const matches = setUp({ most: 2 }), a = matches.start('counting').id, b = matches.start('counting').id;
  matches.move(a, { turn: 0, add: 1 });
  matches.start('counting');
  assert.throws(() => matches.move(b, { turn: 0, add: 1 }), refused('missing'));
  assert.deepEqual(matches.move(a, { turn: 1, add: 1 }), { sum: 2 });
});
