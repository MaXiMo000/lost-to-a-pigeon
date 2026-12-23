/**
 * Plays matches of a game from a flyer whose first tab has just been torn off, for as long as the player
 * likes. A game has
 *   start(ink)            the flyer that starts it
 *   playMatch(street)     plays one match, or returns null when it was lost on the way
 *   end(ink, match)       what goes up afterwards: `poster`, with a tab for each of `labels`, its `name` and
 *                         `text`, and the `boast` that goes out with a share link
 *   labels, showWhy(match)
 */
export async function playMatches(street, game) {
  const { stage } = street, { ink } = stage;

  // A fresh flyer whose middle tab is already off, for matches that do not start at the flyer.
  function pasteStarted() {
    const poster = game.start(ink), tab = poster.tabs[Math.floor(poster.tabs.length / 2)];
    tab.torn = 1;
    tab.gone = true;
    stage.paste(poster);
  }

  let match = await game.playMatch(street);
  while (!match) {
    pasteStarted();
    match = await game.playMatch(street);
  }
  const { poster, name, text, boast } = game.end(ink, match), { again, share, why } = game.labels;
  await street.live(stage.lookDown(0));
  await street.live(stage.paste(poster));
  street.present({
    poster,
    name,
    text,
    tabs: [
      { label: again, tears: true, run: () => { pasteStarted(); return playMatches(street, game); } },
      { label: share, run: () => street.share(boast, match.link) },
      { label: why, run: () => game.showWhy(match) },
    ],
  });
}
