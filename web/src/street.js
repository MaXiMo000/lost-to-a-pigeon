import { isReal } from './api.js';
import { GAMES } from './games/index.js';
import { isCalm } from './motion.js';
import { find, make, place, whileHeld } from './page.js';
import { Stage } from './stage.js';

const SAID_FOR = 2400; // ms a tab shows what it did before it says again what it does
const WALL = -1;       // the place in the browser's history that is not at one flyer
const WAITED = 1000;   // ms for the page to load; anyone who waited longer sees the wall at once
const TITLE = 'Lost to a Pigeon';
const CLEARANCE = 18;  // CSS pixels between the words on a chest and the tabs

/**
 * The page around the picture: the links on the wall, the words and tabs on a flyer, and the way
 * between them. The address follows along, so the browser's own back button works.
 */
export class Street {
  constructor() {
    this.stage = new Stage(find('street'));
    this.root = find('scene');
    this.views = { wall: find('wall'), flyer: find('flyer'), scene: this.root };
    this.fronts = [];    // for each game, what its flyer says and does now
    this.visit = null;   // changes when the player goes somewhere else
    this.live = (promise) => this.#whileHere(promise);
  }

  /** Opens the street at the address the page was asked for. */
  open({ view, game, card }) {
    const { stage } = this, at = GAMES.findIndex((g) => g.id === game);
    this.fronts = GAMES.map((g, i) => g.open?.(stage.ink, i === at && card ? Number(card) : undefined) ?? { poster: g.flyer(stage.ink) });
    stage.hang(this.fronts.map((f) => f.poster));
    stage.whenSized = () => this.#arrange();
    this.#buildWall();
    find('back').addEventListener('click', (event) => this.#follow(event, WALL));
    find('close').addEventListener('click', () => find('why').close());
    find('why').addEventListener('click', (event) => { if (event.target === event.currentTarget) event.currentTarget.close(); });
    find('why').addEventListener('close', () => { if (location.pathname.endsWith('/why/')) this.#leadHome(); });
    history.replaceState({ at }, '');
    addEventListener('popstate', (event) => this.#go(event.state?.at ?? WALL));

    if (at !== WALL) {
      stage.at = at;
      stage.near = 1;
      stage.run();
      this.present(this.fronts[at]);
      if (view === 'why') GAMES[at].explain();
      if (view === 'shared') this.#check(this.fronts[at], `${game}/${card}`);
    } else if (view === 'wall' && !isCalm() && performance.now() < WAITED) {
      this.#enter();
    } else {
      stage.run();
      this.#show('wall');
    }
  }

  // Waits for something. Once the player has gone somewhere else it never answers, so whatever was
  // waiting simply ends there.
  async #whileHere(promise) {
    const { visit } = this, gone = () => new Promise(() => {});
    try {
      const value = await promise;
      return this.visit === visit ? value : await gone();
    } catch (err) {
      if (this.visit === visit) throw err;
      return gone();
    }
  }

  // A friend's result is on show until the server says that it is made up. Then the plain flyer goes over it.
  async #check(front, result) {
    const { stage } = this, game = GAMES[stage.at], signed = new URLSearchParams(location.search).get('signed');
    if (await this.live(isReal(result, signed)) || front.left) return;
    const plain = { ...game.open(stage.ink), text: game.madeUp };
    this.#show('');
    this.#leadHome();
    await this.live(stage.paste(plain.poster));
    this.present(plain);
  }

  // Makes the address that of the flyer itself, and no longer of a friend's result or the explanation.
  #leadHome() {
    history.replaceState(history.state, '', `/${GAMES[this.stage.at].id}/`);
    document.title = TITLE;
  }

  #show(name) { for (const [view, node] of Object.entries(this.views)) node.hidden = view !== name; }

  // --- the wall ------------------------------------------------------------------------------

  #buildWall() {
    this.links = GAMES.map((game, i) => {
      const link = game.open
        ? make('a', { href: `/${game.id}/`, textContent: game.name })
        : make('button', { type: 'button', textContent: `${game.name}. Not open yet.` });
      link.addEventListener('click', (event) => {
        if (game.open) this.#follow(event, i);
        else this.stage.walls[i].at(-1).flutter(this.stage.timeline);
      });
      whileHeld(link, (held) => { this.stage.walls[i].at(-1).held = held; });
      return link;
    });
    find('flyers').replaceChildren(...this.links.map((link) => make('li', {}, link)));
  }

