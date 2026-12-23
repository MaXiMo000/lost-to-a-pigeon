// What a round is and how it is judged. The page and the server share this, but only the server's answer counts.
// Times are in milliseconds from the first beat, and gaps are the time between one tap and the next.

export const BEATS = 25;    // in a round, as in the study
export const PRACTICE = 5;  // of those, the first ones, which do not count
export const COUNTED = BEATS - PRACTICE;
export const MOST_TAPS = 30; // that the page sends; more than this is no beat at all
const OFF_SPEED = 0.02;     // how far the average gap may be from the beat's, as a share of it

/**
 * The three rounds. `hers` is how much Ronan's gaps varied at that speed, and `people` the average of the ten
 * people in the study: standard deviations, worked out in milliseconds from the beats a minute in its text.
 */
export const ROUNDS = [
  { bpm: 112, hers: 17, people: 29 },
  { bpm: 120, hers: 15, people: 26 },
  { bpm: 128, hers: 11, people: 28 },
];

export const gapOf = (bpm) => 60_000 / bpm;

/** The taps that count: those nearest to a beat after the practice. */
export const counted = (taps, gap) => taps.filter((tap) => {
  const beat = Math.round(tap / gap);
  return beat >= PRACTICE && beat < BEATS;
});

/**
 * How a round went: `spread`, how much the gaps varied, or why there is none: beats `missed` and taps too many
 * (`extra`), or `offSpeed` when the taps drifted away from the beat. A tie goes to the player.
 */
export function judge(taps, { bpm, hers }) {
  const gap = gapOf(bpm), kept = counted(taps, gap), beats = new Set(kept.map((tap) => Math.round(tap / gap)));
  const missed = COUNTED - beats.size, extra = kept.length - beats.size;
  if (missed || extra) return { missed, extra, won: false };
  const gaps = kept.slice(1).map((tap, i) => tap - kept[i]), mean = gaps.reduce((sum, g) => sum + g, 0) / gaps.length;
  if (Math.abs(mean / gap - 1) > OFF_SPEED) return { offSpeed: true, won: false };
  const spread = Math.round(Math.sqrt(gaps.reduce((sum, g) => sum + (g - mean) ** 2, 0) / (gaps.length - 1)));
  return { spread, won: spread <= hers };
}
