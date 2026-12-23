const LEAD = 0.7;     // seconds between asking for a beat and its first sound
const PATIENCE = 900; // ms for the sound to start before the beat goes on without it
const VOLUME = 0.8;
const READINGS = 6;   // of the sound clock before a beat

const pause = (ms) => new Promise((done) => setTimeout(done, ms));

// A dry snare hit: a burst of noise over a short, low knock.
function drum(context) {
  const { sampleRate } = context, hit = context.createBuffer(1, Math.round(sampleRate * 0.18), sampleRate), wave = hit.getChannelData(0);
  let last = 0;
  for (let i = 0; i < wave.length; i++) {
    const t = i / sampleRate, noise = Math.random() * 2 - 1;
    wave[i] = (noise - last * 0.6) * 0.42 * Math.exp(-t / 0.036) + Math.sin(2 * Math.PI * (185 * t + 1.1 * (1 - Math.exp(-t / 0.012)))) * 0.5 * Math.exp(-t / 0.03);
    last = noise;
  }
  return hit;
}

// When the sound clock was at 0, on the clock that events use. A browser that is busy can be late to move the
// sound clock on, but never early, so the smallest of a few readings is the right one.
async function zeroOf(context) {
  let zero = Infinity;
  for (let i = 0; i < READINGS; i++) {
    if (i) await pause(15);
    zero = Math.min(zero, performance.now() - context.currentTime * 1000);
  }
  return zero;
}

/** The beat you hear. It can be turned off, and a browser without sound still keeps the time. */
export function createSound() {
  let context = null, volume, hit, on = true;
  const playing = new Set();

  const isRunning = () => context?.state === 'running';

  function stop() {
    for (const source of playing) source.stop();
    playing.clear();
  }

  return {
    get on() { return on; },

    /** How late this device says that it plays sound, in ms. Not all of them say, and some are wrong. */
    get delay() { return on && isRunning() ? (context.outputLatency || 0) * 1000 : 0; },

    /** Has to be called while a click is handled. Browsers do not play anything before that. */
    wake() {
      if (!context && globalThis.AudioContext) {
        if (navigator.audioSession) navigator.audioSession.type = 'playback'; // or a phone that is set to silent plays nothing
        context = new AudioContext({ latencyHint: 'interactive' });
        volume = context.createGain();
        volume.gain.value = on ? VOLUME : 0;
        volume.connect(context.destination);
        hit = drum(context);
      }
      context?.resume().catch(() => {});
    },

    turn(to) {
      on = to;
      if (volume) volume.gain.value = on ? VOLUME : 0;
    },

    /**
     * Plays `beats` beats, `gap` ms apart. Returns when the first one is, on the clock that events use. All of
     * them are set in advance on the sound card's own clock, so a busy page cannot make them uneven.
     */
    async play(gap, beats) {
      for (const until = performance.now() + PATIENCE; context && !isRunning() && performance.now() < until;) await pause(20);
      stop();
      let first = performance.now() + LEAD * 1000;
      if (isRunning()) {
        const zero = await zeroOf(context);
        if (!context) return first; // the player left
        first = performance.now() + LEAD * 1000;
        for (let i = 0; i < beats; i++) {
          const source = new AudioBufferSourceNode(context, { buffer: hit });
          source.connect(volume);
          source.start((first - zero + i * gap) / 1000);
          source.onended = () => playing.delete(source);
          playing.add(source);
        }
      }
      return first;
    },

    stop,

    /** True when the device took the sound away, for a call or another app. */
    get cut() { return on && playing.size > 0 && !isRunning(); },

    close() {
      stop();
      context?.close();
      context = volume = null;
    },
  };
}
