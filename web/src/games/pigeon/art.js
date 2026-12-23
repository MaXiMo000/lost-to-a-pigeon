import { BLANK, SOLID, tone } from '../../art/ink.js';
import { COLOURS as C } from '../../art/colours.js';
import { clamp, mix } from '../../motion.js';

// The pigeon is a body, a neck that stretches to wherever the head goes, and a head that turns.
// He stands about 600 units tall. (0, 0) is the ground between his feet and y points down.

const R = 62; // radius of his head
const NECK_STEPS = 20;
const NECK_FREE = 6;    // with his head up, slices below this belong to the shoulders and sit under the wings
const EYE_ANGLE = 1.26; // each eye sits this far round the head from the beak
const FAT_RISE = 88;    // how much taller he is when he is as fat as he gets
const LEAN = 1 / 400;   // how far a lean moves him sideways for every unit off the ground

/** Where the middle of his head rests, given how fat he is. */
export const headRest = (fat) => -522 - FAT_RISE * fat;

/** Where the tip of his beak is from the middle of his head. */
export function beakOffset(yaw, roll) {
  const turn = Math.sin(yaw), u = Math.abs(turn), out = Math.sign(turn) * 1.9 * u * R, down = (0.62 - 0.24 * u) * R;
  return { x: out * Math.cos(roll) - down * Math.sin(roll), y: out * Math.sin(roll) + down * Math.cos(roll) };
}

const sheen = (at) => `rgb(0,0,${Math.round(at * 255)})`;

/** A relaxed pose. `head` is the middle of his head, `yaw` turns it: -1.4 left, 0 at you, 1.4 right. */
export const restingPose = () => ({
  fat: 0, puff: 0, breathe: 0, lean: 0, squash: 1, flap: 0,
  head: { x: 0, y: headRest(0), yaw: 1.3, roll: 0 },
  beak: 0, lid: 0.24, blink: 0, brow: 0, gazeX: 0, gazeY: 0, pupil: 1,
  gulp: -1,
});

/** Draws the pigeon in any pose. */
export class Pigeon {
  constructor(ink) {
    this.ink = ink;
    const { key } = ink;

    this.belly = key.createRadialGradient(-70, -262, 120, -30, -205, 330);
    this.belly.addColorStop(0, tone(0));
    this.belly.addColorStop(0.34, tone(0.02));
    this.belly.addColorStop(0.62, tone(0.24));
    this.belly.addColorStop(1, tone(0.7));

    // Sheen runs from the throat down to the edge of the bib. The number decides where in the
    // green-to-magenta wave a feather is, so neighbours shimmer one after the other.
    this.bib = key.createLinearGradient(0, -104, 0, 104);
    this.bib.addColorStop(0, sheen(0.4));
    this.bib.addColorStop(0.48, sheen(0.62));
    this.bib.addColorStop(1, sheen(1));
    this.throat = Array.from({ length: NECK_STEPS }, (_, i) => sheen(mix(0.62, 0.2, i / (NECK_STEPS - 1))));

    this.skull = key.createRadialGradient(-16, -20, 20, -4, -6, 74);
    this.skull.addColorStop(0, tone(0));
    this.skull.addColorStop(0.55, tone(0.06));
    this.skull.addColorStop(1, tone(0.55));

    this.iris = key.createRadialGradient(0, 0, 6, 0, 0, 25);
    this.iris.addColorStop(0, tone(0));
    this.iris.addColorStop(0.6, tone(0.05));
    this.iris.addColorStop(1, tone(0.5));

    this.neckX = new Float32Array((NECK_STEPS + 1) * 2);
    this.neckY = new Float32Array((NECK_STEPS + 1) * 2);
    this.up = 1; // 1 with his head up, 0 when he bows
    this.g = {};
  }

