import { ants } from './ants.js';
import { chimp } from './chimp.js';
import { pigeon } from './pigeon/index.js';
import { seaLion } from './sea-lion.js';

/**
 * What hangs on the wall. The first one gets the large place. A game has
 *   id    its name in addresses, the same as on the server
 *   name  what its flyer says, for people who cannot see it
 *   open(ink, score)  the front of the game: `poster`, the flyer to draw; `name` and `text`, the words on
 *         it; and `tabs`, each with a `label` and a `run(street)` for when it is taken
 * and one that is not open yet has `flyer(ink)` in place of `open`.
 */
export const GAMES = [pigeon, seaLion, chimp, ants];
