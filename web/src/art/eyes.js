import { Blink, Spring } from '../motion.js';
import { SOLID } from './ink.js';

/** A pair of eyes in one ink, that follow the pointer and blink. */
export class Eyes {
  constructor() {
    this.x = new Spring(0, 4, 0.9);
    this.y = new Spring(0, 4, 0.9);
    this.blink = new Blink();
  }

  get moving() { return Math.abs(this.x.speed) + Math.abs(this.y.speed) > 0.4; }

  update(seconds, eye) {
    this.x.target = eye.x;
    this.y.target = eye.y;
    this.x.step(seconds);
    this.y.step(seconds);
    this.blink.update(seconds);
  }

  /** Draws one eye of radius `r` on solid ink. `pupil` is how much of it is dark. */
  draw(ink, x, y, r, paper, pupil) {
    const open = 1 - this.blink.shut * 0.92, reach = r * (1 - pupil) * 0.9, px = x + this.x.value * reach, py = y + this.y.value * reach * open;
    ink.ellipse(x, y, r, r * open).flat(paper);
    ink.save();
    ink.clip();
    ink.ellipse(px, py, r * pupil, r * pupil).shade(SOLID);
    ink.ellipse(px - r * pupil * 0.36, py - r * pupil * 0.4, r * pupil * 0.3, r * pupil * 0.3).flat(paper);
    ink.restore();
  }
}
