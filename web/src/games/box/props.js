import { COLOURS as C } from '../../art/colours.js';
import { SOLID, tone } from '../../art/ink.js';

// The cardboard box and what more than one game draws on it.

/** The cardboard box, from the middle of its front edge: its top, seen from a little above, and its front. */
export function drawBox(ink, { back, front, depth, tall }) {
  const top = () => ink.begin().corner(-back, -depth).corner(back, -depth).corner(front, 0).corner(-front, 0).close(1);
  top().flat(C['card-top']).line(7);
  ink.begin().corner(-front, 0).corner(front, 0).corner(front, tall).corner(-front, tall).close(1).flat(C.card).line(8);
  // The folded lip under the front edge.
  ink.begin().corner(-front + 4, 5).corner(front - 4, 5).corner(front - 4, 13).corner(-front + 4, 13).close(1).shade(tone(0.4));
}

/** A mark printed on the box, 100 across: this way up. */
export function drawWayUp(ink) {
  for (const x of [-25, 25]) {
    ink.begin().corner(x, -44).corner(x + 21, -13).corner(x + 7, -13).corner(x + 7, 24).corner(x - 7, 24).corner(x - 7, -13).corner(x - 21, -13).close(1).shade(SOLID);
  }
  ink.begin().corner(-47, 41).corner(47, 41).end(1).line(10, { taper: 0 });
}

/** One mark of a tally, 88 long, as if made with a thick pen. */
export function drawMark(ink) {
  ink.begin().to(-44, 1).to(0, -2).to(44, 1).end(8).line(12, { taper: 0.08 });
}

// One letter of a snore, 40 across, as if cut out of paper.
function drawZ(ink) {
  ink.begin().corner(-19, -21).corner(20, -22).corner(19, -11).corner(-3, 10).corner(20, 9).corner(19, 21).corner(-20, 21).corner(-19, 11).corner(3, -10).corner(-19, -9).close(1).flat(C.white).line(5);
}

/** Three letters that float up from (0, 0) one after the other, to `side`. `time` keeps them going. */
export function drawSnore(ink, side, time) {
  for (let i = 0; i < 3; i++) {
    const t = (time + i / 3) % 1;
    ink.save();
    ink.move(side * 96 * t, -146 * t);
    ink.turn(Math.sin(t * 7) * 0.22);
    ink.scale(Math.min(1, t * 6, (1 - t) * 6) * (0.75 + 0.7 * t));
    drawZ(ink);
    ink.restore();
  }
}
