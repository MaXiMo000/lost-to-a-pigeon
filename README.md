# Lost to a Pigeon

A web game in which you take tests that scientists gave to animals, and try to beat the animal.

The first one is a cup game against a pigeon. One of three cups has a fry under it. You pick a cup, he lifts an empty one, and you keep your cup or swap it for the last one. He gets the cup you leave. Whoever has more fries after nine rounds wins.

Real pigeons learned how to win this game: [Herbranson and Schroeder, 2010](https://pmc.ncbi.nlm.nih.gov/articles/PMC3086893/).

## Features

- A street wall as the menu, with a flyer for each animal. The whole picture is drawn live in the browser and printed in ink and halftone dots by a small WebGL shader.
- Matches are played on the server. The browser is only ever told what the player may know at that point.
- Every round is sealed with a hash before the match starts, and the browser checks all of them afterwards, so players can see that nothing was changed along the way.
- Shared results are signed, so a score cannot be made up. Nothing about players is stored.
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
| `SITE_URL` | The public address, such as `https://example.com`. Chat apps need it to show a picture with a link | On Render its own address, elsewhere links may show no picture |
| `RESULT_SECRET` | Signs result links. At least 32 random characters | A new one at every start, so older links stop working |
| `ADDRESS_HEADER` | Behind a proxy, the header in which it passes on the visitor's address | The address of the connection is used |
| `NODE_ENV` | `production` turns on HTTPS-only and requires `RESULT_SECRET` | Development |

## Deploy

On [Render](https://render.com), choose New and then Blueprint, and pick this repository. `render.yaml` sets everything up on the free plan, where a site sleeps after 15 minutes without visitors and takes about a minute to wake up.

Any other host that runs Node.js will do too. Start it with `npm start`, set `NODE_ENV=production`, `RESULT_SECRET` and `SITE_URL`, and serve it over HTTPS. `/health` answers `ok` once the site is up.

Behind a proxy, set `ADDRESS_HEADER` to a header that the proxy always sets itself, such as `cf-connecting-ip` on Render. Leave it empty if visitors reach the server directly.

Matches are kept in memory, so run a single instance. A restart ends the matches being played. Shared results keep working.

## Tests

```bash
npm test
```

## Project layout

```
server/
  main.js            reads the settings and starts the site
  app.js             the web server: routes, security headers
  api.js             the JSON API: reading requests, limits, errors
  matches.js         runs matches of any game, one turn at a time
  results.js         signs and reads shared results
  pages.js           the page for each address
  static.js          the files of the site, from memory
  limiter.js         counts requests for each network
  address.js         where a request came from
  games/             the rules of each game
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
    games/           each game's flyer and play
test/
```

## Add a game

1. Write its rules in `server/games/` and list it in `server/games/index.js`, which describes what a game needs. Turns, repeated requests, limits, signed results and pages work for every game in that list.
2. Draw its flyer and its play in `web/src/games/` and list it in `web/src/games/index.js`. The wall makes room for it by itself.
3. Put its link pictures in `web/previews/`, 1200 by 630 pixels.

A game that is listed only in the browser, with a `flyer` and no `open`, hangs on the wall as "Not open yet".

## License

[MIT](LICENSE). The typeface is [Libre Franklin](https://github.com/googlefonts/Libre-Franklin), under the SIL Open Font License in `web/fonts/`.
