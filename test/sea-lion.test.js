import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seaLion } from '../server/games/sea-lion.js';
import { createMatches } from '../server/matches.js';
import { BEATS, PRACTICE, ROUNDS, counted, gapOf, judge } from '../web/src/games/sea-lion/beat.js';

/** Taps on every beat that counts, each moved by `off(i)` ms. */
const tapsAt = ({ bpm }, off = () => 0) => Array.from({ length: BEATS - PRACTICE }, (_, i) => Math.round((PRACTICE + i) * gapOf(bpm) + off(i)));
const zigzag = (ms) => (i) => (i % 2 ? ms : -ms);

test('the spread is how much the gaps vary, whatever the sound is late by', () => {
  const [round] = ROUNDS;
  assert.deepEqual(judge(tapsAt(round), round), { spread: 0, won: true });
  // Gaps that go 20 ms over and 20 ms under by turns have a standard deviation of just over 20.
  for (const late of [-90, 0, 150]) assert.deepEqual(judge(tapsAt(round, (i) => late + zigzag(10)(i)), round), { spread: 21, won: false });
});

test('the steadier one wins, and a tie goes to the player', () => {
  const round = { bpm: 120, hers: 21 }, taps = tapsAt(round, zigzag(10));
  assert.equal(judge(taps, round).won, true);
  assert.equal(judge(taps, { ...round, hers: 20 }).won, false);
});

test('missed beats, taps too many and another speed lose the round', () => {
  const [round] = ROUNDS, taps = tapsAt(round), gap = gapOf(round.bpm);
  assert.deepEqual(judge([], round), { missed: 20, extra: 0, won: false });
  assert.deepEqual(judge(taps.toSpliced(7, 2), round), { missed: 2, extra: 0, won: false });
  assert.deepEqual(judge(taps.toSpliced(7, 0, taps[7] + 9), round), { missed: 0, extra: 1, won: false });
  assert.deepEqual(judge(tapsAt(round, (i) => (i - 10) * gap * 0.03), round), { offSpeed: true, won: false });
});

test('taps during the practice do not count', () => {
  const [round] = ROUNDS, gap = gapOf(round.bpm);
  assert.deepEqual(counted([0, gap, gap * 4.4, gap * 4.6, gap * 24.4, gap * 24.6], gap), [gap * 4.6, gap * 24.4]);
});

test('a match takes as long as its beats, and its score is the rounds won', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1e6 });
  const matches = createMatches({ games: [seaLion], onEnd: (game, score) => `card ${game.cardFor(score)}` }), { id, ...opening } = matches.start('sea-lion');
  assert.deepEqual(opening, {});
  const send = (turn, off) => matches.move(id, { turn, taps: tapsAt(ROUNDS[turn], off) });
  assert.throws(() => send(0), /cannot be over yet/);
  t.mock.timers.tick(13_000);
  assert.deepEqual(send(0), { spread: 0, won: true });
  assert.deepEqual(send(0), { spread: 0, won: true }, 'a lost answer can be asked for again');
  t.mock.timers.tick(5_000);
  assert.throws(() => send(1), /cannot be over yet/);
  t.mock.timers.tick(8_000);
  assert.equal(send(1, zigzag(30)).won, false);
  t.mock.timers.tick(13_000);
  assert.deepEqual(send(2), { spread: 0, won: true, score: [2], link: 'card 2' });
  t.mock.timers.tick(13_000);
  assert.throws(() => matches.move(id, { turn: 3, taps: [] }), /over/);
});

test('taps that cannot be are refused, and a round without any is lost', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1e6 });
  const matches = createMatches({ games: [seaLion], onEnd: () => '' }), { id } = matches.start('sea-lion');
  t.mock.timers.tick(20_000);
  for (const taps of [undefined, null, 'taps', {}, ['5'], [1.5], [-1], [9, 8], [1e9], [NaN], [[1]], Array(31).fill(5)]) {
    assert.throws(() => matches.move(id, { turn: 0, taps }), /make no sense/, JSON.stringify(taps));
  }
  assert.deepEqual(matches.move(id, { turn: 0, taps: [] }), { missed: 20, extra: 0, won: false });
});

test('there is a card for every score', () => {
  assert.equal(seaLion.cards.length, ROUNDS.length + 1);
  assert.deepEqual(seaLion.cards.map((card) => card.title.includes('lost')), [true, true, false, false]);
});
