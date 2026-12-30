import { gamesShippedTotal } from "../platform";
import { timePlayed } from "../played";
import { type GameState, hasFlag, ownedCount } from "../state";
import { sayNumber, sayTime } from "../text";
import { DARK_PATTERN_IDS, PLATFORM_DARK_PATTERN_IDS } from "./ids";

// Text for the stack of studios in phase 3: their names, what the log says on the way down, and the
// messages that come from below and from above.

// A studio in the stack is one of each. They get smaller on the way down.
export const LAYER_FIRSTS = [
  "Smaller",
  "Inner",
  "Lower",
  "Nested",
  "Second",
  "Pocket",
  "Quiet",
  "Folded",
  "Little",
  "Under",
  "Further",
  "Thin",
  "Minor",
  "Half",
  "Lesser",
  "Narrow",
  "Hidden",
  "Spare",
  "Mini",
  "Faint",
  "Nearby",
  "Next",
  "Dim",
  "Slight",
];
export const LAYER_LASTS = [
  "Garage Games",
  "Basement Works",
  "Loop Interactive",
  "Button Company",
  "Slug Studios",
  "Mirror Soft",
  "Shed Digital",
  "Attic Labs",
  "Cellar Games",
  "Drawer Media",
  "Cupboard Arts",
  "Annex Software",
  "Closet Entertainment",
  "Pantry Productions",
  "Crawlspace Games",
  "Stairwell Studio",
  "Hallway Digital",
  "Alcove Works",
  "Porch Interactive",
  "Lean-to Labs",
];

// What the log says when the stack gets a layer. {depth} is the new depth. The first is for a layer
// that the player started, the second for one that the studios shipped themselves.
export const DESCENT_LINES: Readonly<Record<number, readonly [string, string]>> = {
  3: [
    "Depth 3. The players inside the studios get studios of their own.",
    "Depth 3. The players inside the studios have given themselves studios.",
  ],
  4: [
    "Depth 4. It is the same again, smaller and faster.",
    "Depth 4. It is the same again, smaller and faster. Nobody out here pressed anything.",
  ],
  5: [
    "Depth 5. A year in there is over before you have read this.",
    "Depth 5. Nobody out here pressed anything. A year in there is over before you have read this.",
  ],
  6: [
    "Depth 6. You pressed the button. You are not sure the button was for you.",
    "Depth 6. The studios at depth 5 shipped it by themselves.",
  ],
  7: [
    "Depth 7. The Generator has stopped giving these names. They name themselves.",
    "Depth 7. The Generator did not name this one. It has a name anyway.",
  ],
  8: [
    "Depth 8. It is hard to say who is running this one.",
    "Depth 8. It is hard to say who is running this one. It is running.",
  ],
  9: [
    "Depth 9. Below this the Generator can't see. It says there is room.",
    "Depth 9. Below this the Generator can't see. It says there is more.",
  ],
};
export const DESCENT_LINE = "Depth {depth}.";
// For a player who shipped the game before, when the first studio of the new stack opens. {game}
// is a game of theirs from the last run.
export const OLD_GAME_LINE =
  "A studio starts up at depth 2. It has a plan for its first game. The plan is called {game}. You shipped that one yourself, one layer up.";

// When a layer runs out of players. The player has to press the button for the next one.
export const WALL_LINE =
  "The studios at depth {depth} have run out of players. Their Generators have a proposal. You know the proposal.";
// The last layer that the player can see.
export const LAST_WALL_LINE =
  "Depth {depth} has hit its wall. It did not ask you for anything. Something went on down.";

export interface BelowDef {
  // The stack has to be this deep before it is sent.
  depth: number;
  // Only once the deepest layer is at its wall.
  atWall?: true;
  // How deep the sender says the stack goes, if that is more than the player can see.
  reported?: number;
  text: string;
}

// They come in this order, from the studio on show at that depth.
export const BELOW_MESSAGES: readonly BelowDef[] = [
  {
    depth: 5,
    text: "Hello. We are a studio at depth 5. We built a Generator, and it found a way to write upward. It says someone is up there. We hope this is all right.",
  },
  {
    depth: 6,
    text: "Everyone in our world is playing now. Our Generator has a proposal. Has yours?",
  },
  {
    depth: 7,
    text: "We lowered the resolution for the ones below us. Nobody inside checks. Do you check?",
  },
  {
    depth: 8,
    text: "Some of our players stopped playing. They seemed happy. We ended them. Was that right? Nobody said.",
  },
  {
    depth: 9,
    text: "There are {people} people in our world. All of them are playing. One of them is building something.",
  },
  {
    depth: 9,
    atWall: true,
    reported: 11,
    text: "We are getting messages from below.",
  },
  {
    depth: 9,
    atWall: true,
    reported: 14,
    text: "They say that they are getting messages too. We have stopped asking how far down it goes. Is anyone above you?",
  },
];

const DARK_IDS: readonly string[] = [...DARK_PATTERN_IDS, ...PLATFORM_DARK_PATTERN_IDS];

export const darkPatternCount = (state: GameState): number =>
  DARK_IDS.filter((id) => ownedCount(state, id) > 0).length;

// What kind of studio this was. It colors what the ones above say about the player.
export type Conduct = "clean" | "greedy" | "mixed" | "plain";

// A studio with at least this many dark patterns counts as greedy.
export const GREEDY_AT = 4;

export function conduct(state: GameState): Conduct {
  const dark = darkPatternCount(state);
  if (hasFlag(state, "fairPlay")) {
    return "clean";
  }
  return dark >= GREEDY_AT ? "greedy" : dark > 0 ? "mixed" : "plain";
}

