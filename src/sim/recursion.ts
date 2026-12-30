import { CHARTERS, type CharterDef } from "./content/charters";
import { HUMANS } from "./content/factory";
import type { CharterId } from "./content/ids";
import {
  BOREDOM_PER_SECOND,
  DEEPER_COST,
  DEEPER_COST_GROWTH,
  FINAL_DEPTH,
  FUN_MAX,
  FUN_MIN,
  IDLE_DETECTION_ID,
  JADED_BOREDOM,
  JADED_MAX,
  JADED_PER_REENGAGE,
  LAYER_ENGAGEMENT,
  LAYER_OVERHEAD,
  LAYER_WORK,
  NOVELTY_SECONDS,
  PROCESS_COST,
  REENGAGE_SECONDS,
  SKILL_MIN,
  WARY_COST,
  WARY_MAX,
  WARY_PER_CULL,
} from "./content/recursion";
import {
  LAYER_ATTENTION_POWER,
  LAYER_CASH_DIGITS,
  LAYER_CLICKS_MAX,
  LAYER_CLICKS_PER_SECOND,
  LAYER_CODE_DIGITS,
  LAYER_CODE_START,
  LAYER_FIRST_GAME_AT,
  LAYER_GAMES_DIGITS,
  LAYER_GENERATOR_AT,
  LAYER_JITTER_DIGITS,
  LAYER_JITTER_STAFF,
  LAYER_KIND_FIRST,
  LAYER_KINDS,
  LAYER_PEOPLE_DIVISOR,
  LAYER_PEOPLE_MIN,
  LAYER_PHASE2_AT,
  LAYER_PHASE3_AT,
  LAYER_RELEASE_SECONDS,
  LAYER_SPEED,
  LAYER_STAFF_AT,
  LAYER_STAFF_MOST,
  type LayerKind,
  type LayerKindDef,
  LEADERBOARD_ABOVE,
  LEADERBOARD_YOU,
} from "./content/stackShape";
import { type Derived, derive } from "./derived";
import { computeRate } from "./platform";
import { hashUnit } from "./rng";
import { type GameState, hasFlag, type Layer, ownedCount, type Phase, type SplitId } from "./state";
import { hashText } from "./text";

export { autoClickRate } from "./rates";

// The formulas of phase 3. They work like the ones in rates.ts and platform.ts: the systems and the
// UI both use them, and derive(state) can be passed in if you need several.

// The share of all compute that goes to one of the three jobs, from 0 to 1.
export function splitShare(state: GameState, id: SplitId): number {
  return state.recursion.split[id] / 100;
}

// Compute per second for one of the three jobs. What goes to "build" is what the player gets to
// spend.
export function splitCompute(state: GameState, id: SplitId, derived = derive(state)): number {
  return state.recursion.open ? computeRate(state, derived) * splitShare(state, id) : 0;
}

// Compute per second that ends up in the bank, in every phase. This is how fast the number at the top
// of the screen grows. computeRate is all of it, before the sliders share it out.
export function computeKeptRate(state: GameState, derived = derive(state)): number {
  return state.recursion.open ? splitCompute(state, "build", derived) : computeRate(state, derived);
}

// The charter that the deepest layer is run by, or nothing for a plain layer. The deepest layer is
// the one that is being played, so this is the only charter that changes a number.
export function charterNow(state: GameState): CharterDef | undefined {
  const id = state.recursion.layers.at(-1)?.charter;
  return id === undefined || id === "" ? undefined : CHARTERS[id];
}

// How many processes' worth of compute each layer below the first adds to the bill of one process.
export function layerOverhead(derived: Derived): number {
  return LAYER_OVERHEAD * derived.overheadMult;
}

// Compute per second that one process needs. A process at depth 3 runs a studio whose players run
// studios, and all of that is on its bill.
export function processCost(
  state: GameState,
  derived = derive(state),
  depth = state.recursion.depth,
): number {
  // A charter is for one layer. Asked about another depth, this is what a plain layer costs.
  const charter = depth === state.recursion.depth ? (charterNow(state)?.costMult ?? 1) : 1;
  return PROCESS_COST * (1 + layerOverhead(derived) * (depth - 1)) * charter;
}

