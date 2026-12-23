import { BLANK, SOLID, tone } from '../../art/ink.js';
import { COLOURS as C } from '../../art/colours.js';
import { print } from '../../art/fence.js';

// What is on the table. Each prop is drawn around (0, 0), the middle of where it stands.

export const CUP = { width: 104, height: 122 };

/** A paper cup standing on its rim. The higher `peek` goes above 0, the more of its inside shows. */
export function drawCup(ink, peek) {
  const { width: w, height: h } = CUP, foot = w / 2, head = w * 0.355;
  const dip = 13 * (1 - 2.1 * peek), crown = 9 * (1 - peek * 0.6);

  const side = () => ink.begin()
    .corner(-head, -h + crown * 0.4).to(-head * 0.6, -h - crown * 0.7).to(0, -h - crown).to(head * 0.6, -h - crown * 0.7).corner(head, -h + crown * 0.4)
    .corner(foot, -5).to(foot * 0.55, dip * 0.8).to(0, dip).to(-foot * 0.55, dip * 0.8).corner(-foot, -5).close(8);
  side().flat(C.white);
  ink.save();
  ink.clip();
  ink.begin().corner(head * 0.36, -h - 20).corner(w, -h - 20).corner(w, 30).corner(foot * 0.42, 30).close(1).shade(tone(0.2));
  ink.begin().corner(head * 0.78, -h - 20).corner(w, -h - 20).corner(w, 30).corner(foot * 0.8, 30).close(1).shade(tone(0.46));
  // A band of ink with bird tracks through it, upside down because the cup is.
  const top = -h * 0.7, low = -h * 0.27;
  ink.begin().corner(-w, top - 3).to(-head, top - 3).to(0, top + 7).to(head, top - 3).corner(w, top - 3)
    .corner(w, low - 4).to(foot * 0.9, low - 4).to(0, low + 7).to(-foot * 0.9, low - 4).corner(-w, low - 4).close(8).flat(C.white, SOLID);
  for (const x of [-31, 0, 31]) {
    const y = (top + low) / 2 + 3 - Math.abs(x) * 0.09;
    for (const [dx, dy] of [[-9, -13], [0, -17], [9, -13], [0, 10]]) {
      ink.key.lineCap = 'round';
      ink.key.lineWidth = 4.4;
      ink.key.strokeStyle = BLANK;
      ink.key.beginPath();
      ink.key.moveTo(x, y);
      ink.key.lineTo(x + dx, y + dy);
      ink.key.stroke();
    }
  }
  ink.restore();
  side().line(6.5);
  // The inside shows once the rim is above eye level.
  if (peek > 0.52) ink.ellipse(0, -5, foot - 3, 13 * (peek - 0.48) * 2).flat(C.wing, tone(0.62)).line(5);
  else ink.begin().to(-foot + 4, -13).to(-foot * 0.5, dip * 0.8 - 9).to(0, dip - 9).to(foot * 0.5, dip * 0.8 - 9).to(foot - 4, -13).end(8).line(3.6, { taper: 0.08 });
}

/** A paper tag stuck on a cup to say whose it is. */
export function drawTag(ink, words, paper) {
  const w = words.length * 6.6 + 11;
  const tag = () => ink.begin().corner(-w, -15).corner(w - 2, -17).corner(w, 14).corner(-w + 3, 16).close(1);
  tag().flat(paper).line(4.4, { weight: 0.3 });
  print(ink, [words], 23);
}

/** One fry lying on its side, 100 long: a lit top, a shaded front and a cut end. */
export function drawFry(ink) {
  const body = () => ink.begin().corner(-50, -4).to(-8, -13).corner(43, -10).corner(51, -4).corner(50, 9).to(-6, 9).corner(-49, 13).close(8);
  body().flat(C.fry);
  ink.begin().corner(-50, 3).to(-8, -4).corner(43, -1).corner(43, 9).to(-6, 9).corner(-49, 13).close(8).shade(tone(0.34));
  ink.begin().corner(43, -10).corner(51, -4).corner(50, 9).corner(43, 8).close(1).shade(tone(0.12));
  body().line(5);
  ink.begin().corner(43, -10).corner(43, 9).end(1).line(3, { taper: 0 });
  ink.begin().to(-49, 3).to(-8, -4).to(42, -1).end(8).line(2.8, { taper: 0.2 });
}

/** One letter of his snoring, 40 across, as if cut out of paper. */
export function drawZ(ink) {
  ink.begin().corner(-19, -21).corner(20, -22).corner(19, -11).corner(-3, 10).corner(20, 9).corner(19, 21).corner(-20, 21).corner(-19, 11).corner(3, -10).corner(-19, -9).close(1).flat(C.white).line(5);
}

/** One mark of a tally, 88 long, as if made with a thick pen. */
export function drawMark(ink) {
  ink.begin().to(-44, 1).to(0, -2).to(44, 1).end(8).line(12, { taper: 0.08 });
}

/** A mark printed on the box, 100 across: this way up. */
export function drawWayUp(ink) {
  for (const x of [-25, 25]) {
    ink.begin().corner(x, -44).corner(x + 21, -13).corner(x + 7, -13).corner(x + 7, 24).corner(x - 7, 24).corner(x - 7, -13).corner(x - 21, -13).close(1).shade(SOLID);
  }
  ink.begin().corner(-47, 41).corner(47, 41).end(1).line(10, { taper: 0 });
}

/** Another one: no pigeons. */
export function drawNoPigeons(ink) {
  for (const x of [-6, 6]) ink.begin().corner(x, 14).corner(x + 1, 33).corner(x + 10, 34).end(1).line(5, { taper: 0 });
  // He faces right, so the bar crosses his middle and leaves his head and tail to be seen.
  ink.begin().corner(37, -19).to(27, -29).to(17, -35).to(6, -29).to(0, -15).to(-13, -3).to(-26, 9).corner(-39, 25).corner(-23, 21).to(-6, 22).to(12, 17).to(24, 3).to(25, -13).close(6).shade(SOLID);
  ink.ellipse(18, -24, 3.4, 3.4).shade(BLANK);
  const bar = () => ink.begin().corner(-35, -35).corner(35, 35).end(1);
  bar().line(17, { taper: 0, style: BLANK });
  bar().line(8, { taper: 0 });
  ink.ellipse(0, 0, 49, 49).line(9, { weight: 0 });
}

/** The cardboard box, from the middle of its front edge: its top, seen from a little above, and its front. */
export function drawBox(ink, { back, front, depth, tall }) {
  const top = () => ink.begin().corner(-back, -depth).corner(back, -depth).corner(front, 0).corner(-front, 0).close(1);
  top().flat(C['card-top']).line(7);
  ink.begin().corner(-front, 0).corner(front, 0).corner(front, tall).corner(-front, tall).close(1).flat(C.card).line(8);
  // The folded lip under the front edge.
  ink.begin().corner(-front + 4, 5).corner(front - 4, 5).corner(front - 4, 13).corner(-front + 4, 13).close(1).shade(tone(0.4));
}