  // The first look at the street starts right at the large flyer, then steps back while the others go up.
  async #enter() {
    const { stage } = this;
    stage.walls.slice(1).forEach(async ([poster], i) => {
      poster.land = 0;
      await stage.timeline.wait(700 + i * 170);
      stage.land(poster);
    });
    stage.near = 1;
    stage.run();
    await this.live(stage.timeline.wait(450));
    await this.live(stage.stepBack(850));
    this.#show('wall');
  }

  // --- going places --------------------------------------------------------------------------

  // Follows a link without loading the page again, unless it was asked for in a new tab.
  #follow(event, at) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    history.pushState({ at }, '', event.currentTarget.href);
    this.#go(at);
  }

  async #go(at) {
    const { stage } = this, from = stage.at;
    this.visit = {};
    stage.scene?.leave?.();
    find('why').close();
    document.title = TITLE;
    this.#show('');
    if (at !== WALL) {
      await this.live(stage.goTo(at));
      this.#renew(at);
      this.present(this.fronts[at]);
      return;
    }
    await this.live(stage.stepBack());
    this.#show('wall');
    this.links[from].focus({ preventScroll: true });
    this.#renew(from);
  }

  // Puts up a new flyer where a match was left halfway.
  #renew(i) {
    if (!this.fronts[i].left) return;
    this.fronts[i] = GAMES[i].open(this.stage.ink);
    this.stage.paste(this.fronts[i].poster, i);
  }

  // --- a flyer -------------------------------------------------------------------------------

  /** Puts words and buttons over the flyer that fills the window. */
  present(front) {
    const { stage } = this, { poster, name, text, tabs } = front, each = poster.tabs.length / tabs.length;
    this.fronts[stage.at] = front;
    find('flyer-name').textContent = name;
    find('pitch').textContent = text;

    // One button for each printed tab, or a single one over all of them that takes the tab under the pointer.
    find('tabs').replaceChildren(...tabs.map((tab, i) => {
      const button = make('button', { type: 'button', textContent: tab.label });
      const under = (event) => (each > 1 && event?.clientX ? poster.tabAt((event.clientX - button.offsetLeft) / button.offsetWidth) : Math.floor((i + 0.5) * each));
      const hold = (at) => poster.tabs.forEach((t, k) => { t.held = k === at; });
      whileHeld(button, (held, event) => hold(held ? under(event) : -1));
      button.addEventListener('pointermove', (event) => { if (event.pointerType === 'mouse') hold(under(event)); });
      button.addEventListener('click', async (event) => {
        if (!tab.tears) {
          const said = await tab.run(this), label = poster.tabs[i].label;
          if (!said || button.textContent === said) return;
          const print = (text, lines) => { button.textContent = text; poster.tabs[i].label = lines; };
          print(said, [said]);
          setTimeout(print, SAID_FOR, tab.label, label);
          return;
        }
        const torn = under(event);
        hold(-1);
        front.left = true;
        this.#leadHome();
        this.#show('scene');
        this.root.focus({ preventScroll: true });
        await this.live(poster.tear(stage.timeline, torn));
        tab.run(this);
      });
      return button;
    }));
    this.#show('flyer');
    this.#arrange();
    find('flyer-name').focus({ preventScroll: true });
  }

  /** Hands a result to the phone's share menu, or copies it. Returns what to say on the button. */
  async share(text, link) {
    const url = `${location.origin}/${link}`;
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ text, url }).catch(() => {}); // closing the menu is not an error
      return null;
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      return 'Link copied';
    } catch {
      prompt('Copy this link', url);
      return null;
    }
  }

  // --- keeping up with the window ------------------------------------------------------------

  #arrange() {
    const { L, wall, poster } = this.stage, { sheet, cut } = L;
    GAMES.forEach((_, i) => {
      const { x, y, scale } = wall.spots[i];
      place(this.links[i], { x: x + sheet.x * scale, y: y + sheet.y * scale, w: sheet.w * scale, h: (L.foot - sheet.y) * scale });
    });
    const intro = find('intro');
    place(intro, wall.words);
    intro.style.fontSize = `${wall.type}px`;

    // The words go under the title on the animal's chest, or on a label across the flyer if they do not fit there.
    const pitch = find('pitch'), chest = poster.face.chestOn(L), wide = Math.min(chest.wide, 470), top = chest.top + chest.title * 1.16;
    pitch.classList.remove('label');
    pitch.style.color = poster.face.dark ? poster.paper : ''; // left out of the ink, like the title
    place(pitch, { x: (L.w - wide) / 2, y: top, w: wide });
    if (L.short || pitch.offsetHeight + CLEARANCE > cut - top) {
      pitch.classList.add('label');
      pitch.style.color = '';
      place(pitch, { x: L.w / 2, y: cut - 7 });
    }
    const buttons = [...find('tabs').children], each = sheet.w / buttons.length;
    buttons.forEach((button, i) => place(button, { x: sheet.x + i * each, y: cut, w: each, h: L.tabTall }));
    place(find('back'), { x: sheet.x + 44, y: sheet.y });
  }
}