// How many processes the compute for players can run.
export function processRoom(state: GameState, derived = derive(state)): number {
  return splitCompute(state, "players", derived) / processCost(state, derived);
}

// The ones that play and the ones that are idle. Both use compute.
export function allProcesses(state: GameState): number {
  return state.recursion.processes + state.recursion.idlers;
}

// The share of all processes that have stopped playing, from 0 to 1.
export function idleShare(state: GameState): number {
  const all = allProcesses(state);
  return all > 0 ? state.recursion.idlers / all : 0;
}

// What a process gets out of its games, from 0 to FUN_MAX. 1 is when games get as much compute as
// players do. It goes with the square root, so the first games matter most.
export function fun(state: GameState): number {
  const { games, players } = state.recursion.split;
  if (games <= 0) {
    return 0;
  }
  return players <= 0 ? FUN_MAX : Math.min(FUN_MAX, Math.sqrt(games / players));
}

// How new this depth still is to the bots, from 1 down to 0. They do not get bored of what is new.
export function novelty(state: GameState): number {
  if (charterNow(state)?.novelty === false) {
    return 0;
  }
  return Math.exp(-Math.max(0, state.time - state.recursion.depthAt) / NOVELTY_SECONDS);
}

// How much sooner a crowd that is this jaded gets bored, next to one that was never asked back.
export function jadedMult(jaded: number): number {
  return 1 + JADED_BOREDOM * jaded;
}

// The share of the playing processes that go idle each second.
export function boredomRate(state: GameState, derived = derive(state)): number {
  const jaded = jadedMult(state.recursion.jaded);
  const stale = (1 - novelty(state)) ** 2;
  const charter = charterNow(state)?.boredomMult ?? 1;
  return (
    (BOREDOM_PER_SECOND * stale * jaded * derived.boredomMult * charter) /
    Math.max(FUN_MIN, fun(state))
  );
}

// How well a crowd that is this wary plays, next to one that never saw a process ended.
export function waryMult(wary: number): number {
  return 1 - WARY_COST * (Math.min(WARY_MAX, Math.max(0, wary)) / WARY_MAX) ** 2;
}

// What a process is worth at this depth, next to one that plays plain games.
export function depthMult(depth: number): number {
  return LAYER_ENGAGEMENT ** (depth - 1);
}

// How well the processes play, next to fully trained ones.
export function skillMult(state: GameState): number {
  return SKILL_MIN + (1 - SKILL_MIN) * state.recursion.skill;
}

// What the charter of the deepest layer does to what a process is worth.
export function charterMult(state: GameState): number {
  return charterNow(state)?.engagementMult ?? 1;
}

// Cycles of attention that one playing process gives each second.
export function cyclesPerProcess(state: GameState, derived = derive(state)): number {
  const { depth, wary } = state.recursion;
  return (
    fun(state) *
    skillMult(state) *
    waryMult(wary) *
    depthMult(depth) *
    charterMult(state) *
    derived.engagementMult
  );
}

// Cycles of attention captured each second. This is the number that phase 3 is about.
export function engagementRate(state: GameState, derived = derive(state)): number {
  if (!state.recursion.open || state.ending !== null) {
    return 0;
  }
  return state.recursion.processes * cyclesPerProcess(state, derived);
}

// The cycles it takes for the layer at this depth to run out of players.
export function layerWork(depth: number): number {
  const index = Math.min(LAYER_WORK.length, Math.max(1, depth)) - 1;
  return LAYER_WORK[index] ?? Infinity;
}

// The cycles that the deepest layer takes, as it is run right now. A charter can move its wall.
export function wallWork(state: GameState): number {
  return layerWork(state.recursion.depth) * (charterNow(state)?.workMult ?? 1);
}

// Has the deepest layer run out of players?
export function atWall(state: GameState): boolean {
  return state.recursion.open && state.recursion.progress >= 1;
}

