import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ROUNDS, pigeon } from '../server/games/pigeon.js';
import { createMatches } from '../server/matches.js';
import { isSealed } from '../web/src/games/pigeon/seals.js';

const matches = createMatches({ games: [pigeon], onEnd: () => 'link' });

/** Plays a whole match. `swaps(round)` says whether to swap. Returns what the player saw. */
function play(swaps) {
  const { id, ...opening } = matches.start('pigeon'), rounds = [];
  for (let round = 0; round < ROUNDS; round++) {
    const first = round % 3, picked = matches.move(id, { turn: round * 2, cup: first });
    const cup = swaps(round) ? 3 - first - picked.lifted : first;
    rounds.push({ round, first, cup, picked, ended: matches.move(id, { turn: round * 2 + 1, cup }) });
  }
  return { opening, rounds };
}

test('nothing about the fry is sent before the last choice of a round', () => {
  const { opening, rounds } = play(() => true);
  assert.deepEqual(Object.keys(opening), ['seals']);
  assert.equal(new Set(opening.seals).size, ROUNDS);
  for (const seal of opening.seals) assert.match(seal, /^[0-9a-f]{64}$/);
  for (const { round, picked, ended } of rounds) {
    assert.deepEqual(Object.keys(picked), ['lifted']);
    assert.deepEqual(Object.keys(ended), round === ROUNDS - 1 ? ['fry', 'note', 'score', 'link'] : ['fry', 'note']);
  }
});

test('he never knocks over the cup you picked or the one with the fry', () => {
  for (let i = 0; i < 300; i++) {
    for (const { first, picked, ended } of play(() => false).rounds) {
      assert.notEqual(picked.lifted, first);
      assert.notEqual(picked.lifted, ended.fry);
    }
  }
});

test('the cup he knocked over cannot be chosen', () => {
  const { id } = matches.start('pigeon'), { lifted } = matches.move(id, { turn: 0, cup: 0 });
  assert.throws(() => matches.move(id, { turn: 1, cup: lifted }), /already empty/);
});

test('the score is what was played', () => {
  const { rounds } = play((round) => round < 4);
  assert.deepEqual(rounds.at(-1).ended.score, [rounds.filter((r) => r.cup === r.ended.fry).length, 4]);
});

test('swapping finds the fry two times in three, keeping one time in three, and nothing else helps', () => {
  const about = (rounds, expected, is) => {
    const share = rounds.filter(is).length / rounds.length;
    assert.ok(Math.abs(share - expected) < 0.03, `${share} is not about ${expected}`);
  };
  for (const [swaps, expected] of [[true, 2 / 3], [false, 1 / 3]]) {
    const rounds = Array.from({ length: 2000 }, () => play(() => swaps).rounds).flat();
    about(rounds, expected, (r) => r.cup === r.ended.fry);
    for (const cup of [0, 1, 2]) about(rounds, 1 / 3, (r) => r.ended.fry === cup);
    // When both other cups are empty, the one he knocks over says nothing.
    about(rounds.filter((r) => r.first === r.ended.fry), 1 / 2, (r) => r.picked.lifted === (r.first ? 0 : 1));
  }
});

test('every round matches the seal sent before it, and a changed one does not', async () => {
  const { opening, rounds } = play(() => true);
  for (const { round, first, picked: { lifted }, ended: { fry, note } } of rounds) {
    const seal = opening.seals[round], played = { round, first, lifted, fry, note };
    assert.ok(await isSealed(seal, played));
    for (const change of [{ round: round + 1 }, { fry: (fry + 1) % 3 }, { lifted: 3 - first - lifted }, { note: note.replace(/.$/, 'x') }]) {
      assert.ok(!(await isSealed(seal, { ...played, ...change })), JSON.stringify(change));
    }
  }
});
