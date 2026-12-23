import { find, make } from '../../page.js';
import { ROUNDS } from './flyer.js';
import { WHY } from './lines.js';
import { canCheck, isSealed } from './seals.js';

const SVG = 'http://www.w3.org/2000/svg';

function drawing(id) {
  const svg = document.createElementNS(SVG, 'svg'), use = document.createElementNS(SVG, 'use');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('viewBox', '0 0 24 48');
  use.setAttribute('href', `#${id}`);
  svg.append(use);
  return svg;
}

const cell = (hasFry, taken) => {
  const td = make('td', { className: taken ? 'taken' : '' }, make('span', { className: 'unseen', textContent: `${hasFry ? 'fry' : 'nothing'}${taken ? ', you took this' : ''}` }));
  if (hasFry) td.append(drawing('fry'));
  return td;
};

// The player's own match, as two rows of cups: the first ones they picked and the ones they could swap for.
function replay(rounds) {
  const row = (label, fryIsHere, tookThis) => make('tr', {}, make('th', { scope: 'row', textContent: label }), ...rounds.map((r) => cell(fryIsHere(r), tookThis(r))));
  return make('table', { className: 'replay' },
    make('caption', { textContent: WHY.replay }),
    make('tbody', {},
      row(WHY.first, (r) => r.fry === r.first, (r) => r.cup === r.first),
      row(WHY.other, (r) => r.fry !== r.first, (r) => r.cup !== r.first)));
}

function bars(swaps) {
  const you = Math.round((swaps / ROUNDS) * 100);
  return make('ul', { className: 'bars' }, ...WHY.swapped(you).map(({ who, share, isYou }) => {
    const bar = make('span', { className: 'bar' });
    bar.style.setProperty('--share', share / 100);
    return make('li', { className: isYou ? 'you' : '' }, make('span', { className: 'who', textContent: who }), bar, make('b', { textContent: `${share}%` }));
  }));
}

async function checkSeals(node, rounds, seals) {
  if (!canCheck()) return;
  const sound = await Promise.all(rounds.map((r) => isSealed(seals[r.round], r)));
  node.textContent = sound.every(Boolean) ? WHY.sealed : WHY.broken(sound.indexOf(false) + 1);
}

/** Opens the sheet that explains the match the player just had. */
export function showWhy({ rounds, seals, score: [, swaps] }) {
  const sheet = find('sheet'), kept = rounds.filter((r) => r.fry === r.first).length, verdict = make('p', { textContent: WHY.unchecked });
  const link = make('a', { href: WHY.paper, target: '_blank', rel: 'noreferrer', textContent: WHY.source });
  find('sheet-title').textContent = WHY.title;
  sheet.replaceChildren(
    make('p', { className: 'lead', textContent: WHY.reason }),
    replay(rounds),
    make('p', { textContent: WHY.sums(kept, ROUNDS - kept) }),
    make('h3', { textContent: WHY.often }),
    bars(swaps),
    make('p', { className: 'small' }, WHY.study, link, '.'),
    make('h3', { textContent: WHY.fair }),
    verdict,
    make('details', {},
      make('summary', { textContent: WHY.show }),
      make('p', { className: 'small', textContent: WHY.how }),
      make('ol', { className: 'seals' }, ...rounds.map((r) => make('li', {}, make('code', { textContent: r.note }), make('code', { textContent: seals[r.round] }))))),
  );
  checkSeals(verdict, rounds, seals);
  const dialog = find('why');
  dialog.showModal();
  dialog.scrollTop = 0;
}