  // Body measurements for a pose. He gets wider faster than he gets taller.
  #measure({ fat: f, puff: q, breathe: b }) {
    const { g } = this;
    g.sx = 106 + 30 * f + 14 * q;
    g.sy = -392 - FAT_RISE * f - 6 * q - 2.5 * b;
    g.ux = 152 + 62 * f + 22 * q + b;
    g.uy = -320 - 78 * f - 2 * b;
    g.cx = 178 + 116 * f + 18 * q + 3 * b;
    g.cy = -232 - 48 * f;
    g.bx = 178 + 142 * f + 3 * b;
    g.by = -140 - 14 * f;
    g.lx = 140 + 134 * f;
    g.ly = -68 + 4 * f;
    g.ox = 68 + 96 * f;
    g.oy = -36 + 14 * f;
    return g;
  }

  #bodyCurve(g) {
    const { ink } = this;
    ink.begin().to(0, g.sy + 6)
      .to(g.sx * 0.72, g.sy + 18).to(g.ux - 4, g.uy).to(g.cx, g.cy).to(g.bx, g.by).to(g.lx, g.ly).to(g.ox, g.oy)
      .to(0, g.oy + 8)
      .to(-g.ox, g.oy).to(-g.lx, g.ly).to(-g.bx, g.by).to(-g.cx, g.cy).to(-g.ux + 4, g.uy).to(-g.sx * 0.72, g.sy + 18)
      .close(9);
    return ink;
  }

  #wingCurve(g) {
    const { ink } = this;
    ink.begin()
      .corner(g.sx - 1, g.sy + 20)
      .to(g.ux + 6, g.uy - 6)
      .to(g.cx + 20, g.cy)
      .to(g.bx + 26, g.by + 4)
      .to(g.lx + 26, g.ly + 16)
      .corner(g.lx - 16, 2)
      .to(g.lx - 40, g.ly - 6)
      .to(g.bx - 62, g.by - 26)
      .to(g.cx - 66, g.cy - 40)
      .to(g.ux - 52, g.uy - 24)
      .close(9);
    return ink;
  }

  #drawWing(g, side, flap) {
    const { ink } = this;
    ink.save();
    ink.scale(side, 1);
    if (flap) {
      ink.move(g.sx, g.sy + 30);
      ink.turn(-flap * 1.15);
      ink.move(-g.sx, -g.sy - 30);
    }
    this.#wingCurve(g).flat(C.wing, tone(0));
    ink.save();
    ink.clip();
    // Two dark bars, the mark of a street pigeon.
    for (const [drop, wide] of [[-34, 24], [22, 27]]) {
      ink.begin().to(g.cx - 84, g.by - 40 + drop).to((g.cx + g.bx) / 2 - 24, g.by - 6 + drop).to(g.bx + 44, g.by - 18 + drop).end(8).line(wide, { taper: 0 });
    }
    // Shade under the wing's outer edge, on the side away from the light.
    ink.begin().to(g.cx + 40, g.cy - 60).to(g.bx + 40, g.by).to(g.lx + 40, g.ly + 40).to(g.lx - 30, 20).to(g.lx + 2, g.ly - 16).to(g.bx - 2, g.by - 30).close(8)
      .shade(side > 0 ? tone(0.34) : tone(0.12));
    // Long feathers at the tip.
    for (let i = 0; i < 3; i++) {
      ink.begin().to(g.bx - 34 + i * 25, g.by + 52 + i * 3).to(g.lx - 24 + i * 19, g.ly + 6 + i * 4).to(g.lx - 20 + i * 11, 0).end(8).line(4.6, { taper: 0.2 });
    }
    ink.restore();
    // Small feathers over the shoulder.
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 2 + (row > 0); i++) {
        const x = mix(g.ux - 22, g.cx - 34, row / 2) + i * 24 - row * 4, y = g.uy + 34 + row * 34 + i * 7;
        this.#feather(x, y, 10);
      }
    }
    this.#wingCurve(g).line(7.5);
    ink.restore();
  }

  #drawLeg(side, g) {
    const { ink } = this, x = side * (44 + 34 * g.ox / 190);
    const limb = (wide, color, ctx) => {
      ctx.lineCap = ctx.lineJoin = 'round';
      ctx.lineWidth = wide;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(x, g.oy - 6);
      ctx.lineTo(x + side * 3, -6);
      for (const [dx, dy] of [[-30, 7], [2, 15], [33, 5]]) {
        ctx.moveTo(x + side * 3, -6);
        ctx.quadraticCurveTo(x + side * 3 + dx * 0.4, -5, x + side * 3 + dx, dy);
      }
      ctx.stroke();
    };
    limb(23, SOLID, ink.key);
    limb(18, C.feet, ink.fill);
    limb(12, BLANK, ink.key);
    for (const [dx, dy] of [[-30, 7], [2, 15], [33, 5]]) ink.ellipse(x + side * 3 + dx * 1.08, dy + 1, 5, 4).shade(SOLID);
  }

  // Feathers on the chest, sparse and uneven. `clear` leaves room for words.
  #drawDown(g) {
    const { ink } = this;
    for (let row = 0; row < 4; row++) {
      const y = g.cy + 34 + row * 42, wide = (g.bx - 78) * (row === 3 ? 0.62 : 0.86);
      for (let i = 0; i < 4; i++) {
        const u = (i + (row % 2) * 0.5) / 3.6 * 2 - 1;
        if (Math.abs(u) > 1) continue;
        const x = u * wide, dip = 8 * (1 - u * u);
        this.#feather(x, y + dip, 11);
      }
    }
  }

  // The neck runs from his shoulders to the head on one curve, so the head can go anywhere.
  // Both edges are kept, one step at a time: left in the first half of the arrays, right in the second.
  #layNeck(pose, g) {
    const { head, gulp } = pose, { neckX, neckY } = this;
    let by = g.uy + 4;
    const bx = -by * LEAN * pose.lean;
    const hx = head.x - Math.sin(head.roll) * R * 0.5, hy = head.y + Math.cos(head.roll) * R * 0.5;
    const reach = Math.hypot(hx - bx, hy - by), rise = clamp((by - hy) / reach, -1, 1);
    // Reaching up, the neck spreads into the shoulders. Bowing, it comes forward over the chest,
    // so it starts narrower and heads straight for where the head is going.
    const up = clamp(rise + 0.45);
    by += (1 - up) * 26;
    this.up = up;
    const ax = bx + (hx - bx) * mix(0.42, 0.08, up), ay = by + (hy - by) * mix(0.16, 0.4, up);
    const pull = Math.min(170, reach * 0.42), cx = hx - Math.sin(head.roll) * pull, cy = hy + Math.cos(head.roll) * pull;
    const thin = clamp(1.12 - reach / 1100, 0.78, 1);
    for (let i = 0; i <= NECK_STEPS; i++) {
      const t = i / NECK_STEPS, u = 1 - t;
      const x = u * u * u * bx + 3 * u * u * t * ax + 3 * u * t * t * cx + t * t * t * hx;
      const y = u * u * u * by + 3 * u * u * t * ay + 3 * u * t * t * cy + t * t * t * hy;
      const dx = 3 * (u * u * (ax - bx) + 2 * u * t * (cx - ax) + t * t * (hx - cx)), dy = 3 * (u * u * (ay - by) + 2 * u * t * (cy - ay) + t * t * (hy - cy));
      const d = Math.hypot(dx, dy) || 1;
      let r = (48 + (mix(92, g.ux, up) - 50) * u ** 1.7) * mix(1, thin, Math.min(1, t * 2));
      if (gulp >= 0) r += 24 * Math.exp(-(((t - 1 + gulp) / 0.15) ** 2)) * Math.min(1, (1 - gulp) * 4);
      neckX[i] = x + (dy / d) * r;
      neckY[i] = y - (dx / d) * r;
      neckX[NECK_STEPS + 1 + i] = x - (dy / d) * r;
      neckY[NECK_STEPS + 1 + i] = y + (dx / d) * r;
    }
  }

  // One slice of the neck, its left edge moved out by `left` and its right edge by `right`. The first
  // slice starts at its true width, so its outline grows out of his chest.
  #neckSlice(i, left, right) {
    const { ink, neckX: x, neckY: y } = this, o = NECK_STEPS + 1, j = Math.min(NECK_STEPS, i + 1), from = i ? 1 : 0;
    const push = (a, by) => {
      const b = a < o ? a + o : a - o, dx = x[a] - x[b], dy = y[a] - y[b], d = Math.hypot(dx, dy) || 1;
      ink.corner(x[a] + (dx / d) * by, y[a] + (dy / d) * by);
    };
    ink.begin();
    push(i, left * from);
    push(j, left);
    push(o + j, right);
    push(o + i, right * from);
    return ink.close();
  }

  // The bib of feathers where the neck spreads over his chest. It reaches up over his back too,
  // which only shows when he bows.
  #bibCurve(g) {
    const { ink } = this, wide = g.ux + 4, teeth = 11, drop = 58 + g.sx * 0.26;
    ink.begin().corner(-wide, -130).corner(-wide, -4);
    for (let i = 1; i < teeth * 2; i++) {
      const u = i / (teeth * 2);
      ink.corner(mix(-wide, wide, u), Math.sin(Math.PI * u) ** 0.85 * drop + (i % 2 ? 14 : -8));
    }
    return ink.corner(wide, -4).corner(wide, -130).close(4);
  }

  #drawBib(g) {
    const { ink } = this;
    ink.save();
    this.#bodyCurve(g).clip();
    ink.move(0, g.uy);
    ink.save();
    ink.move(3, 11);
    this.#bibCurve(g).shade(tone(0.5)); // its shadow on the chest
    ink.restore();
    this.#bibCurve(g).flat(C.green, this.bib);
    // The bib takes on the colour of the neck as he bows, because its feathers turn the same way.
    ink.key.globalAlpha = 1 - this.up;
    this.#bibCurve(g).shade(this.throat[0]);
    ink.key.globalAlpha = 1;
    for (let row = 0; row < 3; row++) {
      for (let k = 0; k < 6; k++) {
        const u = (k + 0.5 + (row % 2) * 0.5) / 6.4 * 2 - 1, x = u * g.ux * (0.86 - row * 0.2), y = (1 - u * u) * (24 + g.sx * 0.1) + row * 24 - 10;
        if (Math.abs(u) < 1) this.#feather(x, y, 11);
      }
    }
    ink.restore();
  }

  #feather(x, y, size) {
    this.ink.begin().to(x - size, y - size * 0.35).to(x - size * 0.06, y + size * 0.55).to(x + size, y - size * 0.2).end(6).line(4, { taper: 0.45 });
  }

  // The first slice of the neck in front of his wings. When he bows, all of it is.
  get #free() { return this.up > 0.5 ? NECK_FREE : 0; }

  // Drawn slice by slice from the shoulders up, so a neck that folds over itself overlaps correctly.
  #drawNeck(from, to) {
    const { neckX: x, neckY: y } = this, o = NECK_STEPS + 1;
    for (let i = from; i < to; i++) {
      this.#neckSlice(i, 5.4, 8.2).shade(SOLID);
      this.#neckSlice(i, 0, 0).flat(C.green, this.throat[i]);
      if (i % 3 !== 1 || i < 3 || i > NECK_STEPS - 4) continue;
      for (let k = 0; k < 3; k++) {
        const u = (k + 0.62 + (i % 2) * 0.36) / 3.5;
        if (u < 0.9) this.#feather(mix(x[i - 1], x[o + i - 1], u), mix(y[i - 1], y[o + i - 1], u), 9);
      }
    }
  }

  #skullCurve(turn) {
    return this.ink.ellipse(turn * 3, 0, R * (0.95 + 0.09 * Math.abs(turn)), R, 0, 0.94);
  }

  #drawHead(pose) {
    const { ink } = this, { head } = pose;
    const turn = Math.sin(head.yaw), side = turn < 0 ? -1 : 1, u = Math.abs(turn);
    ink.save();
    ink.move(head.x, head.y);
    ink.turn(head.roll);

    this.#skullCurve(turn).flat(C.slate, this.skull);
    // His outline runs over the top of the head and leaves the throat open to the neck.
    ink.begin();
    for (let i = 0; i <= 12; i++) {
      const a = 2.5 + (i / 12) * 4.42;
      ink.to(turn * 3 + Math.cos(a) * R * (0.95 + 0.09 * u), Math.sin(a) * R);
    }
    ink.end(6).line(7, { taper: 0.12 });

    // The beak hides the far eye when he looks at you head on, so it goes on last then.
    this.#drawBeak(pose, side, u);
    for (const at of [-1, 1]) {
      const facing = Math.cos(head.yaw + at * EYE_ANGLE);
      if (facing > 0.06) this.#drawEye(pose, Math.sin(head.yaw + at * EYE_ANGLE) * R * 0.86, -R * 0.14, Math.sqrt(facing), at);
    }
    ink.restore();
  }

  // Control points run from the side view to the head-on view, so any angle in between works.
  #beakPoint(side, u, open, sx, sy, fx, fy, corner) {
    const angle = open * u, x = mix(fx, sx, u) - 0.8 * u, y = mix(fy, sy, u) - 0.24 * u, c = Math.cos(angle), s = Math.sin(angle);
    const px = side * (x * c - y * s + 0.8 * u) * R, py = (x * s + y * c + 0.24 * u + open * (1 - u) * 0.6) * R;
    if (corner) this.ink.corner(px, py);
    else this.ink.to(px, py);
  }

  #drawBeak({ beak }, side, u) {
    const { ink } = this, up = -beak * 0.34, down = beak * 0.42;
    const point = (open, sx, sy, fx, fy, corner) => this.#beakPoint(side, u, open, sx, sy, fx, fy, corner);
    const lower = () => {
      ink.begin();
      point(down, 0.66, 0.24, -0.15, 0.28, 1);
      point(down, 1.5, 0.28, -0.06, 0.46);
      point(down, 1.7, 0.38, 0, 0.66, 1);
      point(down, 1.28, 0.52, 0.08, 0.48);
      point(down, 0.7, 0.52, 0.15, 0.28, 1);
    };
    const upper = () => {
      ink.begin();
      point(up, 0.7, -0.2, 0, -0.08, 1);
      point(up, 1.26, -0.13, 0.21, 0.06);
      point(up, 1.68, 0.06, 0.15, 0.33);
      point(up, 1.92, 0.42, 0, 0.64, 1);
      point(up, 1.54, 0.28, -0.15, 0.33);
      point(up, 0.62, 0.24, -0.21, 0.06, 1);
    };
    lower();
    ink.close(7).flat(C.lid, tone(0.58));
    lower();
    ink.end(7).line(5, { taper: 0.1 });
    upper();
    ink.close(7).flat(C.lid, tone(0.34));
    upper();
    ink.end(7).line(6, { taper: 0.1 });

    // The white wattle over the beak.
    for (const far of [1, -1]) {
      const x = mix(far * 0.13, far > 0 ? 0.93 : 1.08, u), y = mix(-0.05, far > 0 ? -0.23 : -0.17, u);
      ink.ellipse(side * x * R, (y + up * 0.3 * u) * R, R * mix(0.17, far > 0 ? 0.2 : 0.25, u), R * mix(0.14, far > 0 ? 0.15 : 0.17, u), side * 0.34 * u).flat(C.white).line(4.6);
    }
  }

  #drawEye({ lid, blink, brow, gazeX, gazeY, pupil }, x, y, wide, at) {
    const { ink } = this, ring = R * 0.47, w = Math.max(0.5, wide);
    ink.save();
    ink.move(x, y);
    ink.scale(w, 1);
    ink.ellipse(0, 0, ring, ring).flat(C.white).line(5.4);
    ink.ellipse(0, 0, ring * 0.79, ring * 0.79).flat(C.iris, this.iris).line(3.4);
    const px = clamp(gazeX, -1, 1) * ring * 0.27, py = clamp(gazeY, -1, 1) * ring * 0.27;
    ink.ellipse(px, py, ring * 0.4 * pupil, ring * 0.4 * pupil).flat(C.ink, SOLID);
    ink.ellipse(px - ring * 0.15, py - ring * 0.17, ring * 0.12, ring * 0.12).flat(C.white);

    // Lids: the top one carries his mood, the bottom one is the one that blinks.
    const top = mix(-1.1, 1.1, clamp(lid + blink * (1 - lid) * 0.5)) * ring, low = mix(1.12, -0.1, blink) * ring, tilt = brow * ring * 0.42 * -at;
    ink.save();
    ink.ellipse(0, 0, ring * 1.05, ring * 1.05).clip();
    ink.begin().corner(-ring * 1.4, -ring * 1.4).corner(ring * 1.4, -ring * 1.4).corner(ring * 1.4, top + tilt).to(0, top + ring * 0.1).corner(-ring * 1.4, top - tilt).close(8).flat(C.lid, tone(0.12)).line(7, { weight: 0 });
    if (blink > 0.02) ink.begin().corner(-ring * 1.4, ring * 1.4).corner(-ring * 1.4, low + ring * 0.12).to(0, low).corner(ring * 1.4, low + ring * 0.12).corner(ring * 1.4, ring * 1.4).close(8).flat(C.lid, tone(0.12)).line(7, { weight: 0 });
    ink.restore();
    // The lid's crease runs past the eye, which is what makes him look unimpressed. It sags once the eye is shut.
    const sag = clamp(lid * 2 - 1) * ring * 0.5, end = top + ring * 0.08 - sag;
    ink.begin().to(-ring * 1.2, end - tilt * 1.15).to(0, top + ring * 0.06 + sag * 0.3).to(ring * 1.2, end + tilt * 1.15).end(8).line(7.5, { taper: 0.25 });
    ink.restore();
  }

  /** Clears a border of `color` around him, so he stands out from solid ink behind. */
  halo(pose, width, color) {
    const { ink } = this, g = this.#measure(pose);
    this.#bodyCurve(g).halo(width, color);
    for (const side of [-1, 1]) {
      ink.save();
      ink.scale(side, 1);
      this.#wingCurve(g).halo(width, color);
      ink.restore();
    }
    this.#layNeck(pose, g);
    for (let i = 0; i < NECK_STEPS; i++) this.#neckSlice(i, 0, 0).halo(width, color);
    const turn = Math.sin(pose.head.yaw);
    ink.save();
    ink.move(pose.head.x, pose.head.y);
    ink.turn(pose.head.roll);
    this.#skullCurve(turn).halo(width, color);
    ink.ellipse(turn * R * 1.2, R * 0.12, R * 0.62 * Math.abs(turn) + R * 0.1, R * 0.3, turn * 0.2).halo(width, color);
    ink.restore();
  }

  drawBody(pose, { feet = true, down = true } = {}) {
    const { ink } = this, g = this.#measure(pose), slant = -pose.lean * LEAN;
    this.#layNeck(pose, g);
    ink.save();
    ink.scale(1 / Math.sqrt(pose.squash), pose.squash);
    if (feet) for (const side of [-1, 1]) this.#drawLeg(side, g);
    ink.save();
    ink.slant(slant);
    this.#bodyCurve(g).flat(C.dove);
    ink.save();
    ink.clip();
    ink.key.scale(g.bx / 178, 1);
    ink.key.fillStyle = this.belly;
    ink.key.fillRect(-400, -520, 800, 560);
    ink.restore();
    if (down) this.#drawDown(g);
    this.#drawBib(g);
    this.#bodyCurve(g).line(8.5);
    ink.restore();
    this.#drawNeck(0, this.#free);
    ink.slant(slant);
    for (const side of [-1, 1]) this.#drawWing(g, side, pose.flap);
    ink.restore();
  }

  drawHead(pose) {
    const { ink } = this, g = this.#measure(pose);
    ink.save();
    ink.scale(1 / Math.sqrt(pose.squash), pose.squash);
    this.#layNeck(pose, g);
    this.#drawNeck(this.#free, NECK_STEPS);
    this.#drawHead(pose);
    ink.restore();
  }
}
