import { Trouble, startMatch } from '../../api.js';
import { createDesk } from './desk.js';
import { ROUNDS } from './flyer.js';
import { ASK, SAY, createNarrator } from './lines.js';
import { Table } from './table.js';

const SHUFFLES = [5, 4]; // cup swaps before the first rounds
const FEWER = 3;         // and before the others
const NAP = 2000;        // ms without an answer from the server before he nods off

/**
 * Plays a match at the table and returns what happened: the score, its share link, and the rounds with
 * their seals. It returns null when the match was lost on the way. `live` wraps everything that is waited
 * for, and never answers once the player has left.
 */
export async function playMatch({ stage, root, live }) {
  const table = new Table(stage.ink, stage.timeline);
  stage.setScene(table);
  const desk = createDesk(root, table);

  function nodOff() {
    table.bird.sleep();
    desk.say(SAY.asleep, ASK.hush);
  }

  // Asks the server until it answers. He sleeps through a long wait. When there is no answer at all, the
  // player says when to try again.
  async function insist(request) {
    for (;;) {
      const nap = setTimeout(nodOff, NAP);
      try {
        const reply = await live(request());
        clearTimeout(nap);
        await live(table.wakeUp());
        return reply;
      } catch (err) {
        clearTimeout(nap);
        if (!(err instanceof Trouble) || err.over) throw err;
        desk.say(err.message);
        await live(desk.ask({ slips: [{ label: ASK.again }] }));
        if (table.bird.asleep) nodOff();
        else desk.say('');
      }
    }
  }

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
    desk.count(table.fries, table.eaten);
    return { round, first, lifted, cup, fry, note, score, link };
  }

  try {
    const [match] = await Promise.all([insist(() => startMatch('pigeon')), live(stage.lookDown(1)).then(() => desk.say(SAY.wait))]);
    const narrate = createNarrator(), rounds = [];
    desk.say(SAY.first);
    while (rounds.length < ROUNDS) rounds.push(await playRound(match, rounds.length, narrate));
    await live(stage.timeline.wait(1300));
    desk.close();
    const { score, link } = rounds.at(-1);
    return { score, link, rounds, seals: match.opening.seals, fat: table.bird.fat };
  } catch (err) {
    if (!(err instanceof Trouble)) throw err;
    // The server no longer knows this match, so there is nothing to go on with.
    desk.say(err.message);
    await live(desk.ask({ slips: [{ label: ASK.restart }] }));
    desk.close();
    return null;
  }
}
