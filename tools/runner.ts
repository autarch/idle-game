import { applyCommand } from "../src/sim/commands";
import type { MilestoneId } from "../src/sim/content/milestones";
import { MILESTONES, type MilestoneDef } from "../src/sim/content/milestones";
import { researchCount } from "../src/sim/content/research";
import { reached } from "../src/sim/milestones";
import { createInitialState, type GameState, ownedCount } from "../src/sim/state";
import { STEP, tick } from "../src/sim/tick";
import { canBuySomething, type Policy } from "./policies";

export interface RunOptions {
  seed: number;
  policy: Policy;
  maxSeconds: number;
  // Stop early, as soon as this is reached.
  until?: MilestoneId;
  // Stop early, as soon as this says so.
  stop?: (state: GameState) => boolean;
  // Called about once per second of sim time.
  watch?: (state: GameState) => void;
  // A game in progress to play on from. It is changed in place.
  from?: GameState;
  // Seconds of sim time per tick. Live play uses STEP, and so does a run that is not told
  // otherwise. A larger step is faster and a little less exact, which is fine for comparing two
  // ways to play.
  step?: number;
  // Makes the player for the next run, after "Ship it". Without it the game is not played on, since
  // a player keeps notes about the run it is in.
  renew?: () => Policy;
}

export interface Gap {
  from: number;
  to: number;
  seconds: number;
}

export function run(options: RunOptions): GameState {
  const { seed, maxSeconds, until, stop, watch, from, renew, step = STEP } = options;
  const ticksPerWatch = Math.max(1, Math.round(1 / step));
  const state = from ?? createInitialState(seed);
  let { policy } = options;
  let runs = state.legacy.runs;
  for (let ticks = 0; state.time < maxSeconds; ticks++) {
    if ((until !== undefined && reached(state, until)) || stop?.(state) === true) {
      break;
    }
    if (ticks % ticksPerWatch === 0) {
      watch?.(state);
    }
    for (const command of policy.act(state)) {
      applyCommand(state, command);
    }
    if (state.legacy.runs !== runs) {
      // The game was shipped. This is a new one, and the clock is back at zero.
      if (renew === undefined) {
        break;
      }
      runs = state.legacy.runs;
      policy = renew();
    }
    // Nothing moves after the end, so the clock would never get there.
    if (state.ending?.stage === "over") {
      break;
    }
    tick(state, step);
  }
  return state;
}

const bought = (state: GameState) =>
  state.stats.gamesShipped +
  state.stats.staffHired +
  ownedCount(state, "autoCoder") +
  researchCount(state);

// Finds the longest time in which there was nothing the player could buy. Policies often buy a
// thing on the same tick that they can afford it, so a purchase counts too. Only looks at phase 1, and
// only from the first game on. Before that there is nothing to buy by design, and the time to the
// first game has its own check.
export function dryWatcher(): { watch: (state: GameState) => void; longest: () => Gap } {
  let since = 0;
  let boughtBefore = 0;
  let longest: Gap = { from: 0, to: 0, seconds: 0 };
  return {
    watch: (state) => {
      if (state.phase > 1) {
        return;
      }
      if (state.stats.gamesShipped === 0) {
        since = state.time;
        return;
      }
      if (state.time - since > longest.seconds) {
        longest = { from: since, to: state.time, seconds: state.time - since };
      }
      const boughtNow = bought(state);
      if (boughtNow !== boughtBefore || canBuySomething(state)) {
        boughtBefore = boughtNow;
        since = state.time;
      }
    },
    longest: () => longest,
  };
}

// The longest time between two of these moments in which nothing new showed up on the screen.
export function longestRevealGap(state: GameState, start = 0, end = Infinity): Gap {
  const times = (MILESTONES as readonly MilestoneDef[])
    .filter(({ reveal }) => reveal)
    .flatMap(({ id }) => state.milestones[id] ?? [])
    .filter((time) => time > start && time <= end)
    .toSorted((a, b) => a - b);
  let longest: Gap = { from: 0, to: 0, seconds: 0 };
  let from = start;
  for (const to of times) {
    if (to - from > longest.seconds) {
      longest = { from, to, seconds: to - from };
    }
    from = to;
  }
  return longest;
}
