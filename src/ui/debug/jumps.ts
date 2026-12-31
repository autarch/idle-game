import { applyCommand, type Command } from "../../sim/commands";
import { ONE_OFFS } from "../../sim/content";
import { EVENT_ANSWER_SECONDS, EVENTS } from "../../sim/content/events";
import { HUMANS } from "../../sim/content/factory";
import type { FlagId } from "../../sim/content/flags";
import { GATES } from "../../sim/content/gates";
import { DARK_PATTERN_IDS, PLATFORM_DARK_PATTERN_IDS } from "../../sim/content/ids";
import { MILESTONES } from "../../sim/content/milestones";
import { PLATFORM_RESEARCH } from "../../sim/content/platform";
import { NOTIFICATION_LINES } from "../../sim/content/platformDarkPatterns";
import { EXPANSIONS, FINAL_DEPTH, RECURSION_RESEARCH } from "../../sim/content/recursion";
import { RESEARCH } from "../../sim/content/research";
import type { OneOffDef } from "../../sim/content/types";
import { gateInfo } from "../../sim/gates";
import { designRate } from "../../sim/platform";
import { nextGameCode, playersAt, totalPlayers } from "../../sim/rates";
import { type EndingStage, type GameState, takeId } from "../../sim/state";
import { STEP, tick } from "../../sim/tick";

// Ways to get far into the game quickly. They come close to what a real game looks like at that
// point, but skip most of what happens on the way.

type MilestoneName = (typeof MILESTONES)[number]["id"];

// These say that something was built, so a jump that only opens the page must leave them alone.
const BUILT: ReadonlySet<string> = new Set<MilestoneName>([
  "foodAutomated",
  "upkeepAutomated",
  "medicineAutomated",
]);

// The table is in the order of the game, so everything before `end` has been seen by then.
function reveal(state: GameState, end: MilestoneName): void {
  for (const milestone of MILESTONES) {
    if (milestone.id === end) {
      return;
    }
    if ("reveal" in milestone && !BUILT.has(milestone.id)) {
      state.milestones[milestone.id] ??= state.time;
    }
  }
}

export const revealPhase1 = (state: GameState): void => reveal(state, "phase2");

// The dark ones are left out, so that the page shows what every player gets. The buttons for the
// flags add them one by one.
const DARK: ReadonlySet<FlagId> = new Set<FlagId>([
  "fairPlay",
  "dailyBonus",
  "interstitialAds",
  "lootBoxes",
  "pushNotifications",
  "energy",
  "gemShop",
  "sleepMode",
]);

function own(state: GameState, research: readonly OneOffDef[]): void {
  for (const { id, flags = [] } of research) {
    if (flags.some((flag) => DARK.has(flag))) {
      continue;
    }
    state.owned[id] = 1;
    for (const flag of flags) {
      state.flags[flag] = true;
    }
  }
}

// Buys the Engine for real, so that the page changes the way it does for a player.
export function enterPhase2(state: GameState): void {
  if (state.phase > 1) {
    return;
  }
  revealPhase1(state);
  own(
    state,
    RESEARCH.filter(({ id }) => id !== "gameEngine"),
  );
  for (const [id, count] of [
    ["autoCoder", 25],
    ["programmer", 12],
    ["designer", 6],
    ["tester", 5],
    ["marketer", 5],
  ] as const) {
    state.owned[id] = Math.max(state.owned[id] ?? 0, count);
  }
  for (let i = state.games.length; i < 5; i++) {
    state.resources.code += nextGameCode(state);
    applyCommand(state, { type: "shipGame" });
  }
  for (const [index, game] of state.games.entries()) {
    game.players = Math.max(game.players, 400 * (index + 1));
    game.peakPlayers = Math.max(game.peakPlayers, 2500);
  }
  state.resources.cash += 60_000;
  const engine = ONE_OFFS.find(({ id }) => id === "gameEngine");
  state.resources.ideas += engine?.cost.ideas ?? 0;
  state.resources.code += engine?.cost.code ?? 0;
  applyCommand(state, { type: "buyOneOff", id: "gameEngine" });
}

export function revealPhase2(state: GameState): void {
  enterPhase2(state);
  reveal(state, "phase3");
  own(state, PLATFORM_RESEARCH);
}

// Makes the crowd as large as it has to be, theme by theme. The factory will not hold it there for
// long, unless there is enough of it.
export function setAttention(state: GameState, share: number): void {
  revealPhase2(state);
  // The sim would pull the players back below a gate that is not built.
  for (const { id, level } of GATES) {
    if (level < share) {
      state.owned[id] = 1;
    }
  }
  const themes = Object.values(state.portfolio.themes);
  for (const theme of themes) {
    theme.players = Math.max(theme.players, 1);
  }
  for (let i = 0; i < 8; i++) {
    const factor = playersAt(share) / totalPlayers(state);
    for (const theme of themes) {
      const players = Math.min(HUMANS / themes.length, theme.players * factor);
      theme.stock *= players / theme.players;
      theme.players = players;
    }
  }
}

