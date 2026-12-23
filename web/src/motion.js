// How things move: springs for the animals, timed tweens for everything that happens to the props.

const STEP = 1 / 240; // seconds; small enough for the stiffest spring

const calm = matchMedia('(prefers-reduced-motion: reduce)');

/** True when the visitor asked their device for less motion. */
export const isCalm = () => calm.matches;

export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const between = (lo, hi) => lo + Math.random() * (hi - lo);

export const ease = {
  in: (t) => t * t,
  out: (t) => 1 - (1 - t) ** 3,
  inOut: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2),
  /** Goes a little too far, then settles. */
  over: (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2,
};

/** A value that is pulled towards its target. Damping under 1 lets it wobble. */
export class Spring {
  constructor(value, hertz, damping) {
    const w = 2 * Math.PI * hertz;
    this.value = this.target = value;
    this.speed = 0;
    this.pull = w * w;
    this.drag = 2 * damping * w;
  }

  step(seconds) {
    for (let left = seconds; left > 1e-6; left -= STEP) {
      const h = Math.min(left, STEP);
      this.speed += ((this.target - this.value) * this.pull - this.speed * this.drag) * h;
      this.value += this.speed * h;
    }
  }
}

/** Shuts an eye for a moment every few seconds. `shut` goes from 0 to 1 and back. */
export class Blink {
  constructor() {
    this.left = between(1, 3);
    this.shut = 0;
  }

  update(seconds) {
    this.left -= seconds;
    if (this.left < -0.16) this.left = between(1.4, 5);
    this.shut = Math.max(0, 1 - Math.abs(this.left + 0.08) / 0.08);
  }
}

/** Runs tweens on the stage's own clock, so they stop with it when the tab is hidden. */
export function createTimeline() {
  const running = new Set();
  let now = 0;

  const run = (ms, draw, curve) => new Promise((done) => running.add({ from: now, ms: Math.max(1, ms), draw, curve, done }));

  return {
    get busy() { return running.size > 0; },

    tick(time) {
      now = time;
      for (const t of running) {
        const at = clamp((now - t.from) / t.ms);
        t.draw?.(t.curve(at));
        if (at === 1) {
          running.delete(t);
          t.done();
        }
      }
    },

    /** Calls draw with 0 to 1 over `ms`. With reduced motion it jumps to the end. */
    tween: (ms, draw, curve = ease.inOut) => run(isCalm() ? 1 : ms, draw, curve),

    wait: (ms) => run(ms, null, ease.in),
  };
}
