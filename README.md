# Lost to a Pigeon

A web game in which you take tests that scientists gave to animals, and try to beat the animal.

**Play it at [losttoapigeon.onrender.com](https://losttoapigeon.onrender.com)**

[![Flyers on a green fence: lost to a pigeon, to a sea lion, to a chimp and to ants](web/previews/wall.jpg)](https://losttoapigeon.onrender.com)

Two of the flyers are open.

**The pigeon** plays a cup game. One of three cups has a fry under it. You pick a cup, he knocks over an empty one, and you keep your cup or swap it for the last one. He gets the cup you leave. Whoever has more fries after nine rounds wins.

It is the Monty Hall problem, and real pigeons learned how to win it: [Herbranson and Schroeder, 2010](https://pmc.ncbi.nlm.nih.gov/articles/PMC3086893/).

**The sea lion** keeps a beat. You tap along with her for three rounds of 25 beats, and whoever keeps the gaps between beats more even wins the round. She is Ronan, a real sea lion, and her numbers are the ones from the study in which she was steadier than ten people: [Cook and others, 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12045976/).

## Features

- A street wall as the menu, with a flyer for each animal. The whole picture is drawn live in the browser and printed in ink and halftone dots by a small WebGL shader.
- Matches are played on the server. The browser is only ever told what the player may know at that point.
- The beat is made in the browser and set in advance on the sound card's own clock. Sound that comes late does not change a result, and the beat can also be seen, for playing without sound or with reduced motion.
- Taps are timed in the browser. The server works out the result from them and checks that a round took as long as its beats, but it cannot know who or what did the tapping.
- Every round of the cup game is sealed with a hash before the match starts, and the browser checks all of them afterwards, so players can see that nothing was changed along the way.
- Shared results are signed, so a score cannot be made up. Nothing about players is stored.
- Each game has a page that explains the study behind it.
- Every page also has its content as plain text, for search engines and for browsers that cannot draw it.
- Works with a mouse, a finger, a keyboard or a screen reader, from small phones to wide screens, and with reduced motion.
- No dependencies, no build step, no cookies and no tracking.

## Run it

You need Node.js 22.9 or later.

```bash
npm start
```

The site is then at http://localhost:8080.

## Configuration

Copy `.env.example` to `.env` to change a setting, or set it in the environment.

| Name | What it does | Without it |
| --- | --- | --- |
| `PORT` | Port to listen on | `8080` |
| `HOST` | Address to listen on | `0.0.0.0` |
| `SITE_URL` | The public address, such as `https://example.com`. Search engines need it, and chat apps to show a picture with a link | On Render its own address, elsewhere links may show no picture |
| `RESULT_SECRET` | Signs result links. At least 32 random characters | A new one at every start, so older links stop working |
| `ADDRESS_HEADER` | Behind a proxy, the header in which it passes on the visitor's address | The address of the connection is used |
| `NODE_ENV` | `production` turns on HTTPS-only and requires `RESULT_SECRET` | Development |
| `API_ONLY` | `true` when the pages are somewhere else, at `SITE_URL`. The server then only plays the matches | The server does both |
| `API_URL` | Only for `npm run export`: the address of the server that plays the matches | |

## Deploy

### On Render, for free

`render.yaml` sets up two services: the pages, as plain files that are always there, and the server that plays the matches. A free server sleeps after 15 minutes without visitors. Opening a page wakes it up, and the animal dozes until it answers.

For your own copy, choose two names that are free on [Render](https://render.com) and put them in `render.yaml`, as the `name` of each service and in `SITE_URL` and `API_URL`. Then choose New and Blueprint, and pick your repository.

### On one server

Any host that runs Node.js will do, and one server is enough. Start it with `npm start`, set `NODE_ENV=production`, `RESULT_SECRET` and `SITE_URL`, and serve it over HTTPS. `/health` answers `ok` once the site is up.

Behind a proxy, set `ADDRESS_HEADER` to a header that the proxy always sets itself, such as `cf-connecting-ip` on Render. Leave it empty if visitors reach the server directly.

Matches are kept in memory, so run a single instance. A restart ends the matches being played. Shared results keep working.

### Pages and server apart

`npm run export` writes the pages to `dist/` for any host that serves files. Set `SITE_URL` to where they will be, and `API_URL` to the server. Start the server with `API_ONLY=true` and the same `SITE_URL`. Each page is a folder with an `index.html`. The host has to send the security headers that `render.yaml` lists.

## Tests

```bash
npm test
```

## Project layout

```
server/
  main.js            reads the settings and starts the site
  app.js             the web server: routes, security headers
  export.js          writes the pages as plain files, for a host that only serves files
  api.js             the JSON API: reading requests, limits, errors
  matches.js         runs matches of any game, one turn at a time
  results.js         signs and checks shared results
  pages.js           the page for each address, the sitemap, and what pages may load
  static.js          the files of the site, from memory
  limiter.js         counts requests for each network
  address.js         where a request came from
  games/             the rules of each game, and the words on its pages
web/
  index.html
  styles/            the palette and fonts, and the page
  fonts/
  previews/          the pictures that chat apps show with a link
  src/
    main.js          starts the page
    street.js        the menu, the flyers, and the way between them
    stage.js         the camera, and what is drawn in every frame
    layout.js        where everything goes in a window of any size
    poster.js        a flyer with tabs that tear off
    face.js          the front of a flyer: a word and an animal
    motion.js        springs and tweens
    api.js           talks to the server
    page.js          helpers for the page over the picture
    art/             ink lines, lettering, the fence, and the shader that prints them
    games/           each game's flyer and play, and in box/ what they share: the cardboard box, its words and buttons,
                     and how a match is seen through
test/
```

## Add a game

1. Write its rules and the words on its pages in `server/games/` and list it in `server/games/index.js`, which describes what a game needs. Turns, repeated requests, limits, signed results, pages and the sitemap work for every game in that list.
2. Draw its flyer and its play in `web/src/games/`, with the parts in `box/`, and list it in `web/src/games/index.js`. The wall makes room for it by itself.
3. Put its link pictures in `web/previews/`, 1200 by 630 pixels, and the redirects for its two pages in `render.yaml`.

A game that is listed only in the browser, with a `flyer` and no `open`, hangs on the wall as "Not open yet".

## License

[MIT](LICENSE). The typeface is [Libre Franklin](https://github.com/googlefonts/Libre-Franklin), under the SIL Open Font License in `web/fonts/`.
