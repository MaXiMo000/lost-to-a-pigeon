// The stylesheet owns the palette. It is read once, so the canvas and the page never disagree.
const page = getComputedStyle(document.documentElement);

export const COLOURS = Object.fromEntries([
  'fence', 'stencil', 'flyer', 'found', 'sky', 'orange', 'lime', 'ink', 'dove', 'slate', 'wing', 'lid', 'white', 'fry', 'iris', 'feet', 'card', 'card-top', 'green', 'violet', 'magenta',
].map((name) => [name, page.getPropertyValue(`--${name}`).trim()]));
