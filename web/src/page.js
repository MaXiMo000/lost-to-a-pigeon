// Small helpers for the page that lies over the picture.

export const find = (id) => document.getElementById(id);

/** Makes an element. Text goes in as text, never as markup. */
export function make(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

/** Lays an element over a rectangle of the picture. Without `w` or `h` it is as large as what is in it. */
export function place(node, rect) {
  for (const [side, at] of [['left', 'x'], ['top', 'y'], ['width', 'w'], ['height', 'h']]) node.style[side] = at in rect ? `${rect[at]}px` : '';
}

/** Calls `held(true)` while a mouse or the keyboard focus is on an element. */
export function whileHeld(node, held) {
  node.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') held(true, event); });
  node.addEventListener('pointerleave', () => held(false));
  node.addEventListener('focus', () => { if (node.matches(':focus-visible')) held(true); });
  node.addEventListener('blur', () => held(false));
}
