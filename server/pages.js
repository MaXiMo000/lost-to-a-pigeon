const WALL = {
  title: 'Lost to a Pigeon',
  about: 'Scientists gave these animals a test, then gave people the same one. Take it yourself and see who wins.',
  picture: 'wall',
};

/**
 * The one page, filled in for each address: the wall, a game, or a shared score. The title, the
 * description and the picture are what a chat app shows with a link, and `view`, `game` and `score`
 * tell the scripts where to start. Chat apps only take a picture with a full address, so it starts
 * with `origin`, where the site is.
 */
export function createPages(site, games, origin = '') {
  const fill = (view, { title, about, picture }, game = '', score = '') => (
    site.fillPage({ view, title, about, picture: `${origin}/previews/${picture}.jpg`, game, score })
  );
  const wall = fill('wall', WALL), flyers = new Map(games.map((g) => [g.id, fill('flyer', g.page, g.id)]));
  const shared = new Map(); // one per score, made when first asked for

  return {
    wall,
    flyer: (id) => flyers.get(id),
    result({ game, score }) {
      const key = `${game.id} ${score}`;
      if (!shared.has(key)) shared.set(key, fill('shared', game.card(score), game.id, score));
      return shared.get(key);
    },
  };
}
