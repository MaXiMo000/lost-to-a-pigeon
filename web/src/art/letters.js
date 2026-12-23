import { SOLID } from './ink.js';

// The letters of LOST, FOUND and the fence stencil. Each one is a few brush bands in a box of any
// size, so a word can be stretched to a wide desk or a narrow phone and keep the same stroke weight.

// Width of each letter next to the others.
const WIDTH = { B: 1, D: 1.04, F: 0.86, I: 0.4, L: 0.84, N: 1.08, O: 1.08, P: 0.96, S: 1.02, T: 0.96, U: 1.04 };

const SQUARE = 0.72; // how boxy the round letters are

// Each function draws one letter into a box w wide and h high from the origin. `s` is the thickness
// of strokes that run down, `b` of strokes that run across.
const SHAPES = {
  L(pen, w, h, s, b) {
    pen(s / 2, 0, s / 2, h);
    pen(0, h - b / 2, w, h - b / 2);
  },
  T(pen, w, h, s, b) {
    pen(0, b / 2, w, b / 2);
    pen(w / 2, 0, w / 2, h);
  },
  I(pen, w, h, s) {
    pen(w / 2, 0, w / 2, h);
  },
  F(pen, w, h, s, b) {
    pen(s / 2, 0, s / 2, h);
    pen(0, b / 2, w, b / 2);
    pen(0, h * 0.5, w * 0.88, h * 0.5);
  },
  N(pen, w, h, s, b, ink) {
    pen(s / 2, 0, s / 2, h);
    pen(w - s / 2, 0, w - s / 2, h);
    ink.begin().corner(0, 0).corner(s * 1.16, 0).corner(w, h).corner(w - s * 1.16, h).close();
    pen.fill();
  },
  O(pen, w, h, s, b, ink) {
    ink.ellipse(w / 2, h / 2, (w - s) / 2, (h - b) / 2, 0, SQUARE);
    pen.band();
  },
  U(pen, w, h, s, b, ink) {
    const l = s / 2, r = w - s / 2, bottom = h - b / 2, deep = Math.min(h * 0.4, (w - s) * 0.62), k = (r - l) * 0.13;
    ink.begin().to(l, 0).to(l, h * 0.3).to(l, bottom - deep).to(l + k, bottom - deep * 0.26).to(w / 2, bottom)
      .to(r - k, bottom - deep * 0.26).to(r, bottom - deep).to(r, h * 0.3).to(r, 0).end();
    pen.band();
  },
  D(pen, w, h, s, b, ink) {
    pen(s / 2, 0, s / 2, h);
    bowl(ink, w, b / 2, h - b / 2, s);
    pen.band();
  },
  P(pen, w, h, s, b, ink) {
    pen(s / 2, 0, s / 2, h);
    bowl(ink, w, b / 2, h * 0.58, s);
    pen.band();
  },
  B(pen, w, h, s, b, ink) {
    pen(s / 2, 0, s / 2, h);
    bowl(ink, w * 0.95, b / 2, h * 0.48, s);
    pen.band();
    bowl(ink, w, h * 0.48, h - b / 2, s);
    pen.band();
  },
  S(pen, w, h, s, b, ink) {
    const l = s / 2, r = w - s / 2, mid = w / 2, half = (r - l) / 2, top = b / 2, foot = h - b / 2;
    const up = top + (foot - top) * 0.25, down = top + (foot - top) * 0.75, centre = h / 2, tail = h * 0.09;
    ink.begin().to(r, up + tail).to(r - half * 0.02, up - tail * 0.4).to(r - half * 0.26, top + (up - top) * 0.2).to(mid, top)
      .to(l + half * 0.24, top + (up - top) * 0.22).to(l, up).to(l + half * 0.32, centre - (centre - up) * 0.3)
      .to(mid, centre)
      .to(r - half * 0.32, centre + (down - centre) * 0.3).to(r, down).to(r - half * 0.24, foot - (foot - down) * 0.22)
      .to(mid, foot).to(l + half * 0.26, foot - (foot - down) * 0.2).to(l + half * 0.02, down + tail * 0.4).to(l, down - tail).end(12);
    pen.band();
  },
};

// The round side of D, P and B.
function bowl(ink, w, top, foot, s) {
  const r = w - s / 2, middle = (top + foot) / 2, deep = Math.min((foot - top) / 2, (w - s) * 0.75);
  ink.begin().to(0, top).to(w * 0.45, top).to(r - (r - w * 0.45) * 0.2, top + deep * 0.27).to(r, top + deep);
  if (deep < (foot - top) / 2) ink.to(r, middle).to(r, foot - deep);
  ink.to(r - (r - w * 0.45) * 0.2, foot - deep * 0.27).to(w * 0.45, foot).to(0, foot).end();
}

/**
 * Writes `word` into the box, one brush band at a time. `stem` and `bar` are stroke thicknesses and
 * `gap` the space between letters. It is solid ink unless `ctx` and `style` say where to paint it.
 * `letter(c, height)` runs before each letter and can move it, or return true for a solid block instead.
 */
export function writeWord(ink, word, x, y, width, height, { stem, bar, gap, ctx = ink.key, style = SOLID, letter }) {
  const pen = (x0, y0, x1, y1) => {
    ink.begin().corner(x0, y0).corner(x1, y1).end();
    pen.band();
  };
  pen.band = () => ink.band(stem, bar, ctx, style);
  pen.fill = () => {
    ink.trace(ctx);
    ctx.fillStyle = style;
    ctx.fill();
  };
  let shares = 0;
  for (const c of word) shares += WIDTH[c];
  const unit = (width - gap * (word.length - 1)) / shares;
  for (const c of word) {
    ink.save();
    ink.move(x, y);
    if (letter?.(c, height)) {
      ink.begin().corner(0, 0).corner(WIDTH[c] * unit, 0).corner(WIDTH[c] * unit, height).corner(0, height).close(1);
      pen.fill();
    } else SHAPES[c](pen, WIDTH[c] * unit, height, stem, bar, ink);
    ink.restore();
    x += WIDTH[c] * unit + gap;
  }
}
