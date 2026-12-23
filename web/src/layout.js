import { clamp } from './motion.js';

const isWide = (w, h) => w > h * 1.05;

// How wide a board of the fence is. It grows with a wide window, so the stencil always has one to itself.
const boardOf = (w, wide) => (wide ? w * 0.29 : Math.max(230, w * 0.29));

/** Every position on a flyer that fills a window w by h, in CSS pixels. */
export function layOutFlyer(w, h) {
  const wide = isWide(w, h), short = h < 480 && w > h * 1.5;
  const edge = Math.round(clamp(w * 0.017, 8, 24)), tabTall = Math.round(clamp(h * 0.145, 74, 130));
  const sheet = { x: edge, y: edge, w: w - edge * 2, h: h - Math.round(edge * 1.9) };
  const cut = sheet.y + sheet.h - tabTall, face = cut - sheet.y;
  return {
    w, h, wide, tabTall, sheet, cut, face,
    short, // a phone on its side, where the text lies on a label across the flyer
    foot: cut + tabTall,
    board: boardOf(w, wide),
    pad: clamp(w * 0.024, 13, 34),
    words: short ? Math.min(88, face * 0.31) : clamp(face * 0.262, 120, 240), // room for the text on the animal's chest
    heading: clamp(Math.min(w * 0.118, face * 0.088), 34, 84),
    row: { top: sheet.y + clamp(face * 0.05, 14, 36), tall: face * 0.27 },
  };
}

/**
 * Where `count` flyers hang so that the whole wall fits a window: the first one large and the others
 * along its side, three to a line up to four flyers and four to a line after that. `sign` and `words`
 * are the bare fence next to the large one, `type` is the size for those words, and `clear` is their
 * place in fence units.
 */
export function layOutWall(w, h, count) {
  const wide = isWide(w, h), row = count > 4 ? 4 : 3, small = 1 / row, lines = Math.ceil((count - 1) / row);
  const large = 1 - lines * small - 0.012, spots = [{ x: 0, y: 0, scale: large }];
  for (let i = 0; i < count - 1; i++) {
    const along = (i % row) * small, across = large + 0.006 + Math.floor(i / row) * small;
    spots.push({ x: (wide ? across : along) * w, y: (wide ? along : across) * h, scale: small });
  }
  const inset = clamp(w * 0.03, 12, 44);
  let sign, words, type;
  if (wide) {
    // Under the large flyer: the stencil on the first whole board, the words next to it.
    const top = large * h, tall = h - top, board = boardOf(w, wide) * large, middle = (large * w) / 2;
    const centre = middle - board * Math.floor(middle / board - 0.5), size = Math.min(board * 0.76, (tall - inset * 0.6) / 0.94), x = centre + board / 2;
    sign = { x: centre - size / 2, y: top + (tall - size * 0.94) / 2, w: size };
    words = { x, y: top, w: large * w - x, h: tall };
    type = Math.sqrt((words.w * tall) / 140);
  } else {
    // Beside the large flyer: the stencil on top, the words under it.
    const x = large * w + inset * 0.6, size = w - x - inset * 0.8, top = inset * 1.6;
    sign = { x, y: top, w: size };
    words = { x, y: top + size * 0.94 + inset, w: size, h: large * h - top - size * 0.94 - inset * 2 };
    type = Math.min(size / 6.1, Math.sqrt((size * words.h) / 92)); // never wider than its longest word
  }
  return { spots, sign, words, type, clear: { x: words.x / large, y: wide ? words.y / large : 0, w: words.w / large } };
}
