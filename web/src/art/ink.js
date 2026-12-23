// Everything on screen is painted on two canvases in step, then printed together by print.js:
//   fill  flat colour, exactly as it should look
//   key   what the ink plate carries, one job per channel:
//         red = solid ink, green = tone (printed as dots), blue = neck sheen
//
// A shape is a run of control points joined by a smooth curve. Points and samples live in shared
// buffers, so painting a frame allocates no arrays.

const MAX_CONTROLS = 96, MAX_SAMPLES = 1400;
const LIGHT_X = -0.55, LIGHT_Y = -0.83; // unit vector towards the light, up and to the left

export const SOLID = '#f00';
/** No ink, which shows the colour underneath. */
export const BLANK = '#000';

/** The key colour that prints as dots covering `amount` (0 to 1) of the paper. */
export const tone = (amount) => `rgb(0,${Math.round(amount * 255)},0)`;

const ROUGH = Float32Array.from({ length: 256 }, () => Math.random() * 2 - 1);

function rough(at) {
  const i = Math.floor(at), f = at - i;
  return ROUGH[i & 255] * (1 - f) + ROUGH[(i + 1) & 255] * f;
}

export class Ink {
  constructor(fill, key) {
    this.fill = fill;
    this.key = key;
    this.boil = 0;          // changes a few times a second, so lines are redrawn like hand animation
    this.x = new Float32Array(MAX_SAMPLES);
    this.y = new Float32Array(MAX_SAMPLES);
    this.n = 0;
    this.closed = false;
    this.cx = new Float32Array(MAX_CONTROLS);
    this.cy = new Float32Array(MAX_CONTROLS);
    this.sharp = new Uint8Array(MAX_CONTROLS);
    this.m = 0;
    this.half = new Float32Array(MAX_SAMPLES);
    this.nx = new Float32Array(MAX_SAMPLES);
    this.ny = new Float32Array(MAX_SAMPLES);
    this.strokes = 0;
  }

  /** Starts a drawing with (x, y) in the top left corner, at `scale` device pixels to one of its own. */
  start(scale, x, y, boil) {
    this.boil = boil;
    this.strokes = 0;
    for (const ctx of [this.fill, this.key]) ctx.setTransform(scale, 0, 0, scale, -x * scale, -y * scale);
  }

  // Both canvases always share one transform and one clip.
  save() { this.fill.save(); this.key.save(); }
  restore() { this.fill.restore(); this.key.restore(); }
  move(x, y) { this.fill.translate(x, y); this.key.translate(x, y); }
  turn(angle) { this.fill.rotate(angle); this.key.rotate(angle); }
  scale(x, y = x) { this.fill.scale(x, y); this.key.scale(x, y); }
  slant(by) { this.fill.transform(1, 0, by, 1, 0, 0); this.key.transform(1, 0, by, 1, 0, 0); }

  begin() { this.m = 0; return this; }

  /** Adds a point the curve passes smoothly through. */
  to(x, y) { return this.#add(x, y, 0); }

  /** Adds a point where the curve turns sharply. */
  corner(x, y) { return this.#add(x, y, 1); }

  #add(x, y, sharp) {
    const i = this.m++;
    this.cx[i] = x;
    this.cy[i] = y;
    this.sharp[i] = sharp;
    return this;
  }

  close(detail = 10) { return this.#sample(true, detail); }
  end(detail = 10) { return this.#sample(false, detail); }

  // Joins the control points with cubic curves. Slopes are weighted by the distance between points,
  // so uneven spacing does not make loops.
  #sample(closed, detail) {
    const { cx, cy, sharp, m, x, y } = this;
    let n = 0;
    for (let i = 0; i < (closed ? m : m - 1); i++) {
      const j = (i + 1) % m;
      const length = Math.hypot(cx[j] - cx[i], cy[j] - cy[i]);
      this.#slope(i, closed);
      const ax = this.sx * length, ay = this.sy * length;
      this.#slope(j, closed);
      const bx = this.sx * length, by = this.sy * length;
      const steps = sharp[i] && sharp[j] ? 1 : detail;
      for (let s = 0; s < steps; s++) {
        const t = s / steps, t2 = t * t, t3 = t2 * t;
        const p = 2 * t3 - 3 * t2 + 1, q = t3 - 2 * t2 + t, r = 3 * t2 - 2 * t3, v = t3 - t2;
        x[n] = p * cx[i] + q * ax + r * cx[j] + v * bx;
        y[n++] = p * cy[i] + q * ay + r * cy[j] + v * by;
      }
    }
    if (!closed) {
      x[n] = cx[m - 1];
      y[n++] = cy[m - 1];
    }
    this.n = n;
    this.closed = closed;
    return this;
  }

  #slope(i, closed) {
    const { cx, cy, sharp, m } = this;
    const a = closed ? (i - 1 + m) % m : Math.max(0, i - 1), b = closed ? (i + 1) % m : Math.min(m - 1, i + 1);
    const span = sharp[i] ? 0 : Math.hypot(cx[i] - cx[a], cy[i] - cy[a]) + Math.hypot(cx[b] - cx[i], cy[b] - cy[i]);
    this.sx = span ? (cx[b] - cx[a]) / span : 0;
    this.sy = span ? (cy[b] - cy[a]) / span : 0;
  }

  /** An ellipse. `round` below 1 pushes it out towards a rounded box. */
  ellipse(x, y, rx, ry, angle = 0, round = 1) {
    const n = Math.min(72, 14 + Math.ceil(rx + ry)), c = Math.cos(angle), s = Math.sin(angle);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, cos = Math.cos(a), sin = Math.sin(a);
      const u = Math.sign(cos) * Math.abs(cos) ** round * rx, v = Math.sign(sin) * Math.abs(sin) ** round * ry;
      this.x[i] = x + u * c - v * s;
      this.y[i] = y + u * s + v * c;
    }
    this.n = n;
    this.closed = true;
    return this;
  }

