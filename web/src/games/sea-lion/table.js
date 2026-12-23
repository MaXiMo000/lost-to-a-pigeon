import { COLOURS as C } from '../../art/colours.js';
import { drawSlip, drawStencil, print } from '../../art/fence.js';
import { tone } from '../../art/ink.js';
import { clamp, isCalm } from '../../motion.js';
import { slipAt } from '../box/layout.js';
import { drawBox, drawSnore, drawWayUp } from '../box/props.js';
import { COUNTED, PRACTICE, counted, gapOf } from './beat.js';
import { layOutTable } from './layout.js';
import { SeaLion } from './lion.js';

const NOD = 46;     // how far her head goes down on a beat, in her own units
const MOST = 64;    // ms a gap can be off before its mark is at the edge of the strip
const NAMES = 50;   // room for words at the left of the strip

/** The cardboard box with a pad to tap and a strip of paper that keeps the taps, and Ronan behind it. */
export class Table {
  constructor(ink, timeline) {
    this.ink = ink;
    this.timeline = timeline;
    this.lion = new SeaLion(ink);
    this.lion.follows = true;
    this.lion.deep = NOD;
    this.lion.beats = -1;
    this.L = null;
    this.whenSized = () => {};
    this.pad = { label: '', press: 0, held: 0, hover: 0 };
    this.slips = { count: 0, out: 0, held: -1 };
    this.round = null;  // what the strip is for
    this.marks = [];    // on it: which gap, and how much too long it was, in ms
    this.yours = 0;
    this.hers = 0;
    this.beat = null;   // the beat that is being kept
  }

  layOut(flyer) {
    this.L = layOutTable(flyer);
    this.whenSized();
  }

  get moving() { return Boolean(this.beat) || this.pad.press > 0.02 || Math.abs(this.pad.held - this.pad.hover) > 0.02 || this.lion.moving; }

  get asleep() { return this.lion.asleep; }

  sleep() { this.lion.asleep = true; }

  /** Wakes her if she has nodded off, and gives her a moment. */
  async wakeUp() {
    if (!this.asleep) return;
    this.lion.asleep = false;
    await this.timeline.wait(500);
  }

  // --- keeping a beat ------------------------------------------------------------------------

  /**
   * She nods to `beats` beats, `gap` ms apart, the first one at `start`. `onBeat(i)` is called as each goes by.
   * Answers true once they are over and there is no more time to tap, or false when they were stopped.
   */
  keepBeat({ start, gap, beats, onBeat }) {
    return new Promise((done) => { this.beat = { start, gap, beats, onBeat, last: -1, done }; });
  }

  /** Stops the beat before its end. */
  stopBeat() { this.#endBeat(false); }

  #endBeat(whole) {
    const { beat, lion } = this;
    if (!beat) return;
    this.beat = null;
    lion.beats = -1;
    beat.done(whole);
  }

