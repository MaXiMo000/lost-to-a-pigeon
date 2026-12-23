import { ants } from './ants.js';
import { chimp } from './chimp.js';
import { pigeon } from './pigeon/index.js';
import { seaLion } from './sea-lion/index.js';

/**
 * What hangs on the wall. The first one gets the large place. A game has
 *   id    its name in addresses, the same as on the server
 *   name  what its flyer says, for people who cannot see it
 *   open(ink, card)  the front of the game: `poster`, the flyer to draw; `name` and `text`, the words on
 *         it; and `tabs`, each with a `label` and a `run(street)` for when it is taken. `card` is the number
 *         of a friend's result, if a link to one was followed
 *   madeUp     the words on the flyer when that result turns out to be made up
 *   explain()  opens the sheet that explains the game
 * and one that is not open yet has `flyer(ink)` in place of `open`.
 */
export const GAMES = [pigeon, seaLion, chimp, ants];
