import {
  FINAL_STATS,
  type FinalStatDef,
  LEGACY_GAMES_KEPT,
  LET_GO_LINE,
  SHIP_LINES,
  SHIPPED_ACHIEVEMENT,
  SHIPPED_TWICE_ACHIEVEMENT,
  TITLE,
  TITLE_SUFFIX,
} from "./content/endings";
import { conduct } from "./content/stack";
import { keepsakesAfter } from "./keepsakes";
import { addLog } from "./log";
import { timePlayed } from "./played";
import { nextRandom } from "./rng";
import { createInitialState, type GameState, type Legacy } from "./state";
import { fill } from "./text";

// The two endings, and what is left after them.

// The name of the game. It gets longer each time the player ships it.
export function gameTitle(state: GameState, runs = state.legacy.runs): string {
  return TITLE + TITLE_SUFFIX.repeat(runs + 1);
}

export interface FinalStat extends Pick<FinalStatDef, "id" | "label" | "kind"> {
  value: number;
}

// The numbers for the last screen. They do not move once the player has let them go: the clock
// stopped at that moment, commands are refused from then on, and nothing else runs.
export function finalStats(state: GameState): FinalStat[] {
  return FINAL_STATS.filter(({ when }) => when?.(state) ?? true).map(
    ({ id, label, kind, value }) => ({ id, label, kind, value: value(state) }),
  );
}

// The games of this run that the next one will find in the stack below it: the ones from the
// garage with the most players first, and then the last ones off the line.
function gamesToKeep(state: GameState): string[] {
  const own = state.games.toSorted((a, b) => b.peakPlayers - a.peakPlayers).map(({ name }) => name);
  const made = state.portfolio.recent.toReversed().map(({ name }) => name);
  return [...new Set([...own, ...made])].slice(0, LEGACY_GAMES_KEPT);
}

// Puts a new game in the place of this one. The state is changed in place, since the UI and the
// bots hold on to the object.
function restart(state: GameState, legacy: Legacy): void {
  const seed = Math.floor(nextRandom(state) * 2 ** 32);
  const fresh = createInitialState(seed);
  fresh.legacy = legacy;
  // What was earned before stays earned, and is not announced again.
  for (const id of legacy.achievements) {
    fresh.achievements[id] = 0;
  }
  for (const key of Object.keys(state)) {
    delete (state as unknown as Record<string, unknown>)[key];
  }
  Object.assign(state, fresh);
}

const earned = (state: GameState, more: readonly string[] = []): string[] => [
  ...new Set([...state.legacy.achievements, ...Object.keys(state.achievements), ...more]),
];

// "Ship it." The player starts again one layer down, and keeps very little: how often they did
// this, their achievements, and the time they played.
export function shipIt(state: GameState): void {
  const runs = state.legacy.runs + 1;
  const title = gameTitle(state);
  const line = SHIP_LINES[Math.min(runs, SHIP_LINES.length) - 1] ?? "";
  restart(state, {
    runs,
    achievements: earned(
      state,
      runs > 1 ? [SHIPPED_ACHIEVEMENT, SHIPPED_TWICE_ACHIEVEMENT] : [SHIPPED_ACHIEVEMENT],
    ),
    seconds: state.legacy.seconds + timePlayed(state),
    released: state.legacy.released,
    games: gamesToKeep(state),
    lastSeconds: timePlayed(state),
    lastConduct: conduct(state),
    // The new page starts with a card: one thing from this run to keep.
    keepsake: "",
    ...keepsakesAfter(state.legacy.kept),
    keptAt: 0,
    // A save from before there was a clock for these has only the times of the sim.
    lastMilestones: { ...state.milestones, ...state.playedAt },
  });
  // One layer down, the player is one of the studios on somebody's small screen. Those have a Write
  // code button that clicks itself.
  state.flags.autoClicker = true;
  addLog(state, fill(line, { title }), "story");
}

// "Let them go." From here on only the shutdown runs. See systems/shutdown.ts.
export function letThemGo(state: GameState): void {
  const now = state.time;
  state.ending = { startedAt: now, stage: "servers", stageAt: now, step: 0, nextAt: now };
  addLog(state, LET_GO_LINE, "story");
}

// After the end. It is a new game with nothing in it but the achievements, and the fact that this
// happened.
export function startAgain(state: GameState): void {
  restart(state, {
    runs: 0,
    achievements: earned(state),
    seconds: 0,
    released: state.legacy.released + 1,
    games: [],
    lastSeconds: 0,
    lastConduct: "",
    // Nothing comes along, and nobody asks. This one starts as quiet as the first.
    keepsake: "",
    keepsakeOffer: [],
    kept: [],
    keptAt: 0,
    lastMilestones: {},
  });
}
