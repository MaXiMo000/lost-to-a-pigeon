import { drawTitle, print, widthOf } from './art/fence.js';

const TIGHT = -0.045; // between the letters of the line on the chest, in letter heights

/**
 * The front of a flyer: a big word, an animal standing in it, and a line printed on the animal's chest.
 *
 * An animal has `update(seconds, eye, time)`, `moving`, and `draw(paper)`, which paints it standing on
 * (0, 0). Its `bust` says how high it reaches (`top`), from where down (`chest`) and how `wide` its chest
 * is clear for words, and where the clear part ends (`foot`).
 * It may also have `letter(ink, i, h)`, called before letter `i` of the word is drawn, which can move
 * it, or return true to have it blocked out.
 */
export class Face {
  /**
   * `dark` animals are solid ink, so their line is left out of the ink instead of printed on it. `alone` is for
   * a flyer without words under that line, which is then larger and in the middle.
   */
  constructor(ink, { word, title, animal, dark = false, alone = false }) {
    Object.assign(this, { word, title, animal, dark, alone });
    this.titleWide = widthOf(ink, title, TIGHT);
  }

  get moving() { return this.animal.moving; }

  update(seconds, eye, time) { this.animal.update(seconds, eye, time); }

  // How the animal stands between the word and the tabs: its `scale`, and how much of its chest is `shown`
  // above the tabs. That is less for a short one, which would end above them otherwise.
  #stand({ sheet, face, wide, row, words }) {
    const { top, chest, foot } = this.animal.bust, tall = face - (wide ? face * 0.055 : row.top - sheet.y + row.tall * 0.86);
    const shown = Math.min(words, (tall * (foot - chest)) / (foot - top));
    return { shown, scale: (tall - shown) / (chest - top) };
  }

  /** The clear part of the animal's chest: where it starts, how wide it is, and how big the title on it is printed. */
  chestOn(L) {
    const { shown, scale } = this.#stand(L), wide = this.animal.bust.wide * scale, size = L.heading * (this.alone ? 1.42 : 1);
    return { top: L.cut - shown, wide, title: Math.min(size, (wide * 0.94) / this.titleWide) };
  }

  draw(ink, L, paper) {
    const { sheet, cut, face, pad, wide, row } = L, { word, animal, title, dark, alone } = this, { shown, scale } = this.#stand(L);
    const letter = animal.letter && ((c, h) => animal.letter(ink, word.indexOf(c), h));

    if (wide) {
      // The word splits around the animal: LO and ST, or FO and ND with its head in the U.
      const tall = face - pad * 2 - 6, y = sheet.y + pad + 4, five = word.length === 5;
      const middle = five ? 325 * scale : sheet.w * 0.115, half = (sheet.w - pad * 2 - middle) / 2;
      const stem = Math.min(half * (five ? 0.165 : 0.19), tall * 0.2), x = sheet.x + pad, inner = five ? stem * 0.3 : 0;
      drawTitle(ink, word.slice(0, 2), x, y, half - inner, tall, stem, letter);
      drawTitle(ink, word.slice(-2), x + half + middle + inner, y, half - inner, tall, stem, letter);
      if (five) drawTitle(ink, word[2], x + half, y, middle, tall, stem, letter);
    } else drawTitle(ink, word, sheet.x + pad, row.top, sheet.w - pad * 2, row.tall, (sheet.w - pad * 2) / (word.length * 3.5), letter);

    ink.save();
    ink.move(L.w / 2, cut - shown - animal.bust.chest * scale);
    ink.scale(scale);
    animal.draw(paper);
    ink.restore();

    const size = this.chestOn(L).title;
    ink.save();
    ink.move(L.w / 2, cut - shown + (alone ? shown * 0.5 : size * 0.62));
    print(ink, [title], size, { tight: TIGHT, clear: dark });
    ink.restore();
  }

  /** Where the animal's eyes are, for things they look at. */
  eyeAt(L) { return { x: L.w / 2, y: L.sheet.y + L.face * (L.wide ? 0.2 : 0.42) }; }
}