// Seconds until the deepest layer hits its wall. Infinity when nothing plays.
//
// The first layer starts with a handful of bots and ends with billions, so the speed of today says
// hours when it is minutes. How much of the way was done in how much time says how fast the speed
// grows: progress that goes with time to the power `growth` has a speed of growth * progress / time.
// A steady speed has a growth of 1, and then this is what is left over the speed.
export function secondsToWall(state: GameState, derived = derive(state)): number {
  const { progress, depthAt } = state.recursion;
  if (progress >= 1) {
    return 0;
  }
  const speed = engagementRate(state, derived) / wallWork(state);
  if (speed <= 0) {
    return Infinity;
  }
  if (progress <= 0) {
    return 1 / speed;
  }
  const growth = Math.max(1, (speed * (state.time - depthAt)) / progress);
  return ((growth * progress) / speed) * (progress ** (-1 / growth) - 1);
}

// What it costs to talk all the idle processes into playing again. It is more each time.
export function reengageCost(state: GameState, derived = derive(state)): number {
  const { idlers, jaded } = state.recursion;
  return Math.ceil(idlers * processCost(state, derived) * REENGAGE_SECONDS * (1 + jaded));
}

// How jaded the crowd is right after all the idle ones were brought back.
export function jadedAfterReengage(state: GameState): number {
  const { jaded } = state.recursion;
  return Math.min(JADED_MAX, jaded + JADED_PER_REENGAGE * idleShare(state));
}

// How wary the ones that are left are right after all the idle ones were ended.
export function waryAfterCull(state: GameState): number {
  return Math.min(WARY_MAX, state.recursion.wary + WARY_PER_CULL * idleShare(state));
}

// How wary they are right after a layer starts with this charter. A charter that forgives only
// forgives what was there when its draft was written (`forgivable`). What came after that is from
// processes that were ended with the draft on the table, and it stays.
export function waryAfterCharter(wary: number, def: CharterDef, forgivable = wary): number {
  const added = Math.min(WARY_MAX, wary + def.waryAdd);
  return added - Math.min(added, Math.max(0, forgivable)) * (1 - def.waryKept);
}

// What each of the two things that can be done about the idle ones costs, in numbers that the
// screen can show next to the buttons. Neither is free, and the costs are not of the same kind.
export interface IdlerChoice {
  // Bringing them back: the compute it takes now, and how much sooner the crowd gets bored, now
  // and after, next to a crowd that was never asked back. 1.2 is 20% sooner.
  backCost: number;
  boredomNow: number;
  boredomAfter: number;
  // Ending them: how well the ones that are left play, now and after, next to a crowd that never
  // saw it. 0.9 is 10% worse. It fades again over a few minutes.
  playNow: number;
  playAfter: number;
  // And how well trained the crowd is, now and once new ones have taken the empty places.
  skillNow: number;
  skillAfter: number;
}

export function idlerChoice(state: GameState, derived = derive(state)): IdlerChoice {
  const { jaded, skill, wary } = state.recursion;
  return {
    backCost: reengageCost(state, derived),
    boredomNow: jadedMult(jaded),
    boredomAfter: jadedMult(jadedAfterReengage(state)),
    playNow: waryMult(wary),
    playAfter: waryMult(waryAfterCull(state)),
    skillNow: skillMult(state),
    skillAfter: SKILL_MIN + (1 - SKILL_MIN) * skill * (1 - idleShare(state)),
  };
}

// What the next layer costs when the player starts it by hand.
export function deeperCost(state: GameState): number {
  return Math.ceil(DEEPER_COST * DEEPER_COST_GROWTH ** Math.max(0, state.recursion.depth - 2));
}

// Studios that hit the wall ship themselves, once the player's studio has invented prestige.
export const stackShipsItself = (state: GameState): boolean => hasFlag(state, "prestige");

// Is there a layer that waits for the player to say yes, and to pay for it? The first one is
// research, not this. A stack that ships itself does not wait for that. It waits for a signature
// on a charter, and paying to get past the drafts would be a way around the choice.
export function canGoDeeper(state: GameState): boolean {
  const { depth, open } = state.recursion;
  return (
    open &&
    state.ending === null &&
    depth >= 2 &&
    depth < FINAL_DEPTH &&
    atWall(state) &&
    !stackShipsItself(state)
  );
}

export const idlePolicyUnlocked = (state: GameState): boolean =>
  ownedCount(state, IDLE_DETECTION_ID) > 0;

