import { clamp, ease, mix } from '../../motion.js';
import { tone } from '../../art/ink.js';
import { COLOURS as C } from '../../art/colours.js';
import { drawSlip, drawStencil, print } from '../../art/fence.js';
import { beakOffset, headRest } from './art.js';
import { Bird } from './bird.js';
import { layOutTable, slipAt } from './layout.js';
import { CUP, drawBox, drawCup, drawFry, drawMark, drawNoPigeons, drawTag, drawWayUp, drawZ } from './props.js';

const ON_TOP = 0.36, NEAR = 0.24; // how far back on the box a cup stands, and how much of that it can slide forward
const FALLEN = 1.69;              // radians a cup turns to lie on its side
const LIFTED = 92;                // how high a cup is lifted, in its own units
const THIN = 0.04;                // how fat he is when he has eaten nothing

const newCup = (slot) => ({ slot, near: 0, lift: 0, turn: 0, peek: 0, tip: 0, hover: 0, eyed: false, tag: '', tagged: 0 });

/** The cardboard box, its three cups and the pigeon behind them, and everything he does there. */
export class Table {
  constructor(ink, timeline) {
    this.ink = ink;
    this.timeline = timeline;
    this.bird = new Bird(ink, { fat: THIN, side: -1 });
    this.L = null;
    this.whenSized = () => {};
    this.cups = [-1, 0, 1].map(newCup);
    this.fry = { where: 'gone', slot: 0, near: 0, x: 0, y: 0, turn: 0, size: 1, slide: 0 };
    this.slips = { count: 0, out: 0, held: -1, hover: [0, 0] };
    this.fries = 0;
    this.eaten = 0;
    this.inOrder = [...this.cups]; // back to front, kept so that a frame does not have to make a list
  }

  layOut(flyer) {
    this.L = layOutTable(flyer);
    this.whenSized();
  }

  get moving() { return this.bird.moving || this.cups.some((c) => Math.abs((c.eyed ? 1 : 0) - c.hover) > 0.02) || this.slips.hover.some((h) => h > 0.02 && h < 0.98); }

