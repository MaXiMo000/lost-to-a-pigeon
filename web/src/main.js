import { wake } from './api.js';
import { find } from './page.js';
import { Street } from './street.js';

wake();

// The flyers are printed in this type and words are fitted to them, so nothing is drawn before it is here.
await Promise.all([500, 800].map((weight) => document.fonts.load(`${weight} 1em "Libre Franklin"`))).catch(() => {});

const street = new Street();
if (street.stage.print) street.open(document.body.dataset);
else find('plain').hidden = false;
