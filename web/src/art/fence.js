import { BLANK, SOLID, tone } from './ink.js';
import { COLOURS as C } from './colours.js';
import { writeWord } from './letters.js';

// The street side of the game: a painted plywood fence, and the flyers stapled to it.

const EM = 100; // type is set at this size and then scaled, so one font fits all
const FONT = `800 ${EM}px "Libre Franklin", sans-serif`;

function setType({ key }, tight) {
  key.font = FONT;
  key.letterSpacing = `${tight * EM}px`;
}

/** How wide a printed line is for each pixel of its size. */
export function widthOf(ink, line, tight) {
  ink.key.save();
  setType(ink, tight);
  const { width } = ink.key.measureText(line);
  ink.key.restore();
  return width / EM;
}

/**
 * Type centred on (0, 0), `size` pixels tall, one entry of `lines` under the other. With `align` it
 * starts or ends there instead. It is solid ink, or with `clear` a gap in solid ink that shows the paper.
 */
export function print(ink, lines, size, { tight = -0.03, leading = 1.06, clear = false, align = 'center' } = {}) {
  const { key } = ink;
  key.save();
  key.scale(size / EM, size / EM);
  setType(ink, tight);
  key.textAlign = align;
  key.textBaseline = 'middle';
  key.fillStyle = clear ? BLANK : SOLID;
  lines.forEach((line, i) => key.fillText(line, 0, ((i - (lines.length - 1) / 2) * leading + 0.04) * EM));
  key.restore();
}

const NAILS = 190; // how far apart the nails along a joint are

/**
 * The bare fence inside a rectangle. Its boards are `board` wide, with one of them centred on `middle`.
 * Joints stop at the rectangle `clear`, if there is one, to leave a smooth place for words.
 */
export function drawFence(ink, { left, top, right, foot }, middle, board, clear) {
  ink.fill.fillStyle = C.fence;
  ink.key.fillStyle = BLANK;
  for (const ctx of [ink.fill, ink.key]) ctx.fillRect(left, top, right - left, foot - top);
  for (let x = middle + board * (Math.floor((left - middle) / board) + 0.5); x < right + 20; x += board) {
    const end = clear && x > clear.x && x < clear.x + clear.w && foot > clear.y ? clear.y : foot;
    ink.begin().to(x, top).to(x, end).end(24).line(5, { taper: 0 });
    ink.begin().corner(x + 3, top).corner(x + 9, top).corner(x + 9, end).corner(x + 3, end).close(1).shade(tone(0.34));
    for (let y = Math.floor(top / NAILS) * NAILS + 70; y < end + 4; y += NAILS) for (const side of [-1, 1]) ink.ellipse(x + side * 17, y + side * 4, 3.4, 3.4).shade(SOLID);
  }
}

/** POST NO BILLS, sprayed through a cut card: the bridges that hold the card together stay green. */
export function drawStencil(ink, { x, y, w }) {
  const { fill } = ink, h = w * 0.27, stem = h * 0.2, bar = h * 0.17, gap = h * 0.1, step = h * 1.24;
  for (const [row, word, wide] of [[0, 'POST', 1], [1, 'NO', 0.46], [2, 'BILLS', 1]]) {
    const width = w * wide, left = x + (w - width) / 2, top = y + row * step;
    writeWord(ink, word, left, top, width, h, { stem, bar, gap, ctx: fill, style: C.stencil });
    fill.fillStyle = C.fence;
    const letters = word.length, each = width / letters;
    for (let i = 0; i < letters; i++) if (!'IL'.includes(word[i])) fill.fillRect(left + each * (i + 0.5) - bar * 0.16, top - 2, bar * 0.34, h + 4);
  }
}

/** The sheet of paper: its shadow, the paper and the staples. The tabs hang below `cut`. `lift` from 0 to 1 blows it off the fence a little. */
export function drawSheet(ink, { x, y, w }, cut, paper, lift) {
  const sheet = (dx, dy) => ink.begin().corner(x + dx, y + dy).corner(x + w + dx, y + 2 + dy).corner(x + w - 1 + dx, cut + dy).corner(x + 1 + dx, cut + dy).close(1);
  sheet(9 + lift * 16, 11 + lift * 20).shade(tone(0.62));
  sheet(0, 0).flat(paper).line(4.2, { weight: 0.3 });
  for (const [sx, sy, a] of [[x + 26, y + 20, 0.2], [x + w - 28, y + 21, -0.12]]) {
    ink.begin().corner(sx - 11, sy - a * 11).corner(sx + 11, sy + a * 11).end(1).line(4.4, { taper: 0.1 });
  }
}

/** Lettering across the sheet, in solid ink. `letter` is passed on to writeWord. */
export function drawTitle(ink, word, x, y, w, h, stem, letter) {
  writeWord(ink, word, x, y, w, h, { stem, bar: stem * 0.84, gap: stem * 0.26, letter });
}

/** One tear-off tab, hanging from (0, 0) at its top left. The label runs up it, or `across` it. */
export function drawTab(ink, w, h, paper, label, size, across) {
  ink.begin().corner(6, 8).corner(w + 6, 8).corner(w + 6, h + 8).corner(6, h + 8).close(1).shade(tone(0.62));
  ink.begin().corner(0, -1).corner(w, -1).corner(w - 0.6, h).corner(0.8, h - 1).close(1).flat(paper);
  for (const x of [0, w]) ink.begin().corner(x, 0).corner(x, h).end(1).line(3, { taper: 0 });
  ink.begin().corner(0, 0).corner(w, 0).end(1).line(2.6, { taper: 0 });
  ink.begin().corner(0, h).corner(w, h).end(1).line(3.6, { taper: 0 });
  ink.save();
  ink.move(w / 2, h / 2);
  if (!across) ink.turn(-Math.PI / 2);
  print(ink, label, size);
  ink.restore();
}

/** What is left on the sheet after a tab has been torn off: a ragged lip of paper. */
export function drawStub(ink, w, paper, seed) {
  ink.begin().corner(0, -2);
  const teeth = 7;
  for (let i = 0; i <= teeth; i++) ink.corner((w * i) / teeth, 3 + ((i * 37 + seed * 53) % 11) * 0.8);
  ink.corner(w, -2).close(1).flat(paper);
  ink.begin();
  for (let i = 0; i <= teeth; i++) ink.corner((w * i) / teeth, 3 + ((i * 37 + seed * 53) % 11) * 0.8);
  ink.end(1).line(2.6, { taper: 0 });
}

/** A loose slip of the flyer's paper, centred on (0, 0). `lift` from 0 to 1 picks it up a little. */
export function drawSlip(ink, w, h, paper, lift, seed) {
  const x = -w / 2, y = -h / 2, teeth = 13;
  const slip = (dx, dy) => {
    ink.begin();
    for (let i = 0; i <= teeth; i++) ink.corner(x + (w * i) / teeth + dx, y + ((i * 37 + seed * 53) % 11) * 0.5 + dy);
    return ink.corner(x + w - 1 + dx, y + h + dy).corner(x + 1 + dx, y + h - 1 + dy).close(1);
  };
  slip(5 + lift * 5, 6 + lift * 6).shade(tone(0.62));
  slip(-lift * 2, -lift * 3).flat(paper).line(4.2, { weight: 0.3 });
}
