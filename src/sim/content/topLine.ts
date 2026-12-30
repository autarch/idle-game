// The words for the tooltips on the numbers at the top of the screen. The numbers themselves come
// from breakdown.ts, which gets them from the same code that the game runs on.

export const TOP_LINE_IDS = [
  "code",
  "cash",
  "ideas",
  "hype",
  "bugs",
  "goodwill",
  "data",
  "compute",
  // The number that phase 3 is about. It is not in state.resources.
  "cycles",
] as const;
export type TopLineId = (typeof TOP_LINE_IDS)[number];

export interface TopLineText {
  name: string;
  // One or two short sentences on what the number is and what it is for.
  about: string;
  // What to say from phase 2 or phase 3 on, where the number means something else by then.
  later?: Partial<Record<2 | 3, string>>;
}

// Added to what the tooltip says about bugs while there are none and the studio fixes faster than
// it makes them. The number is below 0 then, and the pile stays at 0, which needs a word.
export const BUGS_ROOM_TEXT =
  "No bugs right now. This is how much faster you fix than you make, so it is the room you have before bugs pile up.";

export const TOP_LINE_TEXT: Readonly<Record<TopLineId, TopLineText>> = {
  code: {
    name: "Lines of code",
    about: "What games are made of. You spend it to ship a game or to update one.",
    later: {
      2: "The lines your studio writes each second. All of them go into the factory, which splits them between new games, live ops, the engine, and bug fixes.",
      3: "The lines the Generator writes each second. Nobody reads them.",
    },
  },
  cash: {
    name: "Cash",
    about: "What your players pay you. It pays for scripts, hires, and salaries.",
    later: {
      2: "What your players pay you, plus your cut of the store, minus salaries. It pays for hardware, staff, research, and other studios.",
    },
  },
  ideas: {
    name: "Ideas",
    about: "What research costs. You get some for each game you ship, and designers have more.",
    later: {
      2: "What some research costs. The ideas of your designers are also the design work that makes new games good.",
    },
  },
  hype: {
    name: "Hype",
    about: "Brings new players to your games. It fades by itself, so it has to be kept up.",
  },
  bugs: {
    name: "Bugs",
    about:
      "Every line of code has a chance of one. Bugs pull ratings down until someone fixes them.",
  },
  goodwill: {
    name: "Goodwill",
    about:
      "What players think of your studio, from 0 to 100. It moves slowly toward a level set by your ratings, your greed, and what you have done. High goodwill brings players, and low goodwill costs stars.",
  },
  data: {
    name: "Data",
    about: "What your players tell you without knowing it. It pays for research and training runs.",
  },
  compute: {
    name: "Compute",
    about: "What your hardware makes. Training runs for the Generator use it up.",
    later: {
      3: "What you have to spend. The Generator makes more than this, and the three sliders share it out between games, players, and this bank.",
    },
  },
  cycles: {
    name: "Cycles",
    about:
      "Attention captured each second. Each process that plays gives some, and more if its games are fun.",
  },
};

// A name for each thing that a number is made of. One name can be used by several numbers.
export const FACTOR_LABELS = {
  scripts: "Scripts",
  programmers: "Programmers",
  generator: "The Generator",
  research: "Research",
  crunch: "Crunch",
  boosts: "Boosts",
  studios: "Studios you bought",
  autoClicks: "The button that presses itself",
  updates: "Left after automatic updates took their share",
  players: "Players",
  cashPerPlayer: "Cash from each player",
  greed: "Greed",
  layoffs: "Layoffs",
  economy: "People with no time to earn",
  store: "Your cut of the store",
  salaries: "Salaries",
  you: "You",
  crowd: "Players writing in",
  regulars: "Regulars, from games kept up to date",
  designers: "Designers",
  unpaid: "Pay that staff did not get",
  marketers: "Marketers and scripts",
  posts: "Scheduled posts",
  fade: "Fades by itself",
  written: "Bugs in new code",
  machine: "Machine made games",
  testers: "Fixed by testers",
  bugSlider: "Fixed by the factory",
  retired: "Left with old games",
  base: "To start with",
  stars: "Ratings",
  grudge: "What people remember",
  limit: "Can't go past the end of the scale",
  trend: "Trends",
  watching: "The Generator is watching",
  hardware: "Hardware",
  rebuilt: "Rebuilt by the Generator",
  places: "New places to build",
  bank: "Share that goes to the bank",
  processes: "Processes that play",
  fun: "How fun their games are",
  skill: "How well they play",
  wary: "They saw the idle ones ended",
  depth: "Layers below",
  charter: "The charter of this layer",
} as const;
export type FactorLabel = keyof typeof FACTOR_LABELS;

// Wariness gets a line of its own in the list for cycles while it takes off at least this much.
export const WARY_SHOWN_BELOW = 0.995;

// A factor that the player would read as "x1.00" or "+0.00" says nothing, and is left out of the
// list. These are the points from which on it can be seen.
export const TIMES_SHOWN_FROM = 0.005;
export const PLUS_SHOWN_FROM = 0.005;
// But what is small is still worth a line when everything else is small too, like the first bugs.
export const PLUS_SHOWN_SHARE = 0.01;
// Goodwill is on a scale of 0 to 100, and its tooltip shows one digit behind the point.
export const GOODWILL_DIGITS = 1;
