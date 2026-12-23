import { Blink, Spring, between, clamp, isCalm, mix } from '../../motion.js';
import { Pigeon, beakOffset, headRest, restingPose } from './art.js';

// How each part of him moves: hertz, then damping. Pigeons snap their heads and hold them still, and
// the rest of him follows with a wobble.
const PARTS = {
  fat: [2.3, 0.2], puff: [3, 0.55], lean: [4, 0.75], squash: [4.6, 0.26], flap: [4, 0.4],
  x: [6.5, 0.82], y: [6.5, 0.82], yaw: [7.5, 0.9], roll: [7, 0.8],
  beak: [10, 0.9], lid: [7, 0.9], brow: [6, 0.9], gazeX: [9, 1], gazeY: [9, 1], pupil: [4, 0.8],
};

const HEAD = ['x', 'y', 'yaw', 'roll'], BODY = Object.keys(PARTS).filter((name) => !HEAD.includes(name));

const MOODS = {
  bored: { lid: 0.27, brow: 0, puff: 0, pupil: 1 },
  watching: { lid: 0.13, brow: 0, puff: 0.1, pupil: 1.14 },
  smug: { lid: 0.44, brow: -0.2, puff: 0.7, pupil: 1 },
  cross: { lid: 0.31, brow: 0.95, puff: 1, pupil: 0.8 },
  startled: { lid: -0.02, brow: -0.2, puff: 0.5, pupil: 0.62 },
  asleep: { lid: 0.7, brow: 0, puff: 1, pupil: 1 },
};

/** One living pigeon: a pose that breathes, blinks, looks about, and does as it is told in between. */
export class Bird {
  constructor(ink, { fat = 0, side = 1 } = {}) {
    this.artist = new Pigeon(ink);
    this.pose = restingPose();
    this.bust = { top: 0, chest: 0, wide: 0, foot: 0 };
    this.parts = {};
    for (const [name, [hertz, damping]] of Object.entries(PARTS)) this.parts[name] = new Spring(0, hertz, damping);
    this.side = side;       // which eye he looks at you with
    this.busy = false;      // told what to do with his head
    this.asleep = false;
    this.watched = null;    // a point he keeps an eye on, in his own units
    this.setMood('bored');
    this.start({ fat, squash: 1, yaw: side * 1.3, y: headRest(fat), lid: MOODS.bored.lid, pupil: 1 });
    this.pose.fat = fat;
    this.blink = new Blink();
    this.lookAgain = 1.2;  // seconds until he looks somewhere else
    this.breath = 0;
    this.nudge = { x: 0, y: 0, roll: 0 };
    this.headOn = false;
    this.#measure();
  }

  // How high and low he reaches and where his chest is clear for words, which all change as he gets fat.
  #measure() {
    const { fat } = this.pose;
    this.bust.top = headRest(fat) - 78;
    this.bust.chest = -214 - 70 * fat;
    this.bust.wide = 184 + 260 * fat;
    this.bust.foot = -56 + 8 * fat;
  }

  /** Puts parts straight where they should be, without moving there. */
  start(values) {
    for (const [name, value] of Object.entries(values)) {
      this.parts[name].value = this.parts[name].target = value;
      this.parts[name].speed = 0;
    }
  }

  set(values) {
    for (const [name, value] of Object.entries(values)) this.parts[name].target = value;
  }

  setMood(name) { this.set(MOODS[name]); }

  get fat() { return this.parts.fat.target; }

  /** Fast enough that every frame counts. */
  get moving() {
    const { x, y, yaw, fat, squash, gazeX } = this.parts;
    return Math.abs(x.speed) + Math.abs(y.speed) > 24 || Math.abs(yaw.speed) > 0.5 || Math.abs(fat.speed) + Math.abs(squash.speed) > 0.05 || Math.abs(gazeX.speed) > 0.4;
  }

  /** Keeps an eye on a point, or on nothing in particular. */
  watch(point) { this.watched = point; }

  /** Moves the tip of his beak to a point, coming at it from `side`. */
  reach(x, y, side, roll, values) {
    const yaw = side * 1.35, tip = beakOffset(yaw, side * roll);
    this.busy = true;
    this.side = side;
    this.set({ x: x - tip.x, y: y - tip.y, yaw, roll: side * roll, lean: clamp(x * 0.14, -34, 34), ...values });
  }

  /** Lets him do as he likes again. */
  relax() {
    this.busy = false;
    this.set({ beak: 0, lean: 0 });
    this.#settle();
  }

  /** Lets his head sink between his shoulders. */
  sleep() {
    const { side } = this;
    this.asleep = this.busy = true;
    this.watch(null);
    this.setMood('asleep');
    this.set({ x: side * 20, y: headRest(this.fat) + 96, yaw: side * 1.2, roll: side * 0.3, lean: 0, beak: 0 });
  }

  /** Brings him to with a start. */
  wake() {
    this.asleep = false;
    this.setMood('startled');
    this.relax();
    this.bounce(-2.4);
  }

  bounce(squash) { this.parts.squash.speed += squash; }

  #settle() {
    const { nudge, side, watched } = this, rest = headRest(this.fat);
    if (watched) {
      // He turns side on to look, because his eyes are on the sides of his head.
      const across = clamp(watched.x / 300, -1, 1);
      if (Math.abs(across) > 0.12) this.side = Math.sign(across);
      const down = clamp((watched.y - rest) / 460);
      this.set({ x: across * 34, y: rest + down * 26, yaw: this.side * mix(0.75, 1.2, Math.abs(across)), roll: this.side * down * 0.42, gazeX: across * 0.7, gazeY: down * 0.9 });
    } else this.set({ x: nudge.x, y: rest + nudge.y, yaw: this.headOn ? side * 0.12 : side * 1.3, roll: nudge.roll });
  }

  #lookAbout() {
    const chance = Math.random();
    this.headOn = chance < 0.16;
    this.lookAgain = this.headOn ? between(0.7, 1.3) : between(0.7, 2.6);
    if (chance > 0.72) this.side = -this.side;
    this.nudge.x = between(-16, 16);
    this.nudge.y = between(-12, 14);
    this.nudge.roll = between(-0.09, 0.09);
  }

  /** Moves him on by some seconds. `eye` is where the pointer is from him, each way -1 to 1. */
  update(seconds, eye) {
    if (!this.busy) {
      this.lookAgain -= seconds;
      if (this.lookAgain < 0 && !isCalm()) this.#lookAbout();
      if (!this.watched) this.set({ gazeX: eye.x, gazeY: eye.y });
      this.#settle();
    }
    const { pose, parts } = this;
    for (const name in parts) parts[name].step(seconds);
    for (const name of BODY) pose[name] = parts[name].value;
    for (const name of HEAD) pose.head[name] = parts[name].value;
    this.breath += seconds * (this.asleep ? 1.3 : 1.9);
    pose.breathe = isCalm() ? 0 : Math.sin(this.breath) * (this.asleep ? 3 : 1);
    this.blink.update(seconds);
    pose.blink = this.asleep ? 0.6 : this.blink.shut; // his lids meet halfway
    this.#measure();
  }

  /** Paints him down to his chest on a flyer, with a border of paper around him. */
  draw(paper) {
    const { artist, pose } = this;
    artist.halo(pose, 9, paper);
    artist.drawBody(pose, { feet: false, down: false });
    artist.drawHead(pose);
  }

  /** Paints him in two goes, for things that stand between his body and his head. */
  drawBody() { this.artist.drawBody(this.pose); }
  drawHead() { this.artist.drawHead(this.pose); }
}
