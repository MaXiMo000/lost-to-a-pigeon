import { make, place, whileHeld } from '../../page.js';
import { cupAt, slipAt, wordsAt } from './layout.js';

/** The player's side of the table: words on the front of the box, and buttons over the cups and slips. */
export function createDesk(root, table) {
  const said = make('p', { className: 'said' }), asked = make('p', { className: 'asked' });
  const words = make('div', { className: 'words' }, said, asked), score = make('p', { className: 'unseen' });
  const cups = [0, 1, 2].map((i) => make('button', { type: 'button', className: 'cup', textContent: `Cup ${i + 1}` }));
  const slips = [0, 1].map(() => make('button', { type: 'button', className: 'slip', hidden: true }));
  let question = null; // what the player is asked right now

  words.setAttribute('aria-live', 'polite');
  root.replaceChildren(words, ...cups, ...slips, score);

  function arrange() {
    const { L } = table;
    place(words, wordsAt(L));
    cups.forEach((cup, i) => place(cup, cupAt(L, i)));
    slips.forEach((slip, i) => place(slip, slipAt(L, i, question?.slips.length ?? 2)));
  }

  const canTake = (i) => Boolean(question?.cups[i]);

  function answer(value) {
    const { done, slips: offered } = question;
    question = null;
    for (const cup of cups) cup.setAttribute('aria-disabled', 'true');
    if (offered.length) {
      if (slips.includes(document.activeElement)) cups[value ?? 0].focus();
      for (const slip of slips) slip.hidden = true;
      table.clear();
    }
    done(value);
  }

  cups.forEach((cup, i) => {
    cup.setAttribute('aria-disabled', 'true');
    cup.addEventListener('click', () => { if (canTake(i)) answer(i); });
    whileHeld(cup, (held) => { if (question?.cups.length) table.eye(held && canTake(i) ? i : -1); });
  });
  slips.forEach((slip, i) => {
    slip.addEventListener('click', () => { if (question) answer(question.slips[i].value); });
    whileHeld(slip, (held) => { table.slips.held = held ? i : -1; });
  });

  table.whenSized = arrange;
  arrange();

  return {
    /** Says what just happened and, under it, what to do now. */
    say(what, todo = '') {
      said.textContent = what;
      asked.textContent = todo;
    },

    /** Changes only what to do now, so what happened can still be read. */
    todo(text) { asked.textContent = text; },

    /**
     * Asks the player something and waits for the answer. `cups` has a name for each cup that can be
     * taken, whose answer is its number. `slips` are up to two written answers, each a label and a value.
     */
    ask({ cups: names = [], slips: offered = [] }) {
      cups.forEach((cup, i) => {
        if (names[i]) cup.textContent = names[i];
        cup.setAttribute('aria-disabled', String(!names[i]));
      });
      const answered = new Promise((done) => { question = { cups: names, slips: offered, done }; });
      if (offered.length) {
        offered.forEach(({ label }, i) => { slips[i].textContent = label; slips[i].hidden = false; });
        arrange();
        table.offer(offered.length);
      }
      return answered;
    },

    name(i, text) { cups[i].textContent = text; },

    /** Keeps the score for people who cannot see the tally. */
    count(fries, eaten) { score.textContent = `Fries for you: ${fries}. Fries for him: ${eaten}.`; },

    /** Clears the words and buttons away before the camera leaves. */
    close() { root.replaceChildren(); },
  };
}
