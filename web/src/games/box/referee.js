import { Trouble } from '../../api.js';

const NAP = 2000; // ms without an answer from the server before the animal nods off
export const ASK = { hush: 'Shh.', again: 'Try again', restart: 'Start again' };

/**
 * Sees a match through when the server is slow or gone. The animal at the `table` can `sleep()` and
 * `wakeUp()`, and has `asleep`. `asleep` here is what is said about that.
 */
export function createReferee({ live, desk, table, asleep }) {
  function nodOff() {
    table.sleep();
    desk.say(asleep, ASK.hush);
  }

  return {
    /**
     * Asks the server until it answers. The animal sleeps through a long wait. When there is no answer at
     * all, the player says when to try again.
     */
    async insist(request) {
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
          if (table.asleep) nodOff();
          else desk.say('');
        }
      }
    },

    /** Runs a match, and returns null when the server no longer knows it, so there is nothing to go on with. */
    async officiate(play) {
      try {
        return await play();
      } catch (err) {
        if (!(err instanceof Trouble)) throw err;
        desk.say(err.message);
        await live(desk.ask({ slips: [{ label: ASK.restart }] }));
        desk.close();
        return null;
      }
    },
  };
}
