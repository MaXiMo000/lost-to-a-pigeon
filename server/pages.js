const WALL = {
  title: 'Lost to a Pigeon: can you beat an animal at its own test?',
  about: 'Scientists gave these animals a test, then gave people the same one. Take it yourself and see who wins.',
  picture: 'wall',
  alt: 'Flyers on a green fence: lost to a pigeon, to a sea lion, to a chimp and to ants.',
};

/**
 * What a page may load: only this site's own files, and answers from `api` when the matches are played on
 * another server. Text can never become markup or script: trusted types turn the browser functions that
 * would do that into errors.
 */
export const contentPolicy = (site, api = '') => [
  "default-src 'none'", `script-src 'self' ${site.inlineScripts}`, "style-src 'self'", "font-src 'self'", "img-src 'self'",
  `connect-src 'self' ${api}`.trim(), "base-uri 'none'", "form-action 'none'", "require-trusted-types-for 'script'", "trusted-types 'none'",
].join('; ');

const escapeHtml = (text) => String(text).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt()};`);
const link = ({ href, label }) => `<a href="${escapeHtml(href)}">${escapeHtml(label)}</a>`;
const write = (part) => (part.title
  ? `<h2>${escapeHtml(part.title)}</h2>\n<p>${escapeHtml(part.text)}</p>\n<p>${part.sources.map(link).join('<br>')}</p>`
  : `<p>${escapeHtml(part)}</p>`);

// Fills in the {{marks}} of the page. A line whose mark has no value is left out.
const fill = (template, values) => template
  .replace(/.*\{\{(\w+)\}\}.*\n/g, (line, name) => (values[name] === undefined ? '' : line))
  .replace(/\{\{(\w+)\}\}/g, (_, name) => escapeHtml(values[name]));

/**
 * Every page, by its path: the wall, and for each game its flyer, the page that explains it and one for each
 * result that can be shared. Paths end in a slash, so a host that only serves files finds a page in the
 * folder of that name. They are all the same page with other words in it. The title, the description
 * and the picture are what search engines and chat apps show, the text is for whoever cannot draw the page,
 * and `view`, `game` and `card` tell the scripts where to start.
 *
 * Chat apps and search engines only take full addresses, so those start with `origin`, where the site is.
 */
export function createPages(site, games, { origin = '', api = '' } = {}) {
  const listed = [['/', WALL], ...games.flatMap(({ id, page, why }) => [[`/${id}/`, page], [`/${id}/why/`, why]])];
  const linksFrom = (path) => listed.filter(([href]) => href !== path).map(([href, { title: label }]) => `<li>${link({ href, label })}</li>`).join('\n');
  const policy = contentPolicy(site, api), pages = new Map();

  function add(path, { picture, text = [], ...words }, place, leadsTo) {
    pages.set(path, site.page(fill(site.template, {
      ...words, game: '', card: '', ...place, api, policy,
      home: path === '/' ? `${origin}/` : undefined,
      address: origin + (leadsTo ?? path),
      shareAs: leadsTo ? undefined : origin + path, // a shared result is previewed as itself, not as the page it leads to
      picture: origin + site.hashed(`/previews/${picture}.jpg`),
    }).replace('<!-- text -->', () => text.map(write).join('\n')).replace('<!-- links -->', () => linksFrom(path))));
  }

  add('/', WALL, { view: 'wall' });
  for (const { id: game, page, why, cards } of games) {
    add(`/${game}/`, page, { view: 'flyer', game });
    add(`/${game}/why/`, why, { view: 'why', game });
    cards.forEach((words, card) => add(`/${game}/${card}/`, { ...words, text: page.text }, { view: 'shared', game, card }, `/${game}/`));
  }

  site.addFile('/robots.txt', `User-agent: *\nDisallow: /api/\n${origin && `\nSitemap: ${origin}/sitemap.xml\n`}`);
  site.addFile('/sitemap.xml', [
    '<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...listed.map(([path]) => `  <url><loc>${origin}${path}</loc></url>`), '</urlset>', '',
  ].join('\n'));

  return pages;
}
