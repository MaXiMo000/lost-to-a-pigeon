import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createResults } from '../server/results.js';

const games = [{ id: 'one', code: 1 }, { id: 'two', code: 2 }];
const results = createResults({ secret: 'a secret for these tests', games }), ticket = results.write(games[1], [6, 9]);

test('a ticket gives back its game and score', () => {
  assert.deepEqual(results.read(ticket), { game: games[1], score: [6, 9] });
});

test('no character of a ticket can be changed', () => {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  for (let i = 0; i < ticket.length; i++) {
    for (const letter of letters) {
      if (letter !== ticket[i]) assert.equal(results.read(ticket.slice(0, i) + letter + ticket.slice(i + 1)), null, `${letter} at ${i}`);
    }
  }
});

test('nothing else is a ticket', () => {
  for (const text of ['', 'A', ticket.slice(1), ticket.slice(0, -1), `${ticket}A`, `${ticket}=`, `${ticket}%00`, 'A'.repeat(27), 'é'.repeat(27), 'A'.repeat(5000)]) assert.equal(results.read(text), null);
  assert.equal(createResults({ secret: 'another secret', games }).read(ticket), null);
  assert.equal(createResults({ secret: 'a secret for these tests', games: [games[0]] }).read(ticket), null, 'a game that is gone');
});
