import { startMatch } from '../../api.js';
import { createDesk } from '../box/desk.js';
import { wordsAt } from '../box/layout.js';
import { createReferee } from '../box/referee.js';
import { ROUNDS } from './flyer.js';
import { cupAt } from './layout.js';
import { ASK, SAY, createNarrator } from './lines.js';
import { Table } from './table.js';

const SHUFFLES = [5, 4]; // cup swaps before the first rounds
const FEWER = 3;         // and before the others

/**
 * Plays a match at the table and returns what happened: the score, its share link, and the rounds with
 * their seals. It returns null when the match was lost on the way. `live` wraps everything that is waited
 * for, and never answers once the player has left.
 */
export async function playMatch({ stage, root, live }) {
  const table = new Table(stage.ink, stage.timeline);
  stage.setScene(table);
  const desk = createDesk(root, table, { wordsAt, count: 3, cupAt }), { insist, officiate } = createReferee({ live, desk, table, asleep: SAY.asleep });

  async function playRound(match, round, narrate) {
    if (round) stage.poster.tear(stage.timeline, stage.poster.tabAt(0.5)); // the middle ones first, where his head will be
    await live(table.deal(SHUFFLES[round] ?? FEWER));
    desk.todo(ASK.pick);
    const first = await live(desk.ask({ cups: ['Cup 1', 'Cup 2', 'Cup 3'] }));

    desk.say(SAY.checking);
    desk.name(first, `Cup ${first + 1}, yours`);
    const [{ lifted }] = await Promise.all([insist(() => match.move({ cup: first })), live(table.take(first))]);
    await live(table.showEmpty(lifted, first));
    desk.name(lifted, `Cup ${lifted + 1}, empty`);

    const other = 3 - first - lifted, names = [];
    names[first] = `Keep cup ${first + 1}`;
    names[other] = `Swap for cup ${other + 1}`;
    desk.say(SAY.empty[round] ?? SAY.empty.at(-1), ASK.choose);
    const cup = await live(desk.ask({ cups: names, slips: [{ label: ASK.keep, value: first }, { label: ASK.swap, value: other }] }));

    desk.say('');
    const { fry, note, score, link } = await insist(() => match.move({ cup }));
    await live(table.reveal(cup, 3 - lifted - cup, fry));
    const won = fry === cup;
    desk.say(narrate(won));
    await live(won ? table.keepFry() : table.eatFry());
    desk.score(`Fries for you: ${table.fries}. Fries for him: ${table.eaten}.`);
    return { round, first, lifted, cup, fry, note, score, link };
  }

  return officiate(async () => {
    const [match] = await Promise.all([insist(() => startMatch('pigeon')), live(stage.lookDown(1)).then(() => desk.say(SAY.wait))]);
    const narrate = createNarrator(), rounds = [];
    desk.say(SAY.first);
    while (rounds.length < ROUNDS) rounds.push(await playRound(match, rounds.length, narrate));
    await live(stage.timeline.wait(1300));
    desk.close();
    const { score, link } = rounds.at(-1);
    return { score, link, rounds, seals: match.opening.seals, fat: table.bird.fat };
  });
}
