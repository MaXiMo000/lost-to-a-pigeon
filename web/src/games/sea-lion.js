import { COLOURS as C } from '../art/colours.js';
import { Eyes } from '../art/eyes.js';
import { BLANK, SOLID, tone } from '../art/ink.js';
import { Face } from '../face.js';
import { isCalm } from '../motion.js';
import { closedFlyer } from './closed.js';

const BEAT = 0.5; // seconds, 120 beats a minute

/** A sea lion with headphones on, nodding to a beat that the letters behind her keep too. */
class SeaLion {
  constructor(ink) {
    this.ink = ink;
    this.eyes = new Eyes();
    this.bust = { top: -658, chest: -214, wide: 440, foot: 26 };
    this.beats = 0;
    this.nod = 0; // 1 on the beat
  }

  get moving() { return this.eyes.moving; }

  update(seconds, eye) {
    this.eyes.update(seconds, eye);
    if (!isCalm()) this.beats += seconds / BEAT;
    this.nod = Math.abs(Math.cos(this.beats * Math.PI)) ** 3;
  }

  letter(ink, c, h) {
    const turn = Math.floor(this.beats + 0.5) % 4;
    if ('LOST'.indexOf(c) === turn) ink.move(0, -h * 0.035 * this.nod);
  }

  draw(paper) {
    const { ink } = this, y = this.nod * 13;
    ink.begin().corner(-318, 30).to(-296, -80).to(-252, -196).to(-190, -292).to(-134, -372 + y * 0.6).to(-117, -462 + y).to(-92, -548 + y)
      .to(-44, -594 + y).to(0, -604 + y).to(44, -594 + y).to(92, -548 + y).to(117, -462 + y).to(134, -372 + y * 0.6).to(190, -292).to(252, -196).to(296, -80).corner(318, 30).close(9)
      .halo(10, paper);
    ink.shade(SOLID);

    // The band of her headphones, with paper on both sides of it.
    ink.begin().to(-127, -486 + y).to(-116, -562 + y).to(-68, -622 + y).to(0, -644 + y).to(68, -622 + y).to(116, -562 + y).to(127, -486 + y).end(9);
    ink.line(48, { taper: 0, style: BLANK }).line(26, { taper: 0 }).line(9, { taper: 0, style: BLANK });

    for (const side of [-1, 1]) {
      this.eyes.draw(ink, side * 58, -512 + y, 28, paper, 0.76);
      ink.ellipse(side * 127, -476 + y, 35, 54, 0, 0.8).flat(paper).line(9);
      ink.ellipse(side * 116, -476 + y, 14, 35, 0, 0.8).shade(tone(0.55));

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

export const seaLion = {
  id: 'sea-lion',
  name: 'Lost to a sea lion',
  flyer: (ink) => closedFlyer(new Face(ink, { word: 'LOST', title: 'to a sea lion', animal: new SeaLion(ink), dark: true }), C.sky),
};
