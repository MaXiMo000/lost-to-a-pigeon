// The game and why swapping wins, in words. The sheet in the game shows them, and the server writes them into
// its pages for search engines and for browsers that cannot draw the game.

export const RULES = 'One of three cups has a fry under it. You pick a cup. The pigeon knows where the fry is, and always knocks over an empty cup that is not yours. Then you keep your cup, or swap it for the last one. He gets the cup you leave. Whoever has more fries after nine rounds wins.';

export const PUZZLE = 'One of three cups has a fry under it. You pick one. The pigeon knows where the fry is, and knocks over an empty cup that is not yours. Should you keep your cup, or swap it for the last one? Swap. It wins two times in three.';

export const REASON = 'Your first cup is right one time in three. The other two times, the fry is under one of the cups you left, and he has to knock over the empty one. So the fry is under the last cup. Swap, and you win twice as often.';

export const KNOWS = 'It only works because he knows. He never knocks over the fry, and never your cup. If he picked one without looking and it just happened to be empty, keeping and swapping would be equally good.';

/** A part has a `title`, its `text`, and the `sources` it is from. */
export const STUDY = {
  title: 'How often they swapped',
  text: 'Six pigeons played it for a month, with lit keys to peck in place of cups. Six students got 200 rounds each. Nobody told any of them the trick.',
  sources: [{ label: 'Herbranson and Schroeder, 2010', href: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3086893/' }],
};

export const STORY = {
  title: 'Nobody believes it at first',
  text: 'The puzzle is from 1975. It is called the Monty Hall problem, after the host of the game show Let’s Make a Deal. In 1990 Marilyn vos Savant answered it in a magazine and said to swap. About ten thousand people wrote in, most of them to say that she was wrong, and many of them had a PhD. She was right. The mathematician Paul Erdős did not believe it either, until he was shown a computer simulation.',
  sources: [
    { label: 'Priceonomics on the letters', href: 'https://priceonomics.com/the-time-everyone-corrected-the-worlds-smartest/' },
    { label: 'Wikipedia on the problem', href: 'https://en.wikipedia.org/wiki/Monty_Hall_problem' },
  ],
};
