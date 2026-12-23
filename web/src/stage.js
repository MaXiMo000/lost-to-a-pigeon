import { Ink } from './art/ink.js';
import { createPlate } from './art/plate.js';
import { createPress } from './art/print.js';
import { drawFence, drawStencil } from './art/fence.js';
import { COLOURS } from './art/colours.js';
import { clamp, createTimeline, ease, isCalm, mix } from './motion.js';
import { layOutFlyer, layOutWall } from './layout.js';

const MOST_PRINTED = 4.2e6;  // pixels on screen; the dots are 5 CSS pixels wide, so more cannot be seen
const MOST_PAINTED = 2e6;    // pixels on each plate
const PLATE_UNIT = 1.25;     // plate pixels to a CSS pixel at most; the press sharpens the edges again
const REDRAWS = 8;           // times a second the lines are inked again, like hand animation
const IDLE_FRAME = 1 / 12;   // seconds between frames while nothing moves
const AFTER_POINTER = 0.5;   // seconds of full speed after the pointer moved
const NEARER = 0.4;          // how much faster than the fence a scene in front of it passes, in window heights
const TILTS = [0, 0.012, -0.015, 0.009, -0.01, 0.014, -0.008, 0.011, -0.013]; // how crooked flyers hang, in radians
const AHEAD = { x: 0, y: 0 };

/**
 * The street: a fence full of flyers, and a camera. The camera sees the whole wall, or one flyer filling
 * the window, or the scene in front of the fence below that flyer.
 */
