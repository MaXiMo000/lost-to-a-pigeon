// The game and the study behind it, in words. The sheet in the game shows them, and the server writes them into
// its pages for search engines and for browsers that cannot draw the game.

export const RULES = 'Tap along to a beat with Ronan, a sea lion. A round has 25 beats, and the last 20 count. Whoever keeps the gaps between beats more even wins the round. Her numbers are the real ones from the study. There are three rounds, at 112, 120 and 128 beats a minute, and two of them win the match.';

export const STEADY = 'A steady beat has gaps that are all the same length. In this test Ronan’s gaps varied by about 17, 15 and 11 thousandths of a second at the three speeds. All ten people were less steady than her, at every speed.';

/** A part has a `title`, its `text`, and the `sources` it is from. */
export const STUDY = {
  title: 'How they tested her',
  text: 'Ronan was 15. She heard 25 beats of a snare drum and bobbed her head to them. Ten students heard the same beats and moved an arm up and down. A fast camera caught the lowest point of every move. She did not win everything. Some of the students matched the speed better, and some landed closer to the beat. None of them beat her on all four things that were measured.',
  sources: [{ label: 'Cook and others, 2025', href: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12045976/' }],
};

export const FAIR = {
  title: 'Is this a fair fight?',
  text: 'Not quite. You tap with a finger, which is probably easier than swinging an arm. Your first five beats do not count. She had practised for years, about 700 sessions, and was paid in fish. And this was one sea lion and ten people, so it says a lot about Ronan and little about sea lions.',
  sources: STUDY.sources,
};

export const STORY = {
  title: 'Who Ronan is',
  text: 'She kept getting stranded in her first year, so she went to live at a marine lab in Santa Cruz, California. When she was three, she learned to bob her head to a beat, and then did it with speeds and music that she had never heard. One idea had been that only animals who can copy sounds, such as people and parrots, can keep a beat. Sea lions are not known for copying sounds.',
  sources: STUDY.sources,
};

export const CHECKED = 'Your taps are timed by your own device. If your sound comes late, it comes late by the same amount on every beat, so the gaps stay the same. The server works out the result from the times it is sent. It cannot see who, or what, did the tapping.';