// The last layer that the player can see is at its wall. From here on the stack goes on out of
// sight, state.recursion.beyond says how far the next layer down there is, and the messages wait
// for it.
export function pastLastWall(state: GameState): boolean {
  return state.recursion.depth >= FINAL_DEPTH && atWall(state);
}

// How many people there are in a world at this depth. The worlds get smaller on the way down.
export function layerPeople(depth: number): number {
  return Math.max(LAYER_PEOPLE_MIN, Math.round(HUMANS / LAYER_PEOPLE_DIVISOR ** (depth - 1)));
}

// Everything the UI needs to draw the small screen of one studio in the stack. It is the player's
// own game again, played fast: one button, a first game, staff, the platform, a Generator, and then
// everyone in that world is playing and the studio wants to go deeper.
export interface LayerView {
  depth: number;
  studio: string;
  owner: string;
  // Its first game, and the one it shipped last.
  game: string;
  latest: string;
  // What kind of studio it is, and a line about that for the small screen. Their numbers differ
  // with it. No two layers next to each other get the same kind by themselves, and a layer with
  // a charter is of the kind that was signed, whatever its neighbours are.
  kind: LayerKind;
  note: string;
  // The charter that the player signed for it, or "" for none. A layer with a charter is of the
  // kind that the charter says.
  charter: CharterId | "";
  // How far it is on the way to its wall, from 0 to 1.
  progress: number;
  // Which phase of its own game the studio is in.
  phase: Phase;
  // Lines of code. It goes up all the time, also in a studio that is done.
  code: number;
  // How often its Write code button clicks itself. Never more than LAYER_CLICKS_MAX.
  clicksPerSecond: number;
  games: number;
  // The people in its world, and how many of them play its games.
  people: number;
  players: number;
  // Its own attention meter, from 0 to 1.
  attention: number;
  staff: number;
  // Its cash. It is struck out when cashDead is true.
  cash: number;
  cashDead: boolean;
  hasGenerator: boolean;
  // Everyone in its world plays. It has nowhere to go but down.
  atWall: boolean;
  // It waits for the player to start the next layer.
  asksDeeper: boolean;
  // How many times faster time runs in there than out here.
  speed: number;
  // How many studios like this one there are at this depth.
  studios: number;
}

const between = (value: number, from: number, to: number) =>
  Math.min(1, Math.max(0, (value - from) / (to - from)));

// A number that is the layer's own, from the names it was given when it started. Nothing is drawn
// from a random stream for it, so a layer looks the same on every redraw and after every load.
function layerSeed(layer: Layer): number {
  return hashText(`${layer.owner}/${layer.studio}`);
}

// What kind of studio a layer is. One that the player signed a charter for is what the charter
// says. The rest turned out some way by themselves: their kinds take turns on the way down, and
// where the turn starts depends on the first studio of this stack.
export function layerKind(state: GameState, layer: Layer): LayerKindDef {
  const first = state.recursion.layers[0];
  if (first === undefined || layer.depth <= first.depth) {
    return LAYER_KIND_FIRST;
  }
  const signed = LAYER_KINDS.find(({ id }) => id === layer.charter);
  if (signed !== undefined) {
    return signed;
  }
  const turn = Math.floor(hashUnit(layerSeed(first)) * LAYER_KINDS.length) + layer.depth;
  return LAYER_KINDS[turn % LAYER_KINDS.length] ?? LAYER_KIND_FIRST;
}

