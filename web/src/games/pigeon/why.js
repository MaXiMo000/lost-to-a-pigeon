import { find, make } from '../../page.js';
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

const words = (textContent, className = '') => make('p', { textContent, className });
const heading = (textContent) => make('h3', { textContent });
const from = (sources) => make('p', { className: 'small sources' }, ...sources.map(({ label, href }) => make('a', { href, target: '_blank', rel: 'noreferrer', textContent: label })));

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

function bars(you) {
  return make('ul', { className: 'bars' }, ...WHY.swapped(you).map(({ who, share, isYou }) => {
    const bar = make('span', { className: 'bar' });
    bar.style.setProperty('--share', share / 100);
    return make('li', { className: isYou ? 'you' : '' }, make('span', { className: 'who', textContent: who }), bar, make('b', { textContent: `${share}%` }));
  }));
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

function wayToPlay(dialog) {
  const play = make('button', { type: 'button', className: 'paper', textContent: WHY.play });
  play.addEventListener('click', () => dialog.close());
  return [play];
}

/** Opens the sheet that explains the game, with the `match` the player just had if there was one. */
export function showWhy(match) {
  const dialog = find('why'), title = find('sheet-title'), kept = match?.rounds.filter((r) => r.fry === r.first).length;
  title.textContent = match ? WHY.title : WHY.puzzle;
  find('sheet').replaceChildren(
    ...(match ? [] : [words(PUZZLE)]),
    words(REASON, 'lead'),
    match ? replay(match.rounds, WHY.replay) : replay(CASES, WHY.cases),
    ...(match ? [words(WHY.sums(kept, ROUNDS - kept))] : []),
    words(KNOWS),
    ...hundredRounds(),
    heading(STUDY.title),
    bars(match && Math.round((match.score[1] / ROUNDS) * 100)),
    words(STUDY.text, 'small'),
    from(STUDY.sources),
    heading(STORY.title),
    words(STORY.text),
    from(STORY.sources),
    ...(match ? seals(match) : wayToPlay(dialog)),
  );
  dialog.showModal();
  title.focus();
  dialog.scrollTop = 0;
}