  #cupAt(cup) {
    const { L } = this;
    return { x: L.w / 2 + cup.slot * L.gap, y: L.lip - L.depth * (ON_TOP - NEAR * cup.near), size: L.cup * (1 + 0.07 * cup.near) };
  }

  /** A point on the screen in the pigeon's own units. */
  #forBird(x, y) {
    const { L } = this;
    return { x: (x - L.w / 2) / L.bird, y: (y - L.stand) / L.bird };
  }

  #watch(cup) {
    const at = this.#cupAt(cup);
    this.bird.watch(this.#forBird(at.x, at.y - 60 * at.size));
  }

  /** He keeps an eye on a cup, and it stirs under the pointer. -1 is none. */
  eye(i) {
    this.cups.forEach((cup, at) => { cup.eyed = at === i; });
    if (i < 0) this.bird.watch(null);
    else this.#watch(this.cups[i]);
  }

  /** Wakes him if he has nodded off, and gives him a moment. */
  async wakeUp() {
    if (!this.bird.asleep) return;
    this.bird.wake();
    await this.timeline.wait(650);
  }

  // --- what happens in a round ---------------------------------------------------------------

  /** Stands the cups up again and shuffles them. */
  async deal(swaps) {
    const { timeline, cups, bird } = this;
    this.eye(-1);
    this.fry.where = 'gone';
    const from = cups.map((c) => ({ ...c }));
    await timeline.tween(240, (t) => cups.forEach((c, i) => {
      for (const part of ['near', 'lift', 'turn', 'peek', 'tip', 'tagged']) c[part] = from[i][part] * (1 - t);
    }));
    bird.setMood('bored');
    let last = -1;
    for (let n = 0; n < swaps; n++) {
      let still = Math.floor(Math.random() * 3);
      if (still === last) still = (still + 1) % 3;
      last = still;
      const [a, b] = cups.filter((_, i) => i !== still), x = [a.slot, b.slot];
      this.#watch(b);
      await timeline.tween(135, (t) => {
        a.slot = mix(x[0], x[1], t);
        b.slot = mix(x[1], x[0], t);
        a.near = Math.sin(Math.PI * t) * 0.9;
        b.near = -Math.sin(Math.PI * t) * 0.7;
      });
    }
    cups.sort((a, b) => a.slot - b.slot);
    bird.watch(null);
  }

  /** The player's first cup slides towards them. */
  async take(i) {
    this.eye(-1);
    this.#watch(this.cups[i]);
    this.bird.setMood('watching');
    await this.#give(this.cups[i], 'yours');
  }

  #give(cup, tag) {
    const near = cup.near, to = tag === 'yours' ? 1 : 0, had = cup.tag === tag ? cup.tagged : 0;
    cup.tag = tag;
    return this.timeline.tween(210, (t) => {
      cup.near = mix(near, to, ease.out(t));
      cup.tagged = mix(had, 1, ease.over(t));
    }, (t) => t);
  }

  /** He looks the other two over and knocks an empty one on its side. */
  async showEmpty(i, taken) {
    const { timeline, bird, cups } = this, cup = cups[i];
    for (const c of [cups[3 - i - taken], cup]) {
      this.#watch(c);
      await timeline.wait(190);
    }
    const at = this.#cupAt(cup), side = Math.sign(cup.slot) || (Math.random() < 0.5 ? -1 : 1);
    const hit = this.#forBird(at.x - side * 26 * at.size, at.y - CUP.height * 0.86 * at.size);
    bird.reach(hit.x, hit.y, side, 0.55, { beak: 0.3 });
    await timeline.wait(130);
    const over = timeline.tween(300, (t) => {
      cup.tip = side * ease.over(t);
      cup.peek = 1.5 * t;
    }, (t) => t);
    await timeline.wait(90);
    bird.relax();
    await over;
    this.#watch(cups[taken]);
  }

  /** The player settles on a cup, he gets the other, and both are lifted. */
  async reveal(mine, his, fry) {
    const { timeline, bird, cups } = this;
    this.eye(-1);
    await Promise.all([this.#give(cups[mine], 'yours'), this.#give(cups[his], 'his')]);
    await timeline.wait(170);
    Object.assign(this.fry, { where: 'table', slot: cups[fry].slot, near: cups[fry].near, turn: 0.06, size: 0.92, slide: 0 });
    bird.setMood('startled');
    await timeline.tween(250, (t) => {
      for (const i of [mine, his]) {
        const lean = cups[i].slot < cups[mine + his - i].slot ? -1 : 1;
        cups[i].lift = LIFTED * t;
        cups[i].turn = lean * 0.3 * t;
        cups[i].peek = clamp(t);
      }
    }, ease.over);
    await timeline.wait(260);
  }

  /** The player keeps the fry: it hops over to their side of the box. */
  async keepFry() {
    const { timeline, bird, fry } = this, from = this.#fryOnTable(), to = this.#tallySpot(-1, this.fries);
    bird.setMood('cross');
    fry.where = 'air';
    const arc = Math.max(70, Math.abs(from.y - to.y) * 0.6);
    await timeline.tween(460, (t) => {
      fry.x = mix(from.x, to.x, t);
      fry.y = mix(from.y, to.y, t) - Math.sin(Math.PI * t) * arc;
      fry.turn = mix(from.turn, to.turn - Math.PI * 2, t);
      fry.size = mix(from.size, to.size, t);
    });
    fry.where = 'gone';
    this.fries++;
    bird.set({ fat: this.#girth() });
    await this.#shakeHead();
  }

  async #shakeHead() {
    const { bird, timeline } = this, rest = headRest(bird.fat);
    bird.busy = true;
    for (const side of [-1, 1, -1]) {
      bird.set({ yaw: side * 0.9, x: side * 12, y: rest, roll: 0 });
      await timeline.wait(95);
    }
    bird.relax();
  }

  /** The pigeon gets it: down in one, and it shows. */
  async eatFry() {
    const { timeline, bird, fry } = this, at = this.#fryOnTable(), spot = this.#forBird(at.x, at.y);
    const side = Math.sign(Math.round(spot.x)) || bird.side, rest = headRest(bird.fat);
    bird.setMood('watching');
    bird.reach(spot.x, spot.y - 8, side, 0.92, { beak: 0.9 });
    await timeline.wait(170);
    fry.where = 'beak';
    bird.set({ beak: 0.2 });
    await timeline.wait(70);
    bird.set({ x: -side * 14, y: rest - 34, yaw: side * 1.35, roll: -side * 1.05, beak: 0.55, lean: 0 });
    await timeline.wait(230);
    await timeline.tween(170, (t) => { fry.slide = t; }, ease.in);
    fry.where = 'gone';
    bird.set({ x: 0, y: rest - 10, roll: 0, beak: 0 });
    await timeline.tween(400, (t) => { bird.pose.gulp = t; }, (t) => t);
    bird.pose.gulp = -1;
    this.eaten++;
    bird.set({ fat: this.#girth() });
    bird.bounce(-1.5);
    bird.setMood('smug');
    bird.relax();
  }

  #girth() { return clamp(THIN + this.eaten * 0.105 - this.fries * 0.012); }

  /** Puts one or two paper slips on the front of the box, for the player's answers. */
  offer(count) {
    const { slips } = this;
    slips.count = count;
    slips.held = -1;
    return this.timeline.tween(180, (t) => { slips.out = t; }, ease.over);
  }

  async clear() {
    const { slips } = this;
    await this.timeline.tween(110, (t) => { slips.out = 1 - t; }, ease.in);
    slips.count = 0;
  }

  // --- drawing -------------------------------------------------------------------------------

  #fryOnTable() {
    const { fry } = this, at = this.#cupAt(fry);
    return { x: at.x, y: at.y - 6 * at.size, turn: fry.turn, size: at.size * fry.size };
  }

  // Marks stand side by side in fives next to a name, the fifth lying across the other four. The
  // player's side is -1 and his is 1.
  #tallySpot(side, n) {
    const { w, tally: { y, edge, marks, size } } = this.L, k = n % 5, set = Math.floor(n / 5) * 96;
    const lean = [0.05, -0.04, 0.03, -0.06, 0][k];
    return { x: w / 2 + side * (edge - marks - (set + (k < 4 ? 10 + k * 18 : 37)) * size), y, turn: k < 4 ? -Math.PI / 2 + lean : -0.42, size: size * (k < 4 ? 0.54 : 0.86) };
  }

  /** Where his head is, from the top of the scene, so his eyes can follow things. */
  eyeAt() {
    const { L } = this;
    return { x: L.w / 2, y: L.stand + headRest(this.bird.pose.fat) * L.bird };
  }

  update(seconds, eye) {
    const { cups, slips, bird } = this, pace = Math.min(1, seconds * 16);
    for (const cup of cups) cup.hover += ((cup.eyed ? 1 : 0) - cup.hover) * pace;
    slips.hover.forEach((h, i) => { slips.hover[i] = h + ((slips.held === i ? 1 : 0) - h) * pace; });
    bird.update(seconds, eye);
  }

  /** Draws the scene. The fence behind it starts at 0 and the table itself `nearer` further down. */
  draw(nearer) {
    const { ink, L, fry, bird, slips } = this, { pose } = bird;
    for (const sign of L.signs) drawStencil(ink, sign);
    ink.save();
    ink.move(0, nearer);

    ink.save();
    ink.move(L.w / 2, L.lip);
    drawBox(ink, { back: L.back, front: L.front, depth: L.depth, tall: L.panel + 20 });
    ink.ellipse(6 * L.bird, L.stand - L.lip + 4, (150 + 150 * pose.fat) * L.bird, 17 * L.bird).shade(tone(0.42));
    ink.restore();

    this.#stand(() => bird.drawBody());
    if (fry.where === 'table') this.#drawFryAt(this.#fryOnTable());
    for (const cup of this.inOrder.sort((a, b) => a.near - b.near)) this.#drawCup(cup);
    if (fry.where === 'beak') this.#stand(() => this.#drawHeldFry(pose));
    this.#stand(() => bird.drawHead());
    if (bird.asleep) this.#stand(() => this.#drawSnore());

    if (L.prints) {
      const { x, y, size } = L.prints;
      this.#place({ x: L.w / 2 - x, y, turn: 0, size }, () => drawWayUp(ink));
      this.#place({ x: L.w / 2 + x, y, turn: 0, size }, () => drawNoPigeons(ink));
    }
    this.#drawScore(-1, 'You', this.fries);
    this.#drawScore(1, 'Him', this.eaten);
    for (let i = 0; i < slips.count; i++) {
      const at = slipAt(L, i, slips.count);
      this.#place({ x: at.x + at.w / 2, y: at.y + at.h / 2, turn: (1 - slips.out) * (i ? 0.2 : -0.2), size: 0.5 + slips.out * 0.5 }, () => drawSlip(ink, at.w, at.h, C.flyer, slips.hover[i], i));
    }
    if (fry.where === 'air') this.#drawFryAt(fry);
    ink.restore();
  }

  // The player's score is kept in fries, his in strokes of a pen.
  #drawScore(side, name, count) {
    const { ink } = this, { w, tally } = this.L;
    ink.save();
    ink.move(w / 2 + side * tally.edge, tally.y);
    print(ink, [name], tally.name, { align: side < 0 ? 'left' : 'right' });
    ink.restore();
    for (let n = 0; n < count; n++) {
      const at = this.#tallySpot(side, n);
      if (side < 0) this.#drawFryAt(at);
      else this.#place(at, () => drawMark(ink));
    }
  }

  #stand(draw) {
    const { ink, L } = this;
    ink.save();
    ink.move(L.w / 2, L.stand);
    ink.scale(L.bird);
    draw();
    ink.restore();
  }

  #place({ x, y, turn, size }, draw) {
    const { ink } = this;
    ink.save();
    ink.move(x, y);
    ink.turn(turn);
    ink.scale(size);
    draw();
    ink.restore();
  }

  // Three letters that float up from him one after the other.
  #drawSnore() {
    const { ink, bird: { pose: { head }, breath, side } } = this;
    for (let i = 0; i < 3; i++) {
      const t = (breath * 0.14 + i / 3) % 1;
      this.#place({ x: head.x + side * (92 + 96 * t), y: head.y + 6 - 146 * t, turn: Math.sin(t * 7) * 0.22, size: Math.min(1, t * 6, (1 - t) * 6) * (0.75 + 0.7 * t) }, () => drawZ(ink));
    }
  }

  #drawFryAt(at) { this.#place(at, () => drawFry(this.ink)); }

  // In his beak it starts crosswise, then turns lengthwise and slides down.
  #drawHeldFry({ head }) {
    const { slide } = this.fry, side = Math.sign(head.yaw), tip = beakOffset(head.yaw, head.roll), along = clamp(slide * 3);
    const out = 1 - slide * 1.05;
    this.#drawFryAt({ x: head.x + tip.x * out, y: head.y + tip.y * out, turn: head.roll + side * (0.2 - along * 0.25), size: 1.2 });
  }

  #drawCup(cup) {
    const { ink } = this, { x, y, size } = this.#cupAt(cup), up = cup.lift + cup.hover * 7, over = Math.abs(cup.tip);
    ink.save();
    ink.move(x, y);
    ink.scale(size);
    if (up < 60) ink.ellipse(9 + over * 6, 3 - over * 2, CUP.width * (0.6 + over * 0.12) * (1 - up / 140), 15 * (1 - up / 140)).shade(tone(0.5 * (1 - up / 80)));
    ink.move(0, -up);
    if (cup.hover) ink.turn(cup.hover * 0.05);
    if (cup.turn) ink.turn(cup.turn);
    if (cup.tip) {
      ink.move(0, -CUP.height / 2 + over * 21);
      ink.turn(cup.tip * FALLEN);
      ink.move(0, CUP.height / 2);
    }
    drawCup(ink, cup.peek);
    if (cup.tagged > 0.02) {
      ink.move(0, -CUP.height * 0.49);
      ink.turn(-0.09);
      ink.scale(cup.tagged);
      drawTag(ink, cup.tag, cup.tag === 'yours' ? C.flyer : C.dove);
    }
    ink.restore();
  }
}
