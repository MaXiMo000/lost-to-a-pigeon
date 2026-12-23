import { make, place, whileHeld } from '../../page.js';
import { createDesk } from '../box/desk.js';
import { padAt, wordsAt } from './layout.js';
import { ASK } from './lines.js';

const KEYS = [' ', 'Enter'];

/** The player's side of Ronan's box: the desk of every game, a pad, and a way to turn off the sound. */
export function createPadDesk(root, table, sound) {
  const pad = make('button', { type: 'button', className: 'pad' }), mute = make('button', { type: 'button', className: 'mute', textContent: ASK.mute });
  let pressed = null, tapping = null; // what waits for the pad, and what ends the listening for taps

  const desk = createDesk(root, table, {
    wordsAt,
    also(L) {
      place(pad, padAt(L));
      place(mute, { x: Math.max(12, L.w / 2 - L.front), y: L.strip + 12 });
    },
  });
  root.append(pad, mute);

  function label(text, ready) {
    pad.textContent = table.pad.label = text;
    pad.setAttribute('aria-disabled', String(!ready));
  }

  label('', false);
  whileHeld(pad, (held) => { table.pad.held = held && pressed ? 1 : 0; });
  pad.addEventListener('click', () => {
    if (!pressed) return;
    const go = pressed;
    pressed = null;
    table.pad.held = 0;
    sound.wake();
    label(ASK.tap, false);
    go();
  });
  mute.addEventListener('click', () => {
    sound.turn(!sound.on);
    mute.textContent = sound.on ? ASK.mute : ASK.unmute;
  });

  return {
    ...desk,

    /** Waits until the player presses the pad, which says `text`. */
    press(text) {
      label(text, true);
      return new Promise((done) => { pressed = done; });
    },

    /** Calls `onTap(time)` for every tap, anywhere on the box or with a key, on the clock that events use. */
    listen(onTap) {
      tapping?.abort();
      tapping = new AbortController();
      const { signal } = tapping, isMute = (event) => mute.contains(event.target);
      root.addEventListener('pointerdown', (event) => { if (!isMute(event)) onTap(event.timeStamp); }, { signal });
      root.addEventListener('keydown', (event) => {
        if (!KEYS.includes(event.key) || isMute(event)) return;
        event.preventDefault();
        if (!event.repeat) onTap(event.timeStamp);
      }, { signal });
      root.addEventListener('keyup', (event) => { if (KEYS.includes(event.key) && !isMute(event)) event.preventDefault(); }, { signal });
      // Screen readers press buttons without a pointer or a key.
      pad.addEventListener('click', (event) => { if (!event.detail) onTap(event.timeStamp); }, { signal });
    },

    deafen() { tapping?.abort(); },
  };
}
