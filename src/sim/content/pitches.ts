import type { PitchKindId } from "./ids";

// Pitches. In phase 2 the designers come up with ideas for the studio, a few at a time, and the
// player picks one. Each one is good in some studios and a waste in others, and that is the point.

// The seconds a pitch takes at a design coverage of 1. More design work for each line makes the
// designers faster, with less from each bit more, and no design work at all stops them.
export const PITCH_SECONDS = 240;
export const PITCH_COVERAGE_MIN = 0.25;
export const PITCH_COVERAGE_MAX = 2;
// The first one comes sooner, so that the player meets pitches soon after design work.
export const PITCH_FIRST_PROGRESS = 0.6;
export const PITCH_OPTIONS = 3;

// Once the Generator does the design work it also answers, after this long, with the first idea on
// the list, and it gets this share out of it. A player who picks gets all of it.
export const PITCH_AUTO_WAIT_SECONDS = 30;
export const PITCH_AUTO_STRENGTH = 0.5;

// Other ideas cost this many seconds of ideas, once for each pitch.
export const PITCH_REDRAW_IDEA_SECONDS = 40;

// A sequel goes to the theme where the studio already has the most players. It is this many
// seconds of what the factory makes, all in one theme, and that theme gets more crowded.
export const SEQUEL_STOCK_SECONDS = 100;
export const SEQUEL_FLOOD = 0.25;
// A new genre is a game in one of the themes where the studio has the fewest games. This is how
// many themes that is, and which one of them is luck. It is this many seconds of what the factory
// makes, times what the theme is worth right now, and then the theme does to it what it does to
// every game. So it is great when the theme is in fashion and a waste when it is not.
export const NEW_GENRE_THEMES = 3;
export const NEW_GENRE_STOCK_SECONDS = 120;
// A polish pass takes out this share of the bugs and some of the grudge.
export const POLISH_BUG_SHARE = 0.6;
export const POLISH_GRUDGE = -4;
// A game for a brand pays this many seconds of income, and people hold it against the studio.
export const TIE_IN_CASH_SECONDS = 240;
export const TIE_IN_GRUDGE = 5;
// Asking the players gives this many seconds of data.
export const SURVEY_DATA_SECONDS = 90;

export interface PitchKindDef {
  name: string;
  // What it does, in one plain line for the card. The numbers are shown next to it.
  description: string;
  // Blanks: {game}, {theme}, {noun}, {brand}.
  titles: readonly string[];
  // The joke. One is picked for the card.
  texts: readonly string[];
  // What the log says when the player takes it. Blank: {title}.
  taken: readonly string[];
}

export const PITCH_BRANDS: readonly string[] = [
  "a bank",
  "a brand of oat milk",
  "a mattress company",
  "a tax app",
  "a chain of gyms",
  "a soda nobody likes",
  "a phone company",
  "a car insurance firm",
  "a brand of socks",
  "an airline",
  "a cereal",
  "a meal kit",
  "a dating app",
  "a toothpaste",
  "a parking app",
  "a streaming service",
];

