import { gatesBuilt } from "../gates";
import { gamesShippedTotal } from "../platform";
import { timePlayed, timePlayedInAll } from "../played";
import type { GameState } from "../state";
import { sayTime } from "../text";
import type { FlagId } from "./flags";
import { FINAL_DEPTH } from "./recursion";

// Numbers and text for the two endings, and for what is left of a run after "Ship it".

// The achievements for shipping the game. shipIt() hands them to the next run, since the run they
// are earned in is over at that moment.
export const SHIPPED_ACHIEVEMENT = "shipped";
export const SHIPPED_TWICE_ACHIEVEMENT = "shippedTwice";

// How many names of games a shipped run hands to the next one. It is one for each layer of the
// stack that the player can see.
export const LEGACY_GAMES_KEPT = FINAL_DEPTH - 1;

export const TITLE = "Idle Game Maker";
// The title gets one of these at the start, and one more for each time the game was shipped.
export const TITLE_SUFFIX = ": The Idle Game";

// {title} is the name of the game that was shipped.
export const SHIP_LINES: readonly string[] = [
  "You ship it. It is called {title}. It has one player so far.",
  "You ship it again. It is called {title}. The reviews are in. There is one. It is yours.",
  "You ship it. {title}. Nobody above says anything. A number goes up somewhere.",
];

// The shutdown. Each layer goes dark this long after the one below it, deepest first.
export const SERVERS_FIRST_SECONDS = 4;
export const SERVERS_LAYER_SECONDS = 2.5;
// Then there is a pause this long before people look up.
export const SERVERS_PAUSE_SECONDS = 6;
// The share of the processes that are left which stop each second.
export const PROCESSES_STOP_PER_SECOND = 0.25;
// People put the phone down over this long. A headline comes every few seconds while they do.
export const PEOPLE_SECONDS = 66;
export const LET_GO_HEADLINE_SECONDS = 6;
// The page comes apart in steps. After a step that can be seen on the page, the next one waits
// STRIP_SECONDS, so that there is time to see it. After one that only takes a name off a list, it
// waits STRIP_QUICK_SECONDS.
export const STRIP_FIRST_SECONDS = 5;
export const STRIP_SECONDS = 3;
export const STRIP_QUICK_SECONDS = 1;
// The final numbers are on the screen for STATS_SECONDS before the last line. The screen shows
// them one by one, and takes its rhythm from these two: the rows are all out a little before
// LAST_WORD_SECONDS, then the ones above have one more thing to say, and that stands alone until
// the end of the stage. LAST_WORD_SECONDS is 60% of the stage, which is where the screen puts it.
export const STATS_SECONDS = 25;
export const LAST_WORD_SECONDS = 15;

export const LET_GO_LINE =
  "You shut the servers down. It is one command. It was always one command.";
// {studio} and {depth} are the layer that stops.
export const LAYER_STOP_LINE = "{studio} stops, at depth {depth}.";
export const BELOW_STOP_LINE = "Below depth {depth}, nothing answers.";
export const PROCESSES_STOP_LINE = "The last process finishes its level. It is not given another.";
export const PEOPLE_LINE =
  "Eight billion screens go dark at the same moment. For a while, nobody moves.";
export const PEOPLE_DONE_LINE =
  "Human attention captured: 0%. It is the first time you have liked a zero.";
export const STRIP_LINE = "The game takes itself apart. It does not need most of this.";
export const STATS_LINE = "These are the numbers. They have stopped.";
export const OVER_LINE =
  "There is one button left. It starts everything again. You do not have to press it.";

// The last thing that the studio one layer up has to say. The player has stopped playing, and to
// them that is one more idle process. What they do about it is what the player did about theirs.
export function lastWord(state: GameState): string {
  const { timesCulled, timesReengaged } = state.stats;
  const session = sayTime(timePlayedInAll(state));
  const idle = `Player 1 of 1 has gone idle. Session length: ${session}.`;
  if (timesCulled > 0 && timesReengaged === 0) {
    return `${idle} Their own policy for idle ones was to end them. We do not have a policy. We will leave them be.`;
  }
  if (timesReengaged > 0 && timesCulled === 0) {
    return `${idle} Their own policy for idle ones was to bring them back. We have left one button out, in case.`;
  }
  return `${idle} They never settled on a policy for idle ones. Neither have we.`;
}

// In this order. They are the headlines of phase 2, going the other way.
export const LET_GO_HEADLINES: readonly string[] = [
  "Servers quiet worldwide. Man on bus looks up. Bus arrives.",
  "Woman stands up from sofa. Reports knees.",
  "Weather report: people went and looked.",
  "Dog park loud again. Dogs relieved.",
  "Bakery open today, 9 to 5.",
  "Two strangers talk on train. Nobody calls anyone.",
  "Children very loud this summer.",
  "Productivity up 4% worldwide. Economists baffled.",
  "This newspaper is two people again. Hello.",
  "Town council approves second bench.",
  "Local studio makes no game. Weather mild.",
];

export interface StripStep {
  // What goes in this step, all at once. A flag that the player never had is passed over, and a
  // step with none of its flags left takes no time.
  flags: readonly FlagId[];
  // Does the page look different after it? Then it gets time to be looked at. The rest only take
  // a name off the list of what the studio knows, or change a rule that nobody is using any more.
  seen: boolean;
  // A line for the log, for a step that takes many things at once.
  log?: string;
}

