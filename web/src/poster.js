import { isCalm } from './motion.js';
import { drawSheet, drawStub, drawTab } from './art/fence.js';

const GRAVITY = 2300; // CSS pixels per second squared, for torn tabs

/** A flyer on the fence: a sheet of paper with a face printed on it, and tabs that tear off. */
export class Poster {
  /**
   * `face` is a Face, or anything with its `moving`, `update`, `draw` and `eyeAt`. The flyer of an open game
   * also needs its `chestOn`, where the words go. `labels` has one entry per tab, each a list of lines.
   * `across` prints them sideways, for wide tabs.
   */
  constructor({ face, paper, labels, across = false }) {
    Object.assign(this, { face, paper, across });
    this.tabs = labels.map((label) => ({ label, torn: 0, gone: false, fall: null, hover: 0, held: false }));
    this.land = 1;     // 0 is off the fence, 1 is stuck to it
    this.held = false; // under the pointer
    this.lift = 0;
    this.sway = 0;
    this.gust = 0;
  }

  /** The tab under a point across the flyer (0 to 1), or the nearest one that is still there. */
  tabAt(across) {
    const at = across * this.tabs.length - 0.5;
    let best = -1;
    this.tabs.forEach((t, i) => {
      if (!t.gone && (best < 0 || Math.abs(i - at) < Math.abs(best - at))) best = i;
    });
    return best;
  }

  /** Tears a tab off from its left corner to its right one, then lets it drop. */
  async tear(timeline, i) {
    const tab = this.tabs[i];
    await timeline.tween(150, (t) => { tab.torn = t; }, (t) => t * t);
    tab.gone = true;
    if (!isCalm()) tab.fall = { x: 0, y: 0, vx: -60 - Math.random() * 60, vy: 40, turn: -0.55, spin: -1.4 - Math.random() * 1.6, time: 0 };
  }

  /** Shakes the flyer in place, for a game that is not open. */
  flutter(timeline) { return timeline.tween(420, (t) => { this.sway = Math.sin(t * Math.PI * 5) * (1 - t) * 0.022; }, (t) => t); }

  update(seconds, eye, time) {
    this.face.update(seconds, eye, time);
    this.lift += ((this.held ? 1 : 0) - this.lift) * Math.min(1, seconds * 14);
    // A gust runs along the tabs every few seconds.
    this.gust = isCalm() ? 0 : Math.max(0, Math.sin(time * 0.8)) ** 8;
    for (const tab of this.tabs) {
      tab.hover += ((tab.held ? 1 : 0) - tab.hover) * Math.min(1, seconds * 14);
      const { fall } = tab;
      if (!fall) continue;
      fall.time += seconds;
      fall.vy += (GRAVITY - fall.vy * 2.4) * seconds;
      fall.x += (fall.vx + Math.sin(fall.time * 7) * 170) * seconds;
      fall.y += fall.vy * seconds;
      fall.turn += (fall.spin + Math.cos(fall.time * 7) * 2.6) * seconds;
      if (fall.time > 2.2) tab.fall = null;
    }
  }

  /** Fast enough that every frame counts. */
  get moving() {
    return this.face.moving || this.land < 1 || Math.abs((this.held ? 1 : 0) - this.lift) > 0.02 || this.tabs.some((t) => t.fall || Math.abs((t.held ? 1 : 0) - t.hover) > 0.02);
  }

  /** Draws the flyer, which lands from `above`. When only its tabs are in view the rest is skipped. */
  draw(ink, L, time, above, faceInView) {
    const { sheet, cut } = L, up = 1 - this.land, w = sheet.w / this.tabs.length;
    ink.save();
    if (up || this.sway) {
      ink.move(L.w * (0.5 + up * 0.16), -up * above);
      ink.turn(up * 0.3 + this.sway);
      ink.move(-L.w * 0.5, 0);
    }
    drawSheet(ink, sheet, cut, this.paper, this.lift);
    if (faceInView) {
      ink.save();
      ink.begin().corner(sheet.x + 2, sheet.y + 2).corner(sheet.x + sheet.w - 2, sheet.y + 2).corner(sheet.x + sheet.w - 2, cut).corner(sheet.x + 2, cut).close(1).clip();
      this.face.draw(ink, L, this.paper, time);
      ink.restore();
    }
    this.tabs.forEach((tab, i) => {
      ink.save();
      ink.move(sheet.x + i * w, cut);
      if (tab.torn) drawStub(ink, w, this.paper, i);
      if (!tab.gone) {
        if (tab.torn) {
          ink.move(w, 0);
          ink.turn(-0.55 * tab.torn);
          ink.move(-w, 0);
        } else ink.slant(this.gust * 0.1 * Math.sin(time * 9 - i * 0.7) + tab.hover * 0.07);
        this.#printTab(ink, tab, w, L.tabTall + tab.hover * 5);
      }
      ink.restore();
    });
    ink.restore();
  }

  #printTab(ink, tab, w, h) {
    const size = this.tabs.length === 1 ? Math.min(h * 0.5, w * 0.13) : this.across ? Math.min(h * 0.24, w * 0.125) : Math.min(h * 0.2, w * 0.33);
    drawTab(ink, w, h, this.paper, tab.label, size, this.across);
  }

  /** Tabs on their way down, which pass in front of everything. */
  drawFalling(ink, { sheet, cut, tabTall }) {
    const w = sheet.w / this.tabs.length;
    this.tabs.forEach((tab, i) => {
      if (!tab.fall) return;
      ink.save();
      ink.move(sheet.x + (i + 1) * w + tab.fall.x, cut + tab.fall.y);
      ink.turn(tab.fall.turn);
      ink.move(-w, 0);
      this.#printTab(ink, tab, w, tabTall);
      ink.restore();
    });
  }
}