// The meter stands at the first gate that is not built, with half of what the gate costs.
export function holdAtNextGate(state: GameState): void {
  revealPhase2(state);
  const gate = gateInfo(state).next?.def;
  if (gate === undefined) {
    return;
  }
  state.owned.generator = 1;
  setAttention(state, gate.level * 0.995);
  // Enough games that they would go past it, and some to spare, since old games fade.
  const themes = Object.values(state.portfolio.themes);
  for (const theme of themes) {
    theme.stock = Math.max(theme.stock, 1);
  }
  for (let doublings = 0; doublings < 60 && !gateInfo(state).pushing; doublings++) {
    for (const theme of themes) {
      theme.stock *= 2;
    }
  }
  for (const theme of themes) {
    theme.stock *= 4;
  }
  for (const [resource, amount] of Object.entries(gate.cost)) {
    state.resources[resource as keyof GameState["resources"]] = amount / 2;
  }
  tick(state, STEP);
}

// Most research waits until enough of what comes before it is done.
function research(state: GameState, id: string): void {
  own(
    state,
    RESEARCH.slice(
      0,
      RESEARCH.findIndex((def) => def.id === id),
    ),
  );
  buy(state, id);
}

export function explainNumbers(state: GameState): void {
  // Two are enough for this one, and a page that is still plain is what there is to look at.
  own(state, RESEARCH.slice(0, 2));
  buy(state, "tooltips");
  // The milestone is reached in a tick.
  tick(state, STEP);
}

// Leaves a stale game behind, since updates only go to those.
export function updateAlone(state: GameState): void {
  reveal(state, "autoUpdatesOn");
  state.milestones.autoUpdatesRevealed ??= state.time;
  research(state, "autoUpdates");
  for (let i = state.games.length; i < 3; i++) {
    state.resources.code += nextGameCode(state);
    applyCommand(state, { type: "shipGame" });
  }
  for (const game of state.games.slice(0, 2)) {
    game.freshness = 0.2;
    game.players = Math.max(game.players, 500);
  }
  tick(state, STEP);
}

export function designWith(state: GameState, designers: number): void {
  revealPhase2(state);
  // It would design everything, whatever the number of designers is.
  delete state.owned.generatorDesign;
  state.owned.designer = designers;
  tick(state, STEP);
}

// Leaves the last step to the sim, so that the ideas come out the way they do in a game.
export function pitchReady(state: GameState): void {
  if (state.phase !== 2) {
    revealPhase2(state);
  }
  state.milestones.designRevealed ??= state.time;
  state.owned.buildServer ??= 1;
  if (designRate(state) <= 0) {
    state.owned.designer = 1;
  }
  state.pitch.offer = null;
  state.pitch.progress = 1;
  tick(state, STEP);
}

export function startEvent(state: GameState): void {
  if (state.phase !== 2) {
    return;
  }
  const event = EVENTS[Math.floor(state.time) % EVENTS.length];
  if (event !== undefined) {
    state.event = {
      id: takeId(state),
      event: event.id,
      openedAt: state.time,
      answerBy: state.time + EVENT_ANSWER_SECONDS,
    };
  }
}

export function notify(state: GameState): void {
  const id = takeId(state);
  const text = NOTIFICATION_LINES[id % NOTIFICATION_LINES.length] ?? "";
  state.notifications.push({ id, time: state.time, text });
}

// From here on, phase 3. These jumps run the sim for a moment, since most of what they need only
// happens in a tick.

export function enterPhase3(state: GameState): void {
  if (state.phase > 2) {
    return;
  }
  setAttention(state, 1);
  state.owned.gpu = Math.max(state.owned.gpu ?? 0, 40);
  tick(state, STEP);
}

const run = (state: GameState, seconds: number) => {
  for (let i = 0; i < seconds / STEP; i++) {
    tick(state, STEP);
  }
};

const buy = (state: GameState, id: string) => {
  const def = ONE_OFFS.find((one) => one.id === id);
  if (def === undefined || (state.owned[id] ?? 0) > 0) {
    return;
  }
  for (const [resource, amount] of Object.entries(def.cost)) {
    state.resources[resource as keyof GameState["resources"]] += amount;
  }
  applyCommand(state, { type: "buyOneOff", id });
};

export function startBots(state: GameState): void {
  enterPhase3(state);
  if (state.recursion.open) {
    return;
  }
  state.milestones.generatorProposes ??= state.time;
  buy(state, "syntheticPlayers");
  reveal(state, "idlersRevealed");
  run(state, 60);
  state.resources.compute += 5e7;
}

// Everything that can be bought before the first layer, apart from the layer itself.
const BEFORE_DEPTH: readonly string[] = [
  ...EXPANSIONS.map(({ id }) => id),
  "autoClicker",
  "autoClickerAgain",
  "idleDetection",
  "leaderboards",
  "runTimer",
];

export function goToWall(state: GameState): void {
  startBots(state);
  reveal(state, "wallReached");
  for (const id of BEFORE_DEPTH) {
    buy(state, id);
  }
  if (state.recursion.depth === 1) {
    state.recursion.progress = Math.max(state.recursion.progress, 0.9995);
  }
  run(state, 30);
  state.resources.compute += 2e10;
}

