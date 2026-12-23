import { startMatch } from '../../api.js';
import { clamp } from '../../motion.js';
import { createReferee } from '../box/referee.js';
import { BEATS, MOST_TAPS, PRACTICE, ROUNDS, counted, gapOf } from './beat.js';
import { createPadDesk } from './desk.js';
import { ASK, SAY, outcome } from './lines.js';
import { createSound } from './sound.js';
import { Table } from './table.js';

const WARM_UP = { bpm: 96, beats: 12, settle: 3, enough: 6 }; // the study warmed up at this speed too
const EARLIEST = -150;     // ms a tap can be ahead of its beat. The rest of the gap is for sound that comes late
const UNEVEN = 70;         // ms that taps may be apart before the warm-up says nothing about the sound
const LONGEST_LAG = 450;   // ms
const BREATHER = 1500;     // ms after a round in which a last tap does not start the next one

const middle = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

/** How late the player's taps are, from a warm-up, or null when they were not on the beat. */
function delayOf(taps, { bpm, settle, enough }) {
  const gap = gapOf(bpm), late = taps.filter((tap) => tap > (settle - 0.5) * gap).map((tap) => ((((tap - EARLIEST) % gap) + gap) % gap) + EARLIEST);
  if (late.length < enough) return null;
  const usual = middle(late);
  return middle(late.map((ms) => Math.abs(ms - usual))) > UNEVEN ? null : usual;
}

/**
 * Plays a match at Ronan's box and returns the rounds won, as `score`, its share link and the `results` of the
 * rounds. It returns null when the match was lost on the way. `live` wraps everything that is waited for, and
 * never answers once the player has left.
 */
export async function playMatch({ stage, root, live }) {
  const sound = createSound(), table = new Table(stage.ink, stage.timeline);
  stage.setScene(table);
  const desk = createPadDesk(root, table, sound), { insist, officiate } = createReferee({ live, desk, table, asleep: SAY.asleep });
  let delay = null, tunedWithSound = true; // how late taps are here, in ms, and whether that was with sound

  const cutOff = () => { if (document.hidden || sound.cut) table.stopBeat(); };
  document.addEventListener('visibilitychange', cutOff);

  function leave() {
    document.removeEventListener('visibilitychange', cutOff);
    desk.deafen();
    sound.close();
  }
  table.leave = leave;

  // Plays a beat and returns when the taps came, counted from the first one, or null when it was cut off. Her
  // head goes down when the sound is heard, which can be later than when it is played.
  async function tapAlong({ bpm, beats }, { onTap, onBeat } = {}) {
    const gap = gapOf(bpm), taps = [], start = await live(sound.play(gap, beats)), lag = clamp(delay ?? sound.delay, 0, LONGEST_LAG);
    desk.listen((time) => {
      taps.push(time - start);
      table.tapped();
      onTap?.(taps);
    });
    const whole = await live(table.keepBeat({ start: start + lag, gap, beats, onBeat(i) { cutOff(); onBeat?.(i); } }));
    desk.deafen();
    sound.stop();
    return whole ? taps : null;
  }

  async function warmUp(why) {
    table.feed(null);
    delay = null;
    for (let said = why; delay === null; said = SAY.notYet) {
      desk.say(said, ASK.ready);
      await live(desk.press(ASK.warmUp));
      desk.say(SAY.tuning, ASK.listen);
      tunedWithSound = sound.on;
      const taps = await tapAlong(WARM_UP);
      delay = taps && delayOf(taps, WARM_UP);
      if (delay === null) await live(stage.timeline.wait(BREATHER / 2));
    }
  }

  // `said` is on the box when it starts: the rules, or how the round before it went.
  async function playRound(match, round, said) {
    const rules = ROUNDS[round];
    let taps = null, label = `Round ${round + 1}`;
    while (!taps) {
      desk.say(said, ASK.ready);
      await live(desk.press(label));
      if (sound.on !== tunedWithSound) {
        await warmUp(SAY.retune);
        said = SAY.rules;
        continue;
      }
      table.feed(rules);
      desk.say(`${SAY.speed(round)} ${SAY.practice}`, ASK.listen);
      taps = await tapAlong({ ...rules, beats: BEATS }, {
        onTap: (all) => table.mark(all.map((tap) => tap - delay)),
        onBeat: (i) => { if (i === PRACTICE - 1) desk.say(SAY.counts, ASK.listen); },
      });
      said = SAY.stopped;
      label = ASK.again;
    }
    desk.say(SAY.checking);
    const sent = counted(taps.map((tap) => Math.max(0, Math.round(tap - delay))), gapOf(rules.bpm)).slice(0, MOST_TAPS);
    const result = await insist(() => match.move({ taps: sent }));
    if (result.won) table.yours++;
    else table.hers++;
    const went = outcome(result, rules);
    desk.say(went);
    desk.score(`Rounds for you: ${table.yours}. Rounds for her: ${table.hers}.`);
    await live(stage.timeline.wait(round === ROUNDS.length - 1 ? BREATHER * 2 : BREATHER));
    return { result, went };
  }

  const match = await officiate(async () => {
    const [started] = await Promise.all([insist(() => startMatch('sea-lion')), live(stage.lookDown(1)).then(() => desk.say(SAY.wait))]);
    await warmUp(SAY.warmUp);
    const results = [];
    let said = SAY.rules;
    for (let round = 0; round < ROUNDS.length; round++) {
      if (round) stage.poster.tear(stage.timeline, stage.poster.tabAt(0.5));
      const { result, went } = await playRound(started, round, said);
      results.push(result);
      said = went;
    }
    desk.close();
    const { score, link } = results.at(-1);
    return { score, link, results };
  });
  leave();
  return match;
}
