import { pigeon } from './pigeon.js';

/**
 * Every game that can be played. To add one, write its rules next to pigeon.js and list it here. A game has
 *   id      its name in addresses, such as /pigeon
 *   code    its number on result tickets, from 1 to 255, never used for another game
 *   page    what a link to it shows: `title`, `about`, and `picture`, the name of a file in web/previews/
 *   begin() a new match: `state`, which stays here, and `opening`, which the player gets
 *   read(body)         the move in a request, as one plain value, or a Refusal
 *   play(state, move)  what the move shows the player, with a `score` once the match is over
 *   card(score)        the same for a link to a shared result
 * A score is a list of whole numbers from 0 to 255.
 */
export const GAMES = [pigeon];