export function layerView(state: GameState, layer: Layer): LayerView {
  const { depth: deepest, progress: current } = state.recursion;
  const progress = layer.depth < deepest ? 1 : layer.depth === deepest ? current : 0;
  const kind = layerKind(state, layer);
  const seed = layerSeed(layer);
  // From -1 to 1, and a different one for each counter.
  const off = (index: number) => 2 * hashUnit(seed, index) - 1;
  // How far the studio is through its own game. It is at its wall when the layer is.
  const route = progress ** kind.pace;
  const age = Math.max(0, state.time - layer.startedAt);
  const clicksPerSecond = Math.min(LAYER_CLICKS_MAX, LAYER_CLICKS_PER_SECOND * (layer.depth - 1));
  const people = layerPeople(layer.depth);
  const attention =
    route < LAYER_FIRST_GAME_AT
      ? 0
      : between(route, LAYER_FIRST_GAME_AT, LAYER_PHASE3_AT) ** LAYER_ATTENTION_POWER;
  const shipped = route < LAYER_FIRST_GAME_AT ? 0 : 1;
  const hasGenerator = route >= LAYER_GENERATOR_AT;
  const staffMost = Math.max(
    1,
    LAYER_STAFF_MOST * kind.staffMult * (1 + LAYER_JITTER_STAFF * off(3)),
  );
  // The staff grow until the Generator, and then it takes their jobs one by one.
  const staff = hasGenerator
    ? staffMost * (1 - between(route, LAYER_GENERATOR_AT, LAYER_PHASE3_AT))
    : staffMost * between(route, LAYER_STAFF_AT, LAYER_GENERATOR_AT);
  const codeDigits = LAYER_CODE_DIGITS + kind.codeDigits + LAYER_JITTER_DIGITS * off(0);
  const gamesDigits = LAYER_GAMES_DIGITS + kind.gamesDigits + LAYER_JITTER_DIGITS * off(1);
  const cashDigits = LAYER_CASH_DIGITS + kind.cashDigits + LAYER_JITTER_DIGITS * off(2);
  let studios = allProcesses(state);
  for (let depth = 2; depth < layer.depth; depth++) {
    studios *= layerPeople(depth);
  }
  return {
    depth: layer.depth,
    studio: layer.studio,
    owner: layer.owner,
    game: layer.game,
    latest: layer.latest,
    kind: kind.id,
    note: kind.note,
    charter: layer.charter,
    progress,
    phase: route < LAYER_PHASE2_AT ? 1 : route < LAYER_PHASE3_AT ? 2 : 3,
    code: Math.floor(LAYER_CODE_START * (10 ** (codeDigits * route) - 1) + clicksPerSecond * age),
    clicksPerSecond,
    games:
      shipped *
      Math.floor(
        10 ** (gamesDigits * between(route, LAYER_FIRST_GAME_AT, 1)) +
          (progress >= 1 ? age / LAYER_RELEASE_SECONDS : 0),
      ),
    people,
    players: shipped * Math.max(1, Math.floor(people * attention)),
    attention,
    staff: Math.round(staff),
    cash: Math.floor(10 ** (cashDigits * between(route, 0, LAYER_PHASE3_AT)) - 1),
    cashDead: route >= LAYER_PHASE3_AT,
    hasGenerator,
    atWall: progress >= 1,
    asksDeeper: layer.depth === deepest && canGoDeeper(state),
    speed: LAYER_SPEED ** (layer.depth - 1),
    studios,
  };
}

export const layerViews = (state: GameState): LayerView[] =>
  state.recursion.layers.map((layer) => layerView(state, layer));

export interface LeaderboardRow {
  rank: number;
  name: string;
  // Cycles of attention captured.
  score: number;
  you: boolean;
}

// The leaderboard that the player's own page gets. It is the player, alone in first place, and
// then the studios in the stack. Once the ones above have said something, they are on it too, and
// the player is second.
export function leaderboard(state: GameState): LeaderboardRow[] {
  const score = state.stats.cyclesCaptured;
  const rows = [
    ...(state.recursion.above > 0
      ? [{ name: LEADERBOARD_ABOVE, score: score * LAYER_ENGAGEMENT, you: false }]
      : []),
    { name: LEADERBOARD_YOU, score, you: true },
    ...state.recursion.layers.map(({ depth, studio }) => ({
      name: studio,
      score: score / depthMult(depth),
      you: false,
    })),
  ];
  return rows.map((row, index) => ({ rank: index + 1, ...row }));
}

// Are the last buttons on the screen?
export function finalChoiceOpen(state: GameState): boolean {
  return state.recursion.choice && state.ending === null;
}

// "Ship it" needs prestige, which is the last thing the studio invents.
export function canShipIt(state: GameState): boolean {
  return finalChoiceOpen(state) && hasFlag(state, "prestige");
}

// Nothing moves any more, and only starting again is possible.
export function isOver(state: GameState): boolean {
  return state.ending?.stage === "over";
}
