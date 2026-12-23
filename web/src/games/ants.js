import { COLOURS as C } from '../art/colours.js';
import { drawTitle, print } from '../art/fence.js';
import { SOLID } from '../art/ink.js';
import { isCalm, mix } from '../motion.js';
import { closedFlyer } from './closed.js';

// Where the three legs on a side stand, from the back one to the front one, and how high their knees are.
const LEGS = [[-34, -47], [4, -54], [42, -46]];

/** One ant from the side, about 130 long, walking right. `step` moves its legs. */
function drawAnt(ink, step) {
  LEGS.forEach(([foot, knee], i) => {
    for (const far of [0, 1]) {
      const at = step + i * 2.1 + far * Math.PI, x = 2 + i * 9, to = foot + Math.sin(at) * 10 + far * 7, lift = Math.max(0, Math.cos(at)) * 7;
      ink.begin().corner(x, -34).corner(mix(x, to, 0.62), knee - lift).corner(to, -lift).end(1).line(5.6, { taper: 0.08 });
    }
  });
  ink.ellipse(-38, -38, 27, 18, 0.22).shade(SOLID);
  ink.ellipse(8, -37, 21, 10, -0.06).shade(SOLID);
  ink.ellipse(43, -42, 16, 14, 0.3).shade(SOLID);
  for (const [x, y] of [[58, -78], [70, -68]]) ink.begin().corner(49, -52).corner(x, y).corner(x + 21, y + 12).end(1).line(4.8, { taper: 0.1 });
}

/** The word on the flyer, whose last letter is being carried off by ants. */
class AntsFace {
  constructor(ink) {
    this.ink = ink;
    this.step = 0;
  }

  get moving() { return false; }

  update(seconds) { if (!isCalm()) this.step += seconds * 9; }

  draw(ink, L) {
    const { sheet, cut, pad, words, heading, wide } = L, foot = cut - words * (wide ? 0.72 : 0.86);
    const x = sheet.x + pad, y = sheet.y + pad + 4, w = sheet.w - pad * 2;

    // One line of letters on a wide flyer, two on a tall one. The T stands on the last line either way.
    const lines = wide ? 1 : 2, gap = pad * 0.9, tall = (foot - y - gap * (lines - 1)) / lines, top = foot - tall;
    const taken = wide ? w * 0.67 : w * 0.47, stem = wide ? Math.min(taken / 11, tall * 0.2) : w * 0.1;
    if (!wide) drawTitle(ink, 'LO', x, y, w, tall, stem);
    drawTitle(ink, wide ? 'LOS' : 'S', x, top, taken, tall, stem);

    const free = w - taken, size = Math.min(free / 330, tall / 400), arms = free * (wide ? 0.76 : 0.84), high = tall * (wide ? 0.74 : 0.7), middle = x + w - free * 0.46;
    ink.begin().to(sheet.x, foot).to(L.w / 2, foot + 2).to(sheet.x + sheet.w, foot).end(20).line(5, { taper: 0 });
    ink.save();
    ink.move(middle, foot - 57 * size);
    ink.turn(0.13 + Math.sin(this.step * 0.5) * 0.008);
    drawTitle(ink, 'T', -arms / 2, -high, arms, high, stem);
    ink.restore();
    for (let i = 0; i < 3; i++) {
      ink.save();
      ink.move(middle + (i - 1) * 112 * size, foot);
      ink.scale(size * 0.86);
      drawAnt(ink, this.step + i * 2);
      ink.restore();
    }

    ink.save();
    ink.move(L.w / 2, (foot + cut) / 2 + 2);
    print(ink, ['to ants'], heading * 1.42, { tight: -0.045 });
    ink.restore();
  }

  eyeAt(L) { return { x: L.w / 2, y: L.h / 2 }; }
}

export const ants = {
  id: 'ants',
  name: 'Lost to ants',
  flyer: (ink) => closedFlyer(new AntsFace(ink), C.lime),
};