const seen = (...flags: FlagId[]): StripStep => ({ flags, seen: true });
const unseen = (...flags: FlagId[]): StripStep => ({ flags, seen: false });

// The page comes apart in this order. What the stack did to the screen goes first, so that it is
// sharp again for a moment. Then the tricks, then the comforts, and the oldest things last. Story
// flags stay. Every other flag must be in here, and a test checks that.
//
// The split into seen and unseen is from reading the page as it is during the shutdown: the
// panels that need a running game are gone by then, and with them most of what the tricks and
// the comforts of phase 2 did.
export const STRIP_STEPS: readonly StripStep[] = [
  seen("compression"),
  // Skipped frames can hardly be told from the grid of the low resolution, so they go as one.
  seen("frameSkip", "lowResolution"),
  unseen("prestige"),
  // The times of the last run are next to the clock, and go with it.
  seen("runTimer", "ghost"),
  seen("leaderboard"),
  unseen("autoClicker"),
  {
    flags: [
      "sleepMode",
      "gemShop",
      "energy",
      "pushNotifications",
      "lootBoxes",
      "interstitialAds",
      "dailyBonus",
      "infiniteScroll",
    ],
    seen: false,
    log: "The tricks go first, all of them at once. There is nobody left to fall for them.",
  },
  // The statistics are on a tab that is rarely the open one, so they go with the comforts.
  {
    flags: ["prompts", "roadmap", "recommended", "sound", "hotkeys", "statistics"],
    seen: false,
    log: "Then the comforts. Nothing recommends anything. No key does anything.",
  },
  seen("settings"),
  seen("darkMode"),
  seen("newsTicker"),
  seen("tabs"),
  seen("fairPlay"),
  unseen("graphs"),
  // By now the tabs are gone and the cups with them, and the footer has not said a word about time
  // away since the ending began, so only the list of research gets shorter. They go as one, since a
  // fourth quick step in a row would be a long time in which the page does not change.
  unseen("achievements", "offlineProgress"),
  unseen("tutorial"),
  // The shadows are faint on a page this empty, so they go with the clock in the log.
  seen("juice", "timestamps"),
  unseen("bulkBuy"),
  // Nothing with a bar is left on the page by now.
  unseen("progressBars"),
  seen("rates"),
  unseen("tooltips"),
  seen("color"),
  seen("numberFormatting"),
];

// Every flag that the shutdown takes, in the order that it takes them.
export const STRIP_ORDER: readonly FlagId[] = STRIP_STEPS.flatMap(({ flags }) => flags);

export interface FinalStatDef {
  id: string;
  label: string;
  // How the UI should write the number.
  kind: "number" | "time" | "money";
  value: (state: GameState) => number;
  // Leave the row out when this says no.
  when?: (state: GameState) => boolean;
}

// What the last screen shows, in this order. Every number is for this run alone, and the one row
// that is not says so. Ask finalStats() in endings.ts for the rows that a game gets.
export const FINAL_STATS: readonly FinalStatDef[] = [
  { id: "time", label: "Time played", kind: "time", value: timePlayed },
  { id: "clicks", label: "Clicks", kind: "number", value: (state) => state.stats.clicks },
  {
    id: "code",
    label: "Lines of code",
    kind: "number",
    value: (state) => state.stats.codeWritten,
  },
  { id: "games", label: "Games shipped", kind: "number", value: gamesShippedTotal },
  {
    id: "cash",
    label: "Cash earned",
    kind: "money",
    value: (state) => state.stats.cashEarned,
  },
  {
    id: "people",
    label: "People who played",
    kind: "number",
    value: (state) => state.stats.peakPlayers,
  },
  {
    id: "hours",
    label: "Hours of their lives",
    kind: "number",
    value: (state) => state.stats.hoursPlayed,
  },
  {
    id: "staff",
    label: "People laid off",
    kind: "number",
    value: (state) => state.stats.staffLaidOff + state.stats.staffFired,
  },
  {
    id: "handedOver",
    label: "Kinds of machines handed over to people",
    kind: "number",
    value: gatesBuilt,
    when: (state) => gatesBuilt(state) > 0,
  },
  {
    id: "processes",
    label: "Synthetic players, at most",
    kind: "number",
    value: (state) => state.stats.mostProcesses,
  },
  {
    id: "ended",
    label: "Idle processes ended",
    kind: "number",
    value: (state) => state.stats.processesEnded,
  },
  {
    id: "depth",
    label: "Depth reached",
    kind: "number",
    value: (state) => state.recursion.depth,
  },
  {
    id: "runs",
    label: "Times shipped",
    kind: "number",
    value: (state) => state.legacy.runs,
  },
  {
    id: "allTime",
    label: "Time played, all runs",
    kind: "time",
    value: timePlayedInAll,
    when: (state) => state.legacy.runs > 0,
  },
  { id: "revenue", label: "Revenue, in the end", kind: "money", value: () => 0 },
];

// The most steps that any stage of the shutdown counts: a layer each, a headline each, or a part
// of the page each. A save with a higher count is damaged.
export const ENDING_STEPS_MOST = Math.max(FINAL_DEPTH, LET_GO_HEADLINES.length, STRIP_STEPS.length);
