import { clamp } from '../../motion.js';
import { layOutBox } from '../box/layout.js';

/** Every position at the pigeon's table: the box, with him and three cups on it. */
export function layOutTable(flyer) {
  const box = layOutBox(flyer), gap = Math.min(box.front * 0.62, 240);
  return { ...box, gap, cup: clamp(gap / 136, 0.5, 1.28) * clamp(box.h / 640, 0.62, 1), bird: Math.min((box.stand - 4) / 690, box.front / 285) };
}

/** Where cup `i` stands, with some room around it for a finger. */
export function cupAt({ w, lip, depth, gap, cup }, i) {
  const wide = Math.max(48, 118 * cup), tall = 150 * cup;
  return { x: w / 2 + (i - 1) * gap - wide / 2, y: lip - depth * 0.3 - tall * 0.93, w: wide, h: tall };
}