  #followBeat() {
    const { beat, lion } = this;
    if (!beat) return;
    const at = (performance.now() - beat.start) / beat.gap, i = Math.floor(at);
    if (at > beat.beats - 0.5) return this.#endBeat(true);
    lion.beats = at;
    if (i > beat.last) {
      beat.last = i;
      beat.onBeat?.(i);
    }
  }

  // --- what is on the box --------------------------------------------------------------------

  /** Puts in a clean strip for a round, or none. */
  feed(round) {
    this.round = round;
    this.marks = [];
  }

  tapped() { this.pad.press = 1; }

  /** Marks these taps on the strip, by how long after the one before each of them came. */
  mark(taps) {
    const gap = gapOf(this.round.bpm), kept = counted(taps, gap);
    this.marks = kept.slice(1).map((tap, i) => ({ beat: Math.round(tap / gap), late: tap - kept[i] - gap }));
  }

  /** Puts paper slips on the front of the box, for the player's answers. */
  offer(count) {
    this.slips.count = count;
    return this.timeline.tween(180, (t) => { this.slips.out = t; });
  }

  clear() { this.slips.count = 0; }

  // --- drawing -------------------------------------------------------------------------------

  /** Where her head is, from the top of the scene, so her eyes can follow things. */
  eyeAt() {
    const { L } = this;
    return { x: L.w / 2, y: L.stand - 500 * L.lion };
  }

  update(seconds, eye) {
    const { pad } = this;
    this.#followBeat();
    pad.press *= Math.exp(-seconds * 14);
    pad.hover += (pad.held - pad.hover) * clamp(seconds * 16);
    this.lion.update(seconds, eye);
  }

  /** Draws the scene. The fence behind it starts at 0 and the box itself `nearer` further down. */
  draw(nearer) {
    const { ink, L, lion, slips } = this;
    for (const sign of L.signs) drawStencil(ink, sign);
    ink.save();
    ink.move(0, nearer);
    this.#at(L.w / 2, L.lip, () => drawBox(ink, { back: L.back, front: L.front, depth: L.depth, tall: L.panel + 20 }));
    this.#at(L.w / 2, L.stand - 6, () => {
      ink.scale(L.lion);
      ink.ellipse(8, 32, 318, 22).shade(tone(0.42));
      lion.draw(C.sky);
      if (lion.asleep) this.#at(120, -600, () => drawSnore(ink, 1, lion.breath * 0.18));
    });
    this.#drawPad();
    if (L.prints) for (const side of [-1, 1]) this.#at(L.w / 2 + side * L.prints.x, L.prints.y, () => { ink.scale(L.prints.size); drawWayUp(ink); });
    for (const [side, name, won] of [[-1, 'You', this.yours], [1, 'Her', this.hers]]) {
      this.#at(L.w / 2 + side * L.tally.edge, L.tally.y, () => print(ink, [`${name} ${won}`], L.tally.name, { align: side < 0 ? 'left' : 'right' }));
    }
    if (!slips.count && this.round) this.#drawStrip();
    for (let i = 0; i < slips.count; i++) {
      const at = slipAt(L, i, slips.count);
      this.#at(at.x + at.w / 2, at.y + at.h / 2, () => { ink.scale(0.5 + slips.out * 0.5); drawSlip(ink, at.w, at.h, C.flyer, slips.held === i ? 1 : 0, i); });
    }
    ink.restore();
  }

  #at(x, y, draw) {
    const { ink } = this;
    ink.save();
    ink.move(x, y);
    draw();
    ink.restore();
  }

  // The pad sinks under a tap. For those who do not want things to move, it blinks on the beat.
  #drawPad() {
    const { ink, L: { w, pad: { y, rx, ry } }, pad, lion } = this;
    if (!pad.label) return;
    const sunk = isCalm() ? 0 : pad.press, up = ry * (0.34 - sunk * 0.26 + pad.hover * 0.1);
    this.#at(w / 2, y, () => {
      ink.ellipse(6, ry * 0.42, rx, ry).shade(tone(0.55));
      ink.ellipse(0, ry * 0.12, rx, ry).flat(C.flyer, tone(0.5)).line(5);
      ink.ellipse(0, -up, rx, ry).flat(isCalm() && lion.lit ? C.white : C.flyer).line(5.5);
      ink.move(0, -up);
      print(ink, [pad.label], Math.min(ry * 1.25, 34));
    });
  }

  // The strip has a place for each gap that counts. A mark in the grey is a gap as even as hers were, above it
  // is too slow and under it too fast.
  #drawStrip() {
    const { ink, L: { tape }, round, marks } = this, half = tape.h / 2, room = half - 11, scale = room / MOST, each = (tape.w - NAMES - 16) / (COUNTED - 1);
    this.#at(tape.x + tape.w / 2, tape.y + half, () => drawSlip(ink, tape.w, tape.h, C.white, 0, 1));
    this.#at(tape.x, tape.y + half, () => {
      const band = Math.max(round.hers * scale, 3);
      ink.begin().corner(NAMES, -band).corner(tape.w - 10, -band).corner(tape.w - 10, band).corner(NAMES, band).close(1).shade(tone(0.34));
      const size = Math.min(tape.h * 0.17, 15);
      for (const [name, y] of [['Slow', -room + size * 0.4], ['Her', 0], ['Fast', room - size * 0.4]]) this.#at(9, y, () => print(ink, [name], size, { align: 'left' }));
      const dot = Math.min(each * 0.42, tape.h * 0.07, 6);
      for (const { beat, late } of marks) ink.ellipse(NAMES + each * (beat - PRACTICE - 0.5), -clamp(late, -MOST, MOST) * scale, dot, dot).flat(C.flyer).line(3, { weight: 0.2 });
    });
  }
}
