import { Poster } from '../poster.js';

/** The flyer of a game that is not open yet: the strip along its foot has not been cut into tabs. */
export const closedFlyer = (face, paper) => new Poster({ face, paper, labels: [['Not open yet']], across: true });
