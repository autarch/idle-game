import { applyCommand } from "../src/sim/commands";
import { CHARTER_WAIT_SECONDS } from "../src/sim/content/charters";
import { HUMANS } from "../src/sim/content/factory";
import { GATE_IDS } from "../src/sim/content/gates";
import { THEME_IDS } from "../src/sim/content/ids";
import { MILESTONES, type MilestoneId } from "../src/sim/content/milestones";
import { FINAL_DEPTH } from "../src/sim/content/recursion";
import { ABOVE_MESSAGES, BELOW_MESSAGES } from "../src/sim/content/stack";
import { nextGameCode } from "../src/sim/rates";
import { createInitialState, type GameState } from "../src/sim/state";
import type { Presence } from "../src/sim/systems/types";
import { STEP, tick } from "../src/sim/tick";

// A new game in which everything in phase 1 has already shown up, so that a test can use any command
// without playing its way there.
export function revealedState(seed = 1): GameState {
  const state = createInitialState(seed);
  for (const { id } of MILESTONES) {
    if (id === "phase2") {
      break;
    }
    state.milestones[id] = 0;
  }
  return state;
}

// The same, for phase 2. It is a clean slate with the portfolio open, all of the panels on the
// screen, and no research done. The rivals have not arrived yet.
export function phase2State(seed = 1): GameState {
  const state = revealedState(seed);
  state.phase = 2;
  state.owned.gameEngine = 1;
  // The greed panel is on the screen, and this is what puts it there.
  state.owned.priceTags = 1;
  for (const { id } of MILESTONES) {
    if (id === "phase3") {
      break;
    }
    if (id !== "rivalsRevealed" && id !== "eventsBegin") {
      state.milestones[id] = 0;
    }
  }
  tick(state, STEP);
  return state;
}

export function shipOne(state: GameState): GameState {
  state.resources.code += nextGameCode(state);
  applyCommand(state, { type: "shipGame" });
  return state;
}

export function runFor(
  state: GameState,
  seconds: number,
  step = STEP,
  presence: Presence = "player",
): GameState {
  for (let i = 0; i < Math.round(seconds / step); i++) {
    tick(state, step, presence);
  }
  return state;
}

// For every test that lets a bot play. Such a test takes a few seconds alone, and much longer when
// the machine is busy, so the usual limit of 5 seconds is too short. The slowest ones take a
// minute when the whole suite runs on a machine that does other things too.
export const BOT_TIMEOUT = 120_000;

// Builds every gate of the attention meter, for a studio that is meant to be past them.
export function buildGates(state: GameState): void {
  for (const id of GATE_IDS) {
    state.owned[id] = 1;
  }
}

// The first moment of phase 3: everyone plays, cash is dead, and the Generator has not said
// anything yet. The studio has some hardware, the news ticker, and offline progress.
export function phase3State(seed = 1): GameState {
  const state = phase2State(seed);
  Object.assign(state.owned, { analytics: 1, gpu: 40 });
  buildGates(state);
  Object.assign(state.flags, { newsTicker: true, offlineProgress: true, statistics: true });
  for (const id of THEME_IDS) {
    state.portfolio.themes[id].players = HUMANS / THEME_IDS.length;
  }
  tick(state, STEP);
  if (state.phase !== 3) {
    throw new Error("phase3State did not get to phase 3");
  }
  return state;
}

// Phase 3 with the bots running and the sliders, the list of places, and the idlers on the screen.
// There is compute to spend, and the first processes have had time to start.
export function recursionState(seed = 1): GameState {
  return fromCache(RECURSION_STATES, seed, makeRecursionState);
}

// A minute of play goes into each of these, and some tests ask for a hundred of them. The state is
// plain data, so a copy of one that was made before is the same thing.
const RECURSION_STATES = new Map<number, GameState>();
const FINAL_CHOICE_STATES = new Map<number, GameState>();

function fromCache(
  cache: Map<number, GameState>,
  seed: number,
  make: (seed: number) => GameState,
): GameState {
  let made = cache.get(seed);
  if (made === undefined) {
    made = make(seed);
    cache.set(seed, made);
  }
  return structuredClone(made);
}

function makeRecursionState(seed: number): GameState {
  const state = phase3State(seed);
  state.milestones.generatorProposes = state.time;
  state.resources.data = 1e9;
  if (!applyCommand(state, { type: "buyOneOff", id: "syntheticPlayers" })) {
    throw new Error("recursionState could not start the bots");
  }
  for (const id of ["syntheticOn", "splitRevealed", "expansionRevealed", "idlersRevealed"]) {
    state.milestones[id as MilestoneId] = state.time;
  }
  runFor(state, 60);
  state.resources.compute = 1e12;
  return state;
}

// The same, at the bottom of the stack, with prestige, and with the last two buttons on the screen.
export function finalChoiceState(seed = 1): GameState {
  return fromCache(FINAL_CHOICE_STATES, seed, makeFinalChoiceState);
}

function makeFinalChoiceState(seed: number): GameState {
  const state = recursionState(seed);
  for (const id of ["studioSimulator", "lowResolution", "frameSkip", "studioPrestige"]) {
    state.owned[id] = 1;
  }
  Object.assign(state.flags, { lowResolution: true, frameSkip: true, prestige: true });
  state.recursion.progress = 1;
  // Nothing is said on the way down, so that a test can start the messages from the top.
  state.recursion.nextMessageAt = Infinity;
  // Every layer starts at its wall here, and the stack goes down as fast as it can. Nobody signs
  // a charter on the way, so every layer is a plain one.
  for (let i = 0; i < 4 * FINAL_DEPTH && state.recursion.depth < FINAL_DEPTH; i++) {
    tick(state, STEP);
    state.recursion.progress = 1;
    if (state.recursion.charter.offer !== null) {
      state.recursion.charter.waited = CHARTER_WAIT_SECONDS;
    }
  }
  state.stats.chartersUnsigned = 0;
  state.recursion.below = BELOW_MESSAGES.length;
  state.recursion.above = ABOVE_MESSAGES.length;
  state.recursion.nextMessageAt = 0;
  tick(state, STEP);
  if (!state.recursion.choice || state.recursion.depth !== FINAL_DEPTH) {
    throw new Error("finalChoiceState did not get to the final choice");
  }
  return state;
}