// Takes the stack down to this depth, with a little of the new layer already played.
export function goToDepth(state: GameState, depth: number): void {
  goToWall(state);
  const { recursion } = state;
  if (recursion.depth < 2) {
    recursion.progress = 1;
    tick(state, STEP);
    buy(state, "studioSimulator");
    tick(state, STEP);
  }
  // The messages wait, so that a jump does not use them up on the way down.
  const next = recursion.nextMessageAt;
  recursion.nextMessageAt = Infinity;
  while (recursion.depth < Math.min(depth, FINAL_DEPTH)) {
    for (const def of RECURSION_RESEARCH) {
      if (def.visibleWhen(state)) {
        buy(state, def.id);
      }
    }
    recursion.progress = 1;
    tick(state, STEP);
    // Once the studios ship themselves, the only way down is to sign for the next one.
    const down: Command = state.recursion.charter.offer
      ? { type: "signCharter", index: 0 }
      : { type: "goDeeper" };
    if (state.recursion.depth < depth && !applyCommand(state, down)) {
      state.resources.compute += 1e12;
      applyCommand(state, down);
    }
    run(state, 2);
  }
  recursion.nextMessageAt = Number.isFinite(next) ? next : state.time;
  reveal(state, "belowFirst");
  state.resources.compute += 2e10;
}

// Three drafts on the table. Each press puts down new ones, and the layer goes on from there.
export function charterReady(state: GameState): void {
  if (state.recursion.depth < 4) {
    goToDepth(state, 4);
  }
  if (state.recursion.depth >= FINAL_DEPTH) {
    return;
  }
  buy(state, "studioPrestige");
  state.recursion.charter.offer = null;
  state.recursion.charter.waited = 0;
  state.recursion.progress = 1;
  tick(state, STEP);
}

// The last layer that can be seen is done, and the one below it has begun to fill.
export function pastTheLastWall(state: GameState): void {
  goToDepth(state, FINAL_DEPTH);
  state.recursion.progress = 1;
  // Nobody gets here with players that know nothing and a machine this small. With those the next
  // layer never fills before the message comes anyway.
  state.recursion.skill = Math.max(state.recursion.skill, 0.95);
  state.owned.gpu = Math.max(state.owned.gpu ?? 0, 65);
  tick(state, STEP);
}

// Many of them stopped playing, and then they were ended, and the rest saw it.
export function makeWary(state: GameState): void {
  startBots(state);
  const { recursion } = state;
  // A third of them, which is far more than most players let it come to.
  const gone = recursion.processes / 3;
  recursion.processes -= gone;
  recursion.idlers += gone;
  applyCommand(state, { type: "cullIdlers" });
  tick(state, STEP);
}

// The next message that is due, from whichever side it comes.
export function nextMessage(state: GameState): void {
  if (state.recursion.depth < 5) {
    goToDepth(state, 5);
  }
  const { recursion } = state;
  const before = recursion.below + recursion.above;
  // Some of them wait for a depth or for a wall.
  for (let tries = 0; tries < 8 && recursion.below + recursion.above === before; tries++) {
    if (recursion.choice) {
      return;
    }
    recursion.nextMessageAt = 0;
    tick(state, STEP);
    if (recursion.below + recursion.above === before) {
      if (recursion.depth < FINAL_DEPTH) {
        goToDepth(state, recursion.depth + 1);
      } else {
        recursion.progress = 1;
      }
    }
  }
}

export function firstFromAbove(state: GameState): void {
  for (let tries = 0; tries < 40 && state.recursion.above === 0; tries++) {
    nextMessage(state);
  }
}

export function openFinalChoice(state: GameState): void {
  for (let tries = 0; tries < 60 && !state.recursion.choice; tries++) {
    nextMessage(state);
    state.recursion.nextMessageAt = 0;
    tick(state, STEP);
  }
}

// Lets them go, and runs the shutdown until this stage begins.
export function goToEnding(state: GameState, stage: EndingStage): void {
  if (state.ending === null) {
    openFinalChoice(state);
    applyCommand(state, { type: "letThemGo" });
  }
  for (let ticks = 0; ticks < 6000 && state.ending !== null; ticks++) {
    if (state.ending.stage === stage || state.ending.stage === "over") {
      return;
    }
    tick(state, STEP);
  }
}

// How far the deepest studio is on the way to its wall, to look at each of its ages.
export function setLayerProgress(state: GameState, progress: number): void {
  if (state.recursion.depth < 2) {
    goToDepth(state, 2);
  }
  state.recursion.progress = progress;
}

// The studio that bought every trick. In a real game the pledge and the tricks rule each other
// out, so the pledge goes.
export function goGreedy(state: GameState): void {
  const tricks: readonly string[] = [...DARK_PATTERN_IDS, ...PLATFORM_DARK_PATTERN_IDS];
  delete state.owned.fairPlayPledge;
  delete state.flags.fairPlay;
  for (const def of ONE_OFFS) {
    if (tricks.includes(def.id)) {
      state.owned[def.id] = 1;
      for (const flag of def.flags ?? []) {
        state.flags[flag] = true;
      }
    }
  }
}