export const PITCHES: Readonly<Record<PitchKindId, PitchKindDef>> = {
  sequel: {
    name: "Sequel",
    description:
      "More games in the theme where you have the most players. It works as well as that theme is worth right now, and it makes the theme more crowded.",
    titles: [
      "{game} 2",
      "{game}: The Return",
      "More {game}",
      "{game}, Again",
      "{game} Forever",
      "{game}: Part Two",
      "The Next {game}",
    ],
    texts: [
      "The same game, with a 2 on it. The 2 took a week.",
      "They liked it once. They will like it again. That is the whole deck.",
      "We keep the name and the icon. We change the color of the icon.",
      "Nobody asked for it. Nobody ever does. They buy it anyway.",
      "It is safe. The slide says safe four times.",
      "The first one has fans. Fans are people who can be sold a second one.",
      "One new level. The rest is the old levels in a new order.",
      "We already own the art. This is the main point of the pitch.",
    ],
    taken: [
      "You say yes to {title}. The designers look relieved. It is mostly done already.",
      "{title} goes ahead. The pitch was one slide. The slide was the old box art.",
      "You pick {title}. The fans are told. Both of them post about it.",
      "{title} is on. Somebody copies the old folder and renames it.",
      "You take the safe one. {title} ships with the same bugs, for old times' sake.",
      "{title} is go. The team that made the first one sighs and opens the old files.",
    ],
  },
  newGenre: {
    name: "New genre",
    description:
      "A game in one of the themes where you have the fewest games. The more that theme is in fashion, the bigger it lands. In a theme nobody wants it is close to nothing.",
    titles: [
      "{game}",
      "{game}, a {theme} game",
      "Project {game}",
      "{game} (working title)",
      "{game}, but for {noun}",
    ],
    texts: [
      "Nobody here has made one of these. The designer says that is the fun part.",
      "It is a risk. The slide has a picture of a rocket. Rockets go both ways.",
      "The whole team wants to make it. That is not the same as people wanting to play it.",
      "A new crowd, if they show up. An empty room, if they do not.",
      "The designer has wanted to make this since they were nine.",
      "There is a mood board. It is mostly {noun}.",
      "We know nothing about {noun}. We can learn. We have the internet.",
      "It is not like our other games. That is either the problem or the point.",
    ],
    taken: [
      "You say yes to {title}. The designer who pitched it has to sit down for a moment.",
      "{title} goes ahead. Nobody here has made one of these. Morale is strangely good.",
      "You pick {title}. The team learns a new genre by lunch. Most of one, at least.",
      "{title} is on. The mood board goes up on the wall. It stays there for a year.",
      "You take the risk. {title} ships to people who have never heard of you.",
      "{title} is go. Somebody orders books about it. Somebody reads one.",
    ],
  },
  polish: {
    name: "Polish pass",
    description:
      "No new game. The team fixes a large share of the bugs, and players forgive you a little. It is worth as much as the bugs hurt you right now.",
    titles: [
      "Fix the menu",
      "A sprint with no new features",
      "The bug week",
      "Make the buttons work",
      "Polish what we have",
      "The loading screen, at last",
      "Pay down the mess",
    ],
    texts: [
      "No new game. We fix the old ones. The designer is sorry to bring it up.",
      "The settings button has opened the shop for a year. We could fix that.",
      "It will not sell anything. It will stop some people from leaving.",
      "There is a list of bugs. It has chapters.",
      "Players say the games crash. The games do crash. We could look into that.",
      "A week of making things a little less bad. Nobody will thank us. They will stay.",
      "The save button does not save. This is the top item.",
      "It is not exciting. The slide says so in the title.",
    ],
    taken: [
      "You pick the boring one. A lot of bugs are gone by Friday. Nobody writes about it.",
      "The polish pass goes ahead. The settings button now opens the settings.",
      "You say yes to fixing things. The list of bugs loses a few chapters.",
      "A sprint with nothing new in it. The games crash less. The reviews say 'finally'.",
      "The team fixes what is there. One fix breaks two things. They fix those too.",
      "You choose polish. The save button saves. Players are moved. Some are confused.",
    ],
  },
  tieIn: {
    name: "Licensed tie-in",
    description:
      "A game for a brand. They pay a lot of cash at once. Players notice, and they hold it against you for a while.",
    titles: [
      "A game for {brand}",
      "{brand}: The Game",
      "The official game of {brand}",
      "An idle game with {brand} in it",
      "Brought to you by {brand}",
    ],
    texts: [
      "They pay up front. They have notes. The notes are about the logo.",
      "The money is good. The game is an ad you can tap.",
      "They want their logo on every screen. They will settle for most screens.",
      "The brand has one rule. Nothing in the game may be funny.",
      "It is not a game we would play. It is a check we would cash.",
      "Their brief is forty pages. The word fun is on none of them.",
      "They pay double if the mascot is in it. The mascot is a tooth.",
      "Players will know why we made it. They always know.",
    ],
    taken: [
      "You take the deal. {title} ships with a logo on every screen. The check clears.",
      "{title} goes ahead. The brand sends notes. Then more notes. Then the money.",
      "You say yes to the money. {title} is out. Players can tell. They say so.",
      "{title} is on. The client wants the logo bigger. It is now most of the game.",
      "You sign. {title} pays well. The reviews use the words 'sold out' a lot.",
      "{title} ships. It is an ad you can tap. The brand is thrilled. Nobody else is.",
    ],
  },
  survey: {
    name: "Player survey",
    description:
      "No new game. The team asks the players what they want and reads every answer. You get a lot of data at once.",
    titles: [
      "Ask the players",
      "Read every review",
      "The exit survey",
      "Watch people play",
      "A week in the forum",
      "One question at the start",
      "The big spreadsheet",
    ],
    texts: [
      "We could ask them what they want. We have never tried it.",
      "One question when they open the game. Most will answer to make it go away.",
      "Somebody reads all the reviews. All of them. We pay for the therapy.",
      "We watch ten people play. We are not allowed to help them. It is hard to watch.",
      "They tell us what they do. Then we look at what they really do.",
      "It makes no game. It makes a spreadsheet. The spreadsheet makes the next games.",
      "A survey. Five questions. The fifth is 'why are you still here'.",
      "The answers will hurt. The data is worth it.",
    ],
    taken: [
      "You ask the players. They answer. A lot of the answers are one word. It all counts.",
      "The survey goes out. Most people tap the first answer. That is data too.",
      "You say yes to asking. Somebody reads every review. They take Monday off.",
      "The team watches people play. Nobody finds the shop. This explains a lot.",
      "You pick the survey. The spreadsheet has ten thousand rows by lunch.",
      "You ask them what they want. They want fewer surveys. Noted, and counted.",
    ],
  },
};

// What the log says when the Generator answers in the player's place. Blank: {title}.
export const PITCH_AUTO_LINES: readonly string[] = [
  "The Generator picks {title}. It was first on the list. That was the reason.",
  "Nobody answers the pitch, so the Generator does. {title}. It does half the job.",
  "The Generator approves {title}. It did not read the slides. It wrote them.",
  "{title} goes ahead. The Generator pitched it to itself and said yes.",
  "The Generator takes {title}. It took the first one. It always takes the first one.",
  "A pitch waits. The Generator gets bored and picks {title}.",
  "{title} is approved by the Generator, in a meeting with the Generator.",
  "The Generator says yes to {title}. It would have said yes to anything on top.",
];

export const PITCH_REDRAW_LINES: readonly string[] = [
  "You send the designers back for other ideas. They take the sticky notes with them.",
  "None of these, you say. The designers nod. One of them writes 'none of these' down.",
  "You ask for other pitches. The whiteboard is wiped. It was a nice whiteboard.",
  "Back to the drawing board. The designers have one. It is a real board.",
  "You pass on all three. The designers go for a walk and come back with three more.",
  "You ask what else they have. They have more. They always have more.",
];