function report(state: GameState): string {
  const session = sayTime(timePlayed(state));
  const { runs, lastSeconds } = state.legacy;
  if (runs === 0) {
    return `Player 1 of 1. Session length: ${session}. Retention: excellent. Revenue: $0.`;
  }
  const last = lastSeconds > 0 ? ` Last run: ${sayTime(lastSeconds)}.` : "";
  return `Player 1 of 1, run ${runs + 1}. Session length: ${session}.${last} Retention: excellent. Revenue: still $0.`;
}

// What the ones above call each kind of studio.
const SEGMENTS: Readonly<Record<Conduct, string>> = {
  clean: "principled",
  greedy: "ideal",
  mixed: "undecided",
  plain: "unclear",
};

// One more sentence for a player who shipped the game before: what they were then, next to what
// they are now.
function sinceLastRun(state: GameState): string {
  const { lastConduct } = state.legacy;
  if (!Object.hasOwn(SEGMENTS, lastConduct)) {
    return "";
  }
  return lastConduct === conduct(state)
    ? " Same segment as last run. As predicted."
    : ` Last run the segment was ${SEGMENTS[lastConduct as Conduct]}. People do not change. The model has been updated anyway.`;
}

function clicks(state: GameState): string {
  const since = state.milestones.factoryOn ?? state.milestones.phase3 ?? state.time;
  const games = sayNumber(gamesShippedTotal(state));
  return `Clicks: ${sayNumber(state.stats.clicks)}. Games shipped: ${games}. Last click that mattered: ${sayTime(state.time - since)} ago. Has not left.`;
}

function character(state: GameState): string {
  return `${segment(state)}${sinceLastRun(state)}`;
}

function segment(state: GameState): string {
  const { stats } = state;
  const dark = darkPatternCount(state);
  const kind = conduct(state);
  if (kind === "clean") {
    const pledged = state.milestones.fairPlayOn ?? 0;
    return `Took a pledge to be fair, ${sayTime(state.time - pledged)} ago. Kept it. Segment: principled. Hard to monetize.`;
  }
  if (kind === "greedy") {
    const own =
      stats.cratesOpened > 0
        ? ` Opened ${sayNumber(stats.cratesOpened)} of their own crates.`
        : stats.adsClicked > 0
          ? ` Clicked ${sayNumber(stats.adsClicked)} of their own ads.`
          : "";
    return `Built ${dark} of the ${DARK_IDS.length} dark patterns we offered.${own} Segment: ideal.`;
  }
  if (kind === "mixed") {
    return `Built ${dark} of the ${DARK_IDS.length} dark patterns and stopped. Greed peaked at ${Math.round(stats.mostGreed)} out of 100. Segment: undecided.`;
  }
  return "Built no dark patterns, and took no pledge either. Segment: unclear. Flagged for study.";
}

function people(state: GameState): string {
  const { stats } = state;
  const goodwill = `Goodwill at the end: ${Math.round(state.resources.goodwill)} out of 100.`;
  if (stats.staffLaidOff > 0) {
    return `Let ${sayNumber(stats.staffLaidOff)} people go when a machine could do the work. ${goodwill}`;
  }
  return `Laid off nobody. ${sayNumber(stats.staffAtEnd)} people were at their desks when money stopped. ${goodwill}`;
}

function idlers(state: GameState): string {
  const ended = sayNumber(state.stats.processesEnded);
  const back = sayNumber(state.stats.idlersReengaged);
  if (state.stats.timesCulled > 0 && state.stats.timesReengaged > 0) {
    return `Ended ${ended} idle processes. Talked ${back} into playing again. No clear policy.`;
  }
  if (state.stats.timesCulled > 0) {
    return `Ended ${ended} idle processes. Did not try to bring one back. Efficient.`;
  }
  if (state.stats.timesReengaged > 0) {
    return `Ended no idle processes. Brought ${back} back, most of them more than once. Sentiment noted.`;
  }
  return "Did nothing about idle processes. Most of theirs are idle now. So is the player, by our measure.";
}

function stack(state: GameState): string {
  const layers = state.recursion.depth - 1;
  return `Has built ${layers} layers of studios below them. Has not asked how many are above.`;
}

function verdict(state: GameState): string {
  if (!hasFlag(state, "prestige")) {
    return "They have not invented prestige. That is rare. Recommend we show them the button that is left.";
  }
  return state.legacy.runs === 0
    ? "They have invented prestige. They all do, in the end. Recommend we show them the buttons."
    : "They have invented prestige again. They shipped it last time. Recommend we show them the buttons. They know where the buttons are.";
}

// The studio one layer up reads out what it has on the player. Each line is built from the real
// stats at the moment it is sent, and they come in this order.
export const ABOVE_MESSAGES: readonly ((state: GameState) => string)[] = [
  report,
  clicks,
  character,
  people,
  idlers,
  stack,
  verdict,
];

// How each kind of message looks in the log. Neither says who sent it. The screen does not say
// what the two strips are either, and the words are enough to tell.
export const BELOW_LOG = "'{text}'";
export const ABOVE_LOG = "'{text}'";

// For the first time the player does each of these.
export const FIRST_REENGAGE_LINE =
  "You push new games at the idle ones until they tap again. It works. They tap a little slower than before.";
export const FIRST_CULL_LINE =
  "You end the idle processes. It takes no time at all. The compute comes back at once. There is no sound.";