export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.ink = new Ink(createPlate(), createPlate());
    this.timeline = createTimeline();
    this.walls = [];     // for each place on the wall its flyers, the last one on top
    this.scene = null;   // what is below the flyer the camera is at
    this.at = 0;         // the flyer the camera is at, or came from
    this.near = 0;       // 0 sees the whole wall, 1 only that flyer
    this.down = 0;       // 0 is at the flyer, 1 at the scene
    this.moves = {};     // the latest move of each part of the camera
    this.trip = null;    // the latest run of moves
    this.time = 0;       // seconds, which stop while the page is hidden
    this.waited = 0;
    this.pointer = null;
    this.pointedAt = -1;
    this.eye = { x: 0, y: 0 };
    this.view = { x: 0, y: 0, size: 1 };
    this.whenSized = () => {};

    this.#press();
    canvas.addEventListener('webglcontextlost', (event) => { event.preventDefault(); this.print = null; });
    canvas.addEventListener('webglcontextrestored', () => this.#press());
    addEventListener('pointermove', (event) => this.#point(event), { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { this.pointer = null; });
  }

  #press() { this.print = createPress(this.canvas, this.ink.fill.canvas, this.ink.key.canvas, COLOURS); }

  #point(event) {
    this.pointer = event.pointerType === 'mouse' ? { x: event.clientX, y: event.clientY } : null;
    this.pointedAt = this.time;
  }

  /** The flyer on top at the camera's place. */
  get poster() { return this.walls[this.at].at(-1); }

  /** Hangs one flyer at each place on the wall. */
  hang(posters) { this.walls = posters.map((poster) => [poster]); }

  /** Starts drawing, once there are flyers to draw. */
  run() {
    this.#size();
    new ResizeObserver(() => this.#size()).observe(this.canvas);
    let last = performance.now();
    const frame = (now) => {
      requestAnimationFrame(frame);
      const seconds = clamp((now - last) / 1000, 0, 0.1);
      last = now;
      this.time += seconds;
      this.waited += seconds;
      this.timeline.tick(this.time * 1000);
      if (this.ratio !== devicePixelRatio) this.#size(); // moved to another screen
      if (!this.#lively() && this.waited < IDLE_FRAME) return;
      this.#update(this.waited);
      this.waited = 0;
      this.#draw();
    };
    requestAnimationFrame(frame);
  }

  #size() {
    const { canvas, ink } = this, w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || (w === this.L?.w && h === this.L.h && this.ratio === devicePixelRatio)) return;
    this.ratio = devicePixelRatio;
    this.unit = Math.min(this.ratio, 2, Math.sqrt(MOST_PRINTED / (w * h)));
    this.plateUnit = Math.min(this.unit, PLATE_UNIT, Math.sqrt(MOST_PAINTED / (w * h)));
    for (const [c, unit] of [[canvas, this.unit], [ink.fill.canvas, this.plateUnit], [ink.key.canvas, this.plateUnit]]) {
      c.width = Math.round(w * unit);
      c.height = Math.round(h * unit);
    }
    this.L = layOutFlyer(w, h);
    this.wall = layOutWall(w, h, this.walls.length);
    this.pitch = clamp(w / 268, 4.1, 5.5);
    this.rough = clamp(w / 1250, 0.5, 1);
    this.scene?.layOut(this.L);
    this.whenSized();
    this.#draw();
  }

  /** Sets up what is below the flyer the camera is at. */
  setScene(scene) {
    this.scene = scene;
    scene.layOut(this.L);
  }

  #lively() {
    if (this.timeline.busy || this.time - this.pointedAt < AFTER_POINTER) return true;
    if (this.down > 0.5) return this.scene.moving || this.poster.moving;
    return this.near === 1 ? this.poster.moving : this.walls.some((posters) => posters.at(-1).moving);
  }

  // Where the pointer is from a point on the wall, each way -1 to 1. Without one, eyes look at you.
  #eyeFrom(x, y) {
    const { pointer, view, L, eye } = this;
    if (!pointer) return AHEAD;
    eye.x = clamp((pointer.x - (x - view.x) / view.size) / (L.w * 0.32), -1, 1);
    eye.y = clamp((pointer.y - (y - view.y) / view.size) / (L.h * 0.45), -1, 1);
    return eye;
  }

  #update(seconds) {
    const { L, time, scene } = this, { spots } = this.wall;
    this.walls.forEach((posters, i) => {
      if (this.near === 1 && i !== this.at) return;
      for (const poster of posters) {
        const at = poster.face.eyeAt(L);
        poster.update(seconds, this.#eyeFrom(spots[i].x + at.x * spots[i].scale, spots[i].y + at.y * spots[i].scale), time);
      }
    });
    if (!scene || !this.down) return;
    const at = scene.eyeAt(), { x, y, scale } = spots[this.at];
    scene.update(seconds, this.#eyeFrom(x + at.x * scale, y + (scene.L.drop + at.y) * scale));
  }

  #draw() {
    if (!this.print) return;
    const { ink, L, view, near, down, time, scene } = this, { spots, sign, clear } = this.wall, spot = spots[this.at], fence = spots[0].scale;
    view.size = mix(1, spot.scale, near);
    view.x = spot.x * near;
    view.y = spot.y * near + (scene ? down * scene.L.drop * spot.scale : 0);

    const redraw = isCalm() ? 0 : (Math.floor(time * REDRAWS) * 0.137) % 1;
    ink.start(this.plateUnit / view.size, view.x, view.y, redraw);
    ink.save();
    ink.scale(fence);
    drawFence(ink, { left: view.x / fence, top: view.y / fence, right: (view.x + L.w * view.size) / fence, foot: (view.y + L.h * view.size) / fence }, L.w / 2, L.board, near < 1 ? clear : null);
    ink.restore();
    if (near < 1) drawStencil(ink, sign);

    this.walls.forEach((posters, i) => {
      if (near === 1 && i !== this.at) return;
      const crooked = TILTS[i % TILTS.length] * (i === this.at ? 1 - near : 1), above = spots[i].y / spots[i].scale + L.h * 1.3;
      this.#onto(spots[i], crooked, () => { for (const poster of posters) poster.draw(ink, L, time, above, down * (scene?.L.drop ?? 0) < L.cut); });
    });
    if (near === 1) {
      this.#onto(spot, 0, () => {
        if (scene && down) {
          ink.move(0, scene.L.drop);
          scene.draw((1 - down) * NEARER * L.h);
          ink.move(0, -scene.L.drop);
        }
        for (const poster of this.walls[this.at]) poster.drawFalling(ink, L);
      });
    }

    const drift = isCalm() ? 0 : time * 0.45, sheen = drift + (this.pointer ? (this.pointer.x / L.w) * 5 : 0) + down * 4;
    this.print({ unit: this.unit, pitch: this.pitch, boil: redraw, sheen, rough: this.rough * mix(0.72, 1, near) });
  }

  // Draws in the units of a flyer that fills the window, at its place on the wall.
  #onto(spot, turn, draw) {
    const { ink, L } = this;
    ink.save();
    ink.move(spot.x, spot.y);
    ink.scale(spot.scale);
    if (turn) {
      ink.move(L.w / 2, L.h / 2);
      ink.turn(turn);
      ink.move(-L.w / 2, -L.h / 2);
    }
    draw();
    ink.restore();
  }

  // Moves one part of the camera. A new move takes over from one that is still under way.
  #glide(part, to, ms) {
    const from = this[part], move = this.moves[part] = {};
    return this.timeline.tween(ms, (t) => { if (this.moves[part] === move) this[part] = mix(from, to, t); });
  }

  // Makes some camera moves one after the other, until the camera is sent somewhere else.
  async #ride(...moves) {
    const trip = this.trip = {};
    for (const move of moves) if (this.trip === trip) await move();
  }

  /** Goes to a flyer until it fills the window. */
  goTo(i, ms = 800) {
    return this.#ride(
      () => this.down && this.lookDown(0, 500),
      () => this.near && i !== this.at && this.#glide('near', 0, ms),
      () => {
        this.at = i;
        return this.#glide('near', 1, ms);
      },
    );
  }

  /** Steps back until the whole wall is in view. */
  stepBack(ms = 900) {
    return this.#ride(() => this.down && this.lookDown(0, 500), () => this.#glide('near', 0, ms));
  }

  /** Moves between the flyer, 0, and the scene below it, 1. */
  lookDown(to, ms = 950) { return this.#glide('down', to, ms); }

  /** Slaps a flyer onto the fence. */
  async land(poster) {
    await this.timeline.tween(430, (t) => { poster.land = t; }, ease.in);
    poster.face.animal?.bounce?.(-2.4);
  }

  /** Slaps a new flyer over the one at a place on the wall. */
  async paste(poster, i = this.at) {
    const posters = this.walls[i];
    poster.land = 0;
    posters.push(poster);
    await this.land(poster);
    posters.splice(0, posters.indexOf(poster));
  }
}
