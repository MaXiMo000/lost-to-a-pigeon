import { clamp } from '../../motion.js';

/**
 * Every position at the pigeon's table, in CSS pixels from the top of its screen. The table is `drop`
 * pixels below the flyer, close enough that the flyer's tabs still hang into view.
 */
export function layOutTable({ w, h, wide, short, foot, board }) {
  const strip = Math.round(clamp(h * 0.076, 36, 68));
  const panel = Math.round(wide ? clamp(h * 0.31, 168, 284) : clamp(h * 0.36, 240, 296));
  const lip = h - panel, depth = Math.round(clamp(h * 0.105, 38, 96));
  const front = Math.min(w / 2 - (wide ? 36 : 8), 560);
  const gap = Math.min(front * 0.62, 240), cup = clamp(gap / 136, 0.5, 1.28) * clamp(h / 640, 0.62, 1);
  const stand = lip - depth + 10;
  const side = wide && !short && front > 420; // score beside the words instead of above them
  const sign = Math.min(board * 0.55, 290), slipTall = clamp(h * 0.068, 48, 60);
  return {
    w, h, drop: foot - strip, strip, panel, lip, depth, front, back: front * 0.9, gap, cup, stand, side,
    bird: Math.min((stand - 4) / 690, front / 285),
    signs: side ? [w / 2 - board, w / 2 + board].map((x) => ({ x: x - sign / 2, y: strip + (lip - depth - strip) * 0.16, w: sign })) : [],
    slip: { w: Math.min(front - 16, 218), h: slipTall, y: side ? lip + panel * 0.58 : h - slipTall - clamp(h * 0.03, 8, 24) },
    // Two scores in one line: a name `edge` from each side of the box, and its marks from there inwards.
    tally: side ? { y: lip + panel * 0.27, edge: front - 44, name: 25, marks: 60, size: 1 } : { y: lip + (wide ? 30 : 40), edge: front - 14, name: 20, marks: 44, size: 0.72 },
    // Where the box itself is printed on, if there is room next to the words.
    prints: side ? { x: front - 76, y: lip + panel * 0.74, size: clamp(panel / 330, 0.5, 0.86) } : null,
  };
}

/** Where slip `i` of one or two lies on the front of the box. */
export function slipAt({ w, slip }, i, count) {
  return { x: w / 2 - (count === 1 ? slip.w / 2 : i ? -5 : slip.w + 5), y: slip.y, w: slip.w, h: slip.h };
}

/** The place for words on the front of the box, between the scores and above the slips. */
export function wordsAt({ w, lip, front, side, slip, tally }) {
  const half = side ? front - 280 : front - 12, y = side ? lip + 18 : tally.y + 22;
  return { x: w / 2 - half, y, w: half * 2, h: slip.y - y - 8 };
}

/** Where cup `i` stands, with some room around it for a finger. */
export function cupAt({ w, lip, depth, gap, cup }, i) {
  const wide = Math.max(48, 118 * cup), tall = 150 * cup;
  return { x: w / 2 + (i - 1) * gap - wide / 2, y: lip - depth * 0.3 - tall * 0.93, w: wide, h: tall };
}
