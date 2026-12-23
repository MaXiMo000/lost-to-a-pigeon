import { bars, from, heading, openSheet, wayToPlay, words } from '../box/sheet.js';
import { ROUNDS } from './beat.js';
import { CHECKED, FAIR, RULES, STEADY, STORY, STUDY } from './explained.js';
import { WHY } from './lines.js';

const LONGEST = 40; // ms that fill the width of the chart

const part = ({ title, text }) => [heading(title), words(text)];

const chart = (round, result) => [
  heading(WHY.speed(round.bpm)),
  bars(WHY.rows(round, result).map(({ who, ms, isYou }) => ({ who, isYou, share: Math.min(1, (ms ?? 0) / LONGEST), says: ms === undefined ? WHY.none : `${ms} ms` }))),
];

/** Opens the sheet that explains the game, with the `match` the player just had if there was one. */
export function showWhy(match) {
  openSheet(
    match ? WHY.title : WHY.about,
    ...(match ? [] : [words(RULES)]),
    words(STEADY, 'lead'),
    words(WHY.chart, 'small'),
    ...ROUNDS.flatMap((round, i) => chart(round, match?.results[i])),
    ...part(STUDY),
    ...part(FAIR),
    ...part(STORY),
    from(STUDY.sources), // all of it is from there
    heading(WHY.delay),
    words(CHECKED),
    ...(match ? [] : [wayToPlay(WHY.play)]),
  );
}
