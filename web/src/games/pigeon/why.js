import { make } from '../../page.js';
import { bars, from, heading, openSheet, wayToPlay, words } from '../box/sheet.js';
import { KNOWS, PUZZLE, REASON, STORY, STUDY } from './explained.js';
import { ROUNDS } from './flyer.js';
import { WHY } from './lines.js';
import { canCheck, isSealed } from './seals.js';

const SVG = 'http://www.w3.org/2000/svg';
const HUNDRED = 100;

// The fry starts under each cup equally often. Here the player picks the first cup and then swaps.
const CASES = [{ first: 0, fry: 0, cup: 1 }, { first: 0, fry: 1, cup: 1 }, { first: 0, fry: 2, cup: 2 }];

function drawFry() {
  const svg = document.createElementNS(SVG, 'svg'), use = document.createElementNS(SVG, 'use');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('viewBox', '0 0 24 48');
  use.setAttribute('href', '#fry');
  svg.append(use);
  return svg;
}

const cell = (hasFry, taken) => {
  const td = make('td', { className: taken ? 'taken' : '' }, make('span', { className: 'unseen', textContent: `${hasFry ? 'fry' : 'nothing'}${taken ? ', pink' : ''}` }));
  if (hasFry) td.append(drawFry());
  return td;
};

// Rounds as two rows of cups: the ones that were picked first and the ones left at the end.
function replay(rounds, caption) {
  const row = (label, fryIsHere, tookThis) => make('tr', {}, make('th', { scope: 'row', textContent: label }), ...rounds.map((r) => cell(fryIsHere(r), tookThis(r))));
  return make('table', { className: 'replay' },
    make('caption', { textContent: caption }),
    make('tbody', {},
      row(WHY.first, (r) => r.fry === r.first, (r) => r.cup === r.first),
      row(WHY.last, (r) => r.fry !== r.first, (r) => r.cup !== r.first)));
}

// A hundred rounds dealt by chance, as the pile of fries that keeping would win and the one for swapping.
function hundredRounds() {
  const piles = [WHY.keep, WHY.swap].map((who) => ({ who, pile: make('span', { className: 'pile' }), count: make('b') }));
  const anyCup = () => Math.floor(Math.random() * 3);
  function deal() {
    let kept = 0;
    for (let round = 0; round < HUNDRED; round++) if (anyCup() === anyCup()) kept++;
    piles.forEach(({ pile, count }, i) => {
      const won = i ? HUNDRED - kept : kept;
      count.textContent = WHY.fries(won);
      pile.replaceChildren(...Array.from({ length: won }, (_, n) => {
        const fry = drawFry();
        fry.style.setProperty('--n', n);
        return fry;
      }));
    });
  }
  deal();
  const again = make('button', { type: 'button', className: 'paper', textContent: WHY.deal });
  again.addEventListener('click', deal);
  const list = make('ul', { className: 'piles' }, ...piles.map(({ who, pile, count }) => make('li', {}, make('span', { className: 'who', textContent: who }), count, pile)));
  list.setAttribute('aria-live', 'polite');
  return [heading(WHY.hundred), words(WHY.dealt), list, again];
}

function seals({ rounds, seals: given }) {
  const verdict = words(WHY.unchecked);
  if (canCheck()) {
    Promise.all(rounds.map((r) => isSealed(given[r.round], r))).then((sound) => {
      verdict.textContent = sound.every(Boolean) ? WHY.sealed : WHY.broken(sound.indexOf(false) + 1);
    });
  }
  return [
    heading(WHY.fair),
    verdict,
    make('details', {},
      make('summary', { textContent: WHY.show }),
      words(WHY.how, 'small'),
      make('ol', { className: 'seals' }, ...rounds.map((r) => make('li', {}, make('code', { textContent: r.note }), make('code', { textContent: given[r.round] }))))),
  ];
}

/** Opens the sheet that explains the game, with the `match` the player just had if there was one. */
export function showWhy(match) {
  const kept = match?.rounds.filter((r) => r.fry === r.first).length;
  openSheet(
    match ? WHY.title : WHY.puzzle,
    ...(match ? [] : [words(PUZZLE)]),
    words(REASON, 'lead'),
    match ? replay(match.rounds, WHY.replay) : replay(CASES, WHY.cases),
    ...(match ? [words(WHY.sums(kept, ROUNDS - kept))] : []),
    words(KNOWS),
    ...hundredRounds(),
    heading(STUDY.title),
    bars(WHY.swapped(match && match.score[1] / ROUNDS)),
    words(STUDY.text, 'small'),
    from(STUDY.sources),
    heading(STORY.title),
    words(STORY.text),
    from(STORY.sources),
    ...(match ? seals(match) : [wayToPlay(WHY.play)]),
  );
}
