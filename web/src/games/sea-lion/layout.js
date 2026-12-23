import { clamp } from '../../motion.js';
import { layOutBox, wordsAt as wordsOver } from '../box/layout.js';

const TALL = 668; // from where she stands to the top of her headphones, in her own units

/** Every position at Ronan's box: the pad to tap, and the paper strip that keeps your taps. */
export function layOutTable(flyer) {
  const box = layOutBox(flyer), { h, lip, panel, depth, front, side, stand, strip } = box, tall = side ? panel * 0.38 : clamp(h * 0.115, 56, 94);
  const ry = depth * 0.31, wide = Math.min(front - (side ? 250 : 10), 360);
  return {
    ...box,
    lion: Math.min((stand - strip - 6) / TALL, front / 345),
    pad: { y: lip - depth * 0.43, rx: Math.min(front * 0.66, 250, ry * 10), ry },
    tape: { x: box.w / 2 - wide, y: side ? lip + panel * 0.54 : h - tall - clamp(h * 0.02, 8, 18), w: wide * 2, h: tall },
  };
}

/** The place for words, above the strip. */
export const wordsAt = (L) => wordsOver({ ...L, slip: L.tape });

/** The button over the pad, with some room around it for a finger. */
export function padAt({ w, pad: { y, rx, ry } }) {
  const half = Math.max(ry + 8, 26);
  return { x: w / 2 - rx, y: y - half, w: rx * 2, h: half * 2 };
}
