import { find, make } from '../../page.js';

// The sheet that explains a game, and the parts such sheets are made of.

export const words = (textContent, className = '') => make('p', { textContent, className });
export const heading = (textContent) => make('h3', { textContent });
export const from = (sources) => make('p', { className: 'small sources' }, ...sources.map(({ label, href }) => make('a', { href, target: '_blank', rel: 'noreferrer', textContent: label })));

/** Bars under each other: `who` it is, the `share` of the whole width from 0 to 1, and what it `says`. */
export const bars = (rows) => make('ul', { className: 'bars' }, ...rows.map(({ who, share, says, isYou }) => {
  const bar = make('span', { className: 'bar' });
  bar.style.setProperty('--share', share);
  return make('li', { className: isYou ? 'you' : '' }, make('span', { className: 'who', textContent: who }), bar, make('b', { textContent: says }));
}));

/** A button that closes the sheet, so the flyer under it can be played. */
export function wayToPlay(label) {
  const play = make('button', { type: 'button', className: 'paper', textContent: label });
  play.addEventListener('click', () => find('why').close());
  return play;
}

/** Opens the sheet with these parts on it. */
export function openSheet(title, ...parts) {
  const dialog = find('why'), top = find('sheet-title');
  top.textContent = title;
  find('sheet').replaceChildren(...parts);
  dialog.showModal();
  top.focus();
  dialog.scrollTop = 0;
}
