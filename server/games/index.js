import { pigeon } from './pigeon.js';
import { seaLion } from './sea-lion.js';

/**
 * Every game that can be played. To add one, write its rules next to pigeon.js and list it here. A game has
 *   id      its name in addresses, such as /pigeon/
 *   page    what a link to it shows: `title`, `about`, `picture`, the name of a file in web/previews/, and
 *           `alt`, that picture in words. `text` is what search engines and browsers that cannot draw the
 *           game get to read: paragraphs, or parts with a `title`, `text` and `sources`
 *   why     the same for the page that explains it, such as /pigeon/why/
 *   begin() a new match: `state`, which stays here, and `opening`, which the player gets
 *   read(body)         the move in a request, as one plain value, or a Refusal
 *   play(state, move)  what the move shows the player, with a `score` once the match is over
 *   cards              what a link to a shared result shows, one for each result there can be
 *   cardFor(score)     which of the cards a score gets
 */
export const GAMES = [pigeon, seaLion];