  trace(ctx) {
    const { x, y, n } = this;
    ctx.beginPath();
    ctx.moveTo(x[0], y[0]);
    for (let i = 1; i < n; i++) ctx.lineTo(x[i], y[i]);
    if (this.closed) ctx.closePath();
  }

  /** Fills the shape with colour and wipes the ink plate under it, or lays `under` on that plate. */
  flat(color, under = BLANK) {
    this.trace(this.fill);
    this.fill.fillStyle = color;
    this.fill.fill();
    this.trace(this.key);
    this.key.fillStyle = under;
    this.key.fill();
    return this;
  }

  /** Lays tone, sheen or solid ink in the shape and leaves its colour alone. */
  shade(under) {
    this.trace(this.key);
    this.key.fillStyle = under;
    this.key.fill();
    return this;
  }

  clip() {
    this.trace(this.fill);
    this.fill.clip();
    this.trace(this.key);
    this.key.clip();
    return this;
  }

  /** A border of `color` outside the shape, so it stays readable over solid ink. */
  halo(width, color) {
    for (const [ctx, style] of [[this.fill, color], [this.key, BLANK]]) {
      this.trace(ctx);
      ctx.lineWidth = width * 2;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = style;
      ctx.stroke();
    }
    return this;
  }

  /**
   * Draws the curve as a brush line. It swells on the side away from the light by `weight`,
   * and thins out over `taper` of its length at both ends when the curve is open.
   */
  line(width, { weight = 0.45, taper = 0.3, style = SOLID } = {}) {
    const { x, y, n, closed, half, nx, ny } = this;
    let turning = 1;
    if (closed) {
      let area = 0;
      for (let i = 0, j = n - 1; i < n; j = i++) area += x[j] * y[i] - x[i] * y[j];
      turning = Math.sign(area) || 1;
    }
    const seed = this.strokes++ * 13.7 + this.boil * 31.3;
    for (let i = 0; i < n; i++) {
      const a = i ? i - 1 : closed ? n - 1 : 0, b = i < n - 1 ? i + 1 : closed ? 0 : n - 1;
      const dx = x[b] - x[a], dy = y[b] - y[a], d = Math.hypot(dx, dy) || 1;
      nx[i] = (dy / d) * turning;
      ny[i] = (-dx / d) * turning;
      let w = width / 2;
      if (closed) w *= 1 - weight * (nx[i] * LIGHT_X + ny[i] * LIGHT_Y);
      else if (taper) w *= Math.sqrt(Math.min(1, i / (n - 1) / taper, (1 - i / (n - 1)) / taper));
      half[i] = w * (1 + 0.13 * rough(i * 0.3 + seed));
    }
    this.#band(this.key, style);
    return this;
  }

  /** Draws the curve as a flat band: `bar` thick where it runs across, `stem` where it runs down. */
  band(stem, bar, ctx = this.key, style = SOLID) {
    const { x, y, n, closed, half, nx, ny } = this;
    for (let i = 0; i < n; i++) {
      const a = i ? i - 1 : closed ? n - 1 : 0, b = i < n - 1 ? i + 1 : closed ? 0 : n - 1;
      const dx = x[b] - x[a], dy = y[b] - y[a], d = Math.hypot(dx, dy) || 1;
      nx[i] = dy / d;
      ny[i] = -dx / d;
      half[i] = Math.hypot(nx[i] * stem, ny[i] * bar) / 2;
    }
    this.#band(ctx, style);
    return this;
  }

  #band(ctx, style) {
    const { x, y, n, closed, half, nx, ny } = this;
    ctx.beginPath();
    ctx.moveTo(x[0] + nx[0] * half[0], y[0] + ny[0] * half[0]);
    for (let i = 1; i < n; i++) ctx.lineTo(x[i] + nx[i] * half[i], y[i] + ny[i] * half[i]);
    if (closed) {
      ctx.closePath();
      ctx.moveTo(x[n - 1] - nx[n - 1] * half[n - 1], y[n - 1] - ny[n - 1] * half[n - 1]);
    } else ctx.lineTo(x[n - 1] - nx[n - 1] * half[n - 1], y[n - 1] - ny[n - 1] * half[n - 1]);
    for (let i = n - 2; i >= 0; i--) ctx.lineTo(x[i] - nx[i] * half[i], y[i] - ny[i] * half[i]);
    ctx.closePath();
    ctx.fillStyle = style;
    ctx.fill();
  }
}
