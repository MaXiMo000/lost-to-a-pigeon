import { Eyes } from '../../art/eyes.js';
import { BLANK, SOLID, tone } from '../../art/ink.js';
import { clamp, isCalm } from '../../motion.js';

const BEAT = 0.5;    // seconds, 120 beats a minute, when nobody else keeps the time
const LIT = 0.3;     // how much of a beat her headphones stay dark for

/** A sea lion with headphones on, nodding to a beat that the letters behind her keep too. */
export class SeaLion {
  constructor(ink) {
    this.ink = ink;
    this.eyes = new Eyes();
    this.bust = { top: -658, chest: -214, wide: 440, foot: 26 };
    this.beats = 0;      // how many have gone by; she is at her lowest on whole ones
    this.follows = false; // true when a game sets `beats`
    this.deep = 13;      // how far she nods
    this.nod = 0;        // 1 on the beat
    this.asleep = false;
    this.breath = 0;
  }

  get moving() { return this.eyes.moving; }

  /** True for a moment from each beat on, for those who do not want things to move. */
  get lit() { return this.follows && this.beats >= 0 && this.beats % 1 < LIT; }

  update(seconds, eye) {
    this.eyes.update(seconds, eye);
    this.breath += seconds;
    if (this.asleep) {
      this.eyes.blink.shut = 1;
      this.nod += (1.6 - this.nod) * clamp(seconds * 4);
      return;
    }
    if (!this.follows && !isCalm()) this.beats += seconds / BEAT;
    this.nod = this.beats < -0.5 || (this.follows && isCalm()) ? 0 : Math.abs(Math.cos(this.beats * Math.PI)) ** 3;
  }

  letter(ink, i, h) {
    if (i === Math.floor(this.beats + 0.5) % 4) ink.move(0, -h * 0.035 * this.nod);
  }

  draw(paper) {
    const { ink, lit } = this, y = this.nod * this.deep;
    ink.begin().corner(-318, 30).to(-296, -80).to(-252, -196).to(-190, -292).to(-134, -372 + y * 0.6).to(-117, -462 + y).to(-92, -548 + y)
      .to(-44, -594 + y).to(0, -604 + y).to(44, -594 + y).to(92, -548 + y).to(117, -462 + y).to(134, -372 + y * 0.6).to(190, -292).to(252, -196).to(296, -80).corner(318, 30).close(9)
      .halo(10, paper).flat(paper, SOLID);

    // The band of her headphones, with paper on both sides of it.
    ink.begin().to(-127, -486 + y).to(-116, -562 + y).to(-68, -622 + y).to(0, -644 + y).to(68, -622 + y).to(116, -562 + y).to(127, -486 + y).end(9);
    ink.line(48, { taper: 0, style: BLANK }).line(26, { taper: 0 }).line(9, { taper: 0, style: BLANK });

    for (const side of [-1, 1]) {
      this.eyes.draw(ink, side * 58, -512 + y, 28, paper, 0.76);
      ink.ellipse(side * 127, -476 + y, 35, 54, 0, 0.8).flat(paper).line(9);
      ink.ellipse(side * (lit ? 121 : 116), -476 + y, lit ? 22 : 14, lit ? 42 : 35, 0, 0.8).shade(lit ? SOLID : tone(0.55));

      // Half of the muzzle, with whiskers that hang over her throat.
      ink.ellipse(side * 34, -430 + y, 45, 35, side * 0.2).flat(paper, tone(0.2));
      for (let i = 0; i < 3; i++) {
        ink.ellipse(side * (26 + i * 13), -436 + y + (i % 2) * 9, 3.2, 3.2).shade(SOLID);
        ink.begin().to(side * (74 - i * 12), -414 + i * 9 + y).to(side * (97 - i * 11), -390 + i * 12 + y).to(side * (107 - i * 15), -346 + i * 13 + y).end(8).line(6, { taper: 0.5, style: BLANK });
      }
    }
    ink.ellipse(0, -402 + y, 26, 17).flat(paper, tone(0.42));
    for (const side of [-1, 1]) ink.begin().to(0, -432 + y).to(side * 16, -410 + y).to(side * 50, -412 + y).end(8).line(6.5, { taper: 0.3 });
    ink.begin().to(-27, -462 + y).to(0, -470 + y).to(27, -462 + y).to(14, -442 + y).to(0, -434 + y).to(-14, -442 + y).close(6).shade(SOLID);
    ink.ellipse(-8, -460 + y, 8, 3.4, -0.2).flat(paper);

    // Wet fur catches the light on her shoulder.
    ink.begin().to(-186, -262).to(-232, -192).to(-262, -118).end(9).line(10, { taper: 0.45, style: BLANK });
  }
}
