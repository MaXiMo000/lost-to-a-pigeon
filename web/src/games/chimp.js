import { COLOURS as C } from '../art/colours.js';
import { Eyes } from '../art/eyes.js';
import { BLANK, SOLID, tone } from '../art/ink.js';
import { Face } from '../face.js';
import { isCalm } from '../motion.js';
import { closedFlyer } from './closed.js';

const SHOWN = 3.4, HIDDEN = 1.5, STAGGER = 0.12; // seconds the letters are out, blocked, and between two of them

/** A chimp who remembers the letters behind him, which keep turning into blank blocks. */
class Chimp {
  constructor(ink) {
    this.ink = ink;
    this.eyes = new Eyes();
    this.bust = { top: -628, chest: -196, wide: 480, foot: 26 };
    this.time = 0;
  }

  get moving() { return this.eyes.moving; }

  update(seconds, eye) {
    this.eyes.update(seconds, eye);
    if (!isCalm()) this.time = (this.time + seconds) % (SHOWN + HIDDEN);
  }

  letter(ink, c) { return this.time > SHOWN + 'LOST'.indexOf(c) * STAGGER; }

  draw(paper) {
    const { ink } = this;
    const body = () => ink.begin().corner(-316, 30).to(-308, -96).to(-272, -210).to(-196, -290).to(-128, -326).to(-122, -400).to(-124, -486).to(-92, -570)
      .to(-40, -614).to(0, -622).to(40, -614).to(92, -570).to(124, -486).to(122, -400).to(128, -326).to(196, -290).to(272, -210).to(308, -96).corner(316, 30).close(9);
    const ear = (side) => ink.ellipse(side * 146, -474, 47, 58, side * 0.12);
    for (const side of [-1, 1]) ear(side).halo(10, paper);
    body().halo(10, paper);
    for (const side of [-1, 1]) {
      ear(side).flat(paper, tone(0.22)).line(15);
      ink.begin().to(side * 158, -510).to(side * 172, -472).to(side * 148, -440).end(8).line(9, { taper: 0.4 });
    }
    body().shade(SOLID);

    // Bare skin: two arches over the eyes that run down into a wide muzzle.
    ink.begin().to(0, -512).to(-30, -540).to(-70, -530).to(-88, -488).to(-80, -440).to(-92, -390).to(-82, -334).to(-40, -300).to(0, -294)
      .to(40, -300).to(82, -334).to(92, -390).to(80, -440).to(88, -488).to(70, -530).to(30, -540).close(9).flat(paper, tone(0.2));
    for (const side of [-1, 1]) {
      this.eyes.draw(ink, side * 40, -474, 21, paper, 0.62);
      ink.ellipse(side * 40, -474, 21, 21).line(7);
      ink.begin().to(side * 6, -494).to(side * 40, -512).to(side * 78, -494).end(8).line(17, { taper: 0.3 });
      ink.begin().to(side * 18, -444).to(side * 38, -438).to(side * 58, -446).end(8).line(5, { taper: 0.4 });
      ink.ellipse(side * 13, -420, 8, 5.5, side * 0.5).shade(SOLID);
    }
    ink.begin().to(-66, -352).to(-34, -362).to(0, -358).to(34, -362).to(66, -352).end(9).line(9, { taper: 0.25 });
    ink.begin().to(-24, -326).to(0, -320).to(24, -326).end(8).line(5, { taper: 0.4 });

    // Hair catching the light.
    for (let i = 0; i < 5; i++) ink.begin().to(-206 - i * 17, -236 + i * 27).to(-224 - i * 15, -210 + i * 27).to(-232 - i * 14, -182 + i * 27).end(6).line(7, { taper: 0.5, style: BLANK });
  }
}

export const chimp = {
  id: 'chimp',
  name: 'Lost to a chimp',
  flyer: (ink) => closedFlyer(new Face(ink, { word: 'LOST', title: 'to a chimp', animal: new Chimp(ink), dark: true }), C.orange),
};
