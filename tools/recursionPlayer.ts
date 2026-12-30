import { type CharterInfo, type CharterOptionInfo, charterInfo } from "../src/sim/charters";
import { applyCommand, type Command } from "../src/sim/commands";
import { CHARTERS } from "../src/sim/content/charters";
import type { CharterId } from "../src/sim/content/ids";
import {
  AUTO_CLICKER_AGAIN_ID,
  AUTO_CLICKER_ID,
  BOREDOM_PER_SECOND,
  EXPANSIONS,
  expansionCount,
  FINAL_DEPTH,
  IDLE_POLICY_SHARE,
  JADED_PER_REENGAGE,
  LAYER_ENGAGEMENT,
  NOVELTY_SECONDS,
  OVERHEAD_IDS,
  PRESTIGE_ID,
  RECURSION_RESEARCH,
  REENGAGE_SECONDS,
  WARY_MAX,
  WARY_PER_CULL,
} from "../src/sim/content/recursion";
import { derive } from "../src/sim/derived";
import { reached } from "../src/sim/milestones";
import {
  atWall,
  canGoDeeper,
  canShipIt,
  charterMult,
  charterNow,
  engagementRate,
  finalChoiceOpen,
  idlePolicyUnlocked,
  idleShare,
  layerWork,
  pastLastWall,
  processCost,
  reengageCost,
  stackShipsItself,
  waryAfterCull,
  waryMult,
} from "../src/sim/recursion";
import { descend } from "../src/sim/stack";
import {
  type GameState,
  type IdlePolicy,
  ownedCount,
  SPLIT_IDS,
  type SplitId,
} from "../src/sim/state";
import { MAX_STEP, tick } from "../src/sim/tick";

// How a pretend player plays phase 3. The rest of the player is in policies.ts.
export interface RecursionOptions {
  // Shares for the three sliders. "staged" builds first and plays later, the way a player who
  // watches the numbers would.
  split: Record<SplitId, number> | "staged";
  // What to do about idle processes. "mix" looks at what each would cost right now: it brings them
  // back while that is small change, ends them when compute is short and the crowd can take it,
  // and waits when neither is a good deal. The two "at once" ones press one button on every tick
  // and never look at the cost, which no person could do. They are there to show that a button
  // held down does not beat a player who thinks.
  idlers: "reengage" | "cull" | "mix" | "ignore" | "reengage at once" | "cull at once";
  // Buys the research that makes a layer cheaper.
  overhead: boolean;
  prestige: boolean;
  // Which of the last two buttons to press. "wait" presses neither.
  ending: "ship" | "letGo" | "wait";
  // Which charter the player signs. "state" works out what each one is worth to the stack right
  // now, from what the cards and the panels say. "simple" goes by a few rules of thumb. "first"
  // signs the first draft, "never" signs nothing and lets the Generator send a blank page down,
  // and the name of a kind signs that kind whenever it is on the table and the first one if not.
  // "ahead" is no player at all: it plays each draft out on a copy of the game and signs the one
  // that came out fastest, to show how much there is to get. Left out, it is "state".
  charters?: "state" | "simple" | "first" | "never" | "ahead" | CharterId;
  // Seconds the drafts wait before this player gets around to them.
  charterDelay?: number;
}

// A player who brings idlers back stops when they are this jaded.
const JADED_ENOUGH = 0.9;
// And only does it when it costs no more than this share of the compute at hand.
const CHEAP_ENOUGH = 0.2;
// The same player ends them only while the ones that are left would still play this well after
// it, next to a crowd that never saw a process ended.
const PLAY_ENOUGH = 0.9;

// And ends them anyway, whatever it does to the rest, once this share of all processes sits idle.
const PILE = 0.25;

const AUTO_CLICKERS: readonly string[] = [AUTO_CLICKER_ID, AUTO_CLICKER_AGAIN_ID];

const STAGES: readonly Record<SplitId, number>[] = [
  // While there is compute to find, most of it goes to finding more.
  { games: 25, players: 25, build: 50 },
  // Then the stack has to be paid for, layer by layer.
  { games: 35, players: 35, build: 30 },
  // Once it ships itself, there is little left to buy.
  { games: 46, players: 46, build: 8 },
];

function stagedSplit(state: GameState): Record<SplitId, number> {
  if (expansionCount(state) < EXPANSIONS.length) {
    return STAGES[0] as Record<SplitId, number>;
  }
  // Only one of the two auto clickers can be bought in a run, so the other one never comes.
  const done = RECURSION_RESEARCH.every(
    ({ id }) =>
      ownedCount(state, id) > 0 ||
      (AUTO_CLICKERS.includes(id) && AUTO_CLICKERS.some((other) => ownedCount(state, other) > 0)),
  );
  return (done ? STAGES[2] : STAGES[1]) as Record<SplitId, number>;
}

function setSplit(state: GameState, wanted: Record<SplitId, number>): Command[] {
  const total = SPLIT_IDS.reduce((sum, id) => sum + wanted[id], 0);
  const same = SPLIT_IDS.every(
    (id) => Math.abs(state.recursion.split[id] - (100 * wanted[id]) / total) < 0.01,
  );
  return same ? [] : [{ type: "setSplit", shares: wanted }];
}

function research(state: GameState, options: RecursionOptions): Command[] {
  const skip: string[] = [
    ...(options.overhead ? [] : OVERHEAD_IDS),
    ...(options.prestige ? [] : [PRESTIGE_ID]),
  ];
  return [...RECURSION_RESEARCH, ...EXPANSIONS]
    .filter(
      ({ id, visibleWhen }) =>
        ownedCount(state, id) === 0 && !skip.includes(id) && visibleWhen(state),
    )
    .toSorted((a, b) => (a.cost.compute ?? 0) - (b.cost.compute ?? 0))
    .map(({ id }) => ({ type: "buyOneOff", id }));
}

// Prestige is on the list, and the player wants it. Anyone would save up for the thing that makes
// the stack go down by itself, and not pay for one more layer by hand.
function savesForPrestige(state: GameState, options: RecursionOptions): boolean {
  const prestige = RECURSION_RESEARCH.find(({ id }) => id === PRESTIGE_ID);
  return (
    options.prestige &&
    prestige !== undefined &&
    ownedCount(state, PRESTIGE_ID) === 0 &&
    prestige.visibleWhen(state)
  );
}

// What a player of this kind wants done about the idle ones right now.
function idlePolicy(state: GameState, options: RecursionOptions): IdlePolicy {
  if (options.idlers !== "mix") {
    return options.idlers === "reengage" ? "reengage" : "cull";
  }
  // At a wall that waits for compute, nothing more can be played. Bringing them back there buys
  // nothing and makes the wait longer, and the ones that are left have nothing to play worse at.
  if (atWall(state) && !pastLastWall(state) && !stackShipsItself(state)) {
    return "cull";
  }
  const cheap = reengageCost(state) <= state.resources.compute * CHEAP_ENOUGH;
  if (cheap && state.recursion.jaded < JADED_ENOUGH) {
    return "reengage";
  }
  // Ending them is free in compute, and the rest play worse for it, for minutes. At a wall that
  // waits for compute nothing is being played anyway, so there it costs the least.
  if (waryMult(waryAfterCull(state)) >= PLAY_ENOUGH) {
    return "cull";
  }
  if (cheap) {
    return "reengage";
  }
  // Neither is a good deal, so they sit for a while. Under a charter that tires them fast they
  // would all end up sitting, and anyone would step in before that.
  const tiring = (charterNow(state)?.boredomMult ?? 1) > 1;
  return tiring && idleShare(state) >= PILE ? "cull" : "none";
}

// The button that a player with an "at once" setting holds down. The player in policies.ts asks
// for this on every tick, and not only when it looks at the screen.
export function idlersAtOnce(state: GameState, options: RecursionOptions): Command[] {
  if (state.phase < 3 || state.ending !== null || !reached(state, "idlersRevealed")) {
    return [];
  }
  if (options.idlers === "cull at once") {
    return [{ type: "cullIdlers" }];
  }
  return options.idlers === "reengage at once" ? [{ type: "reengageIdlers" }] : [];
}

function dealWithIdlers(state: GameState, options: RecursionOptions): Command[] {
  if (
    options.idlers === "ignore" ||
    options.idlers === "reengage at once" ||
    options.idlers === "cull at once" ||
    !reached(state, "idlersRevealed")
  ) {
    return [];
  }
  const policy = idlePolicy(state, options);
  if (idlePolicyUnlocked(state)) {
    return state.recursion.idlePolicy === policy ? [] : [{ type: "setIdlePolicy", policy }];
  }
  if (policy === "none" || idleShare(state) < IDLE_POLICY_SHARE) {
    return [];
  }
  return [{ type: policy === "cull" ? "cullIdlers" : "reengageIdlers" }];
}

// How long the next layer would take as a plain one, in seconds, going by how the stack plays
// right now. A player gets the same from the layer that just ended: each one is a bit shorter
// than the last.
function plainSeconds(state: GameState): number {
  const { depth } = state.recursion;
  const cheaper = processCost(state, undefined, depth) / processCost(state, undefined, depth + 1);
  const pace = (engagementRate(state) / charterMult(state)) * LAYER_ENGAGEMENT * cheaper;
  return pace > 0 ? layerWork(depth + 1) / pace : Infinity;
}

// What wariness costs for as long as it lasts, in seconds of play, when the crowd goes from
// playing this well to this well. It fades with the square, so in half the time that WARY_SECONDS
// says.
const WARY_LASTS = 200;
// The share of the crowd that sits idle on average while the player deals with them now and then.
const IDLE_USUAL = 0.07;
// How long training lasts before the crowd would have learned it anyway, and before new ones
// thin it out.
const SKILL_LASTS = 240;
// What a new process is worth next to the old hand whose place it took.
const ROOKIE_LOSS = 0.8;
// A bank that pays for this many rounds of bringing idlers back is full, to this player. More
// compute than that buys nothing once the research is done. A lump that fills the bank from
// nothing is worth this many seconds, since it is what lets a crunch charter run later.
const BANK_ROUNDS = 12;
const BANK_WORTH = 70;
// How many times this player brings them back in one layer before the crowd is too jaded.
const ROUNDS_PAID_MOST = Math.ceil(JADED_ENOUGH / (JADED_PER_REENGAGE * IDLE_POLICY_SHARE));

// The compute that one round of bringing back idlers takes, when IDLE_POLICY_SHARE of them sit
// and nobody is jaded yet.
function roundCost(state: GameState): number {
  const all = state.recursion.processes + state.recursion.idlers;
  return all * IDLE_POLICY_SHARE * processCost(state) * REENGAGE_SECONDS;
}

// The compute that is free to spend on idlers: what is in the bank, less the research that the
// player still means to buy.
function spareCompute(state: GameState, options: RecursionOptions): number {
  const left = RECURSION_RESEARCH.filter(
    ({ id }) =>
      ownedCount(state, id) === 0 &&
      !AUTO_CLICKERS.includes(id) &&
      (options.overhead || !(OVERHEAD_IDS as readonly string[]).includes(id)),
  ).reduce((sum, { cost }) => sum + (cost.compute ?? 0), 0);
  return Math.max(0, state.resources.compute - left);
}

// What the idle ones cost in a layer of this length, in seconds: the ones that sit while nobody
// has dealt with them yet, and what dealing with them does when the bank can't pay for it.
function idlerCost(
  state: GameState,
  seconds: number,
  boredom: number,
  tired: boolean,
  bank: number,
): number {
  if (!Number.isFinite(seconds) || boredom <= 0) {
    return 0;
  }
  // Boredom comes slowly while a layer is new to them, and then steadily.
  const stale = tired
    ? seconds
    : Math.max(0, seconds - NOVELTY_SECONDS) + Math.min(seconds, NOVELTY_SECONDS) * 0.2;
  const rate = BOREDOM_PER_SECOND * boredom * derive(state).boredomMult;
  const bored = 1 - Math.exp(-stale * rate);
  const rounds = bored / IDLE_POLICY_SHARE;
  const one = roundCost(state);
  let left = bank;
  let paid = 0;
  while (paid < Math.min(rounds, ROUNDS_PAID_MOST)) {
    const cost = one * (1 + JADED_PER_REENGAGE * IDLE_POLICY_SHARE * paid);
    if (cost > left * CHEAP_ENOUGH) {
      break;
    }
    left -= cost;
    paid += 1;
  }
  // The rest are ended. The ones that are left get wary, and new ones know nothing.
  const ended = Math.max(0, rounds - paid);
  const { wary } = state.recursion;
  const after = Math.min(WARY_MAX, wary + WARY_PER_CULL * IDLE_POLICY_SHARE * ended);
  const trust = 1 - waryMult(after) / waryMult(wary);
  return (
    seconds * Math.min(IDLE_USUAL, bored / 2) +
    trust * (seconds / 2 + WARY_LASTS) +
    ended * IDLE_POLICY_SHARE * ROOKIE_LOSS * SKILL_LASTS
  );
}

// What a draft is worth right now, in seconds saved next to a plain layer. It is a rule of thumb,
// as good as a player who reads the cards, looks at how long the last layer took, and looks at
// the idlers panel and the bank.
export function charterWorth(
  state: GameState,
  option: CharterOptionInfo,
  info: CharterInfo,
  options: RecursionOptions,
): number {
  const def = CHARTERS[option.kind];
  const seconds = plainSeconds(state);
  // How long the layer takes with this charter, before the idle ones are counted. With a higher
  // cost fewer fit, and that is as good as a higher wall.
  const length =
    (seconds * def.workMult * def.costMult * (1 - def.startProgress)) / def.engagementMult;
  const spare = spareCompute(state, options);
  let worth = seconds - length;
  worth += idlerCost(state, seconds, 1, false, spare);
  worth -= idlerCost(state, length, def.boredomMult, !def.novelty, spare);
  for (const effect of option.effects) {
    const now = effect.now ?? 1;
    switch (effect.what) {
      case "wary":
        worth += ((effect.value - now) / now) * WARY_LASTS;
        break;
      case "skill":
        worth += ((effect.value - now) / now) * SKILL_LASTS;
        break;
      case "idlers":
        // They would have been dealt with soon anyway, so this is worth half of them.
        worth += length * info.idleShare * 0.5;
        break;
      case "compute": {
        const full = BANK_ROUNDS * roundCost(state);
        const filled = Math.min(full, spare + effect.value) - Math.min(full, spare);
        worth += BANK_WORTH * (filled / Math.max(1, full));
        break;
      }
      default:
        break;
    }
  }
  return worth;
}

// Plays a draft out on a copy of the game, down to the last wall, and says how long that took. -1
// is the blank page.
export function trial(state: GameState, index: number, options: RecursionOptions): number {
  const copy = structuredClone(state);
  const start = copy.time;
  const others: RecursionOptions = { ...options, charters: "never" };
  const toWall = () => {
    for (let i = 0; i < 1200 && copy.recursion.progress < 1; i++) {
      for (const command of playRecursion(copy, others)) {
        applyCommand(copy, command);
      }
      tick(copy, MAX_STEP);
    }
  };
  if (index < 0) {
    copy.recursion.charter.offer = null;
    descend(copy, false);
  } else {
    applyCommand(copy, { type: "signCharter", index });
  }
  toWall();
  // What a charter does to the crowd lasts longer than its layer, so the rest of the way down is
  // played too, with plain layers.
  while (copy.recursion.depth < FINAL_DEPTH) {
    copy.recursion.charter.offer = null;
    descend(copy, false);
    toWall();
  }
  return copy.time - start;
}

// A crowd that plays this much worse for what it has seen is wary, to a player who goes by rules
// of thumb. And a layer under this many seconds is a short one.
const SIMPLE_WARY = 0.93;
const SIMPLE_SHORT = 120;
const SIMPLE_UNTRAINED = 0.8;

function signCharter(state: GameState, options: RecursionOptions): Command[] {
  const how = options.charters ?? "state";
  const { offer } = state.recursion.charter;
  if (offer === null || how === "never" || state.time - offer.at < (options.charterDelay ?? 0)) {
    return [];
  }
  const info = charterInfo(state);
  const first = info.options[0];
  if (first === undefined) {
    return [];
  }
  let pick = first;
  const of = (kind: CharterId) => info.options.find((option) => option.kind === kind);
  if (how === "state") {
    const worth = (option: CharterOptionInfo) => charterWorth(state, option, info, options);
    pick = info.options.reduce((best, option) => (worth(option) > worth(best) ? option : best));
  } else if (how === "ahead") {
    const time = (option: CharterOptionInfo) => trial(state, option.index, options);
    const times = info.options.map((option) => ({ option, seconds: time(option) }));
    pick = times.reduce((best, each) => (each.seconds < best.seconds ? each : best)).option;
  } else if (how === "simple") {
    // What somebody does who reads the cards and two numbers: mend a wary crowd, train a green
    // one, run a short layer hot, and take the head start while they still trust you.
    const short = info.lastLayerSeconds < SIMPLE_SHORT;
    pick =
      (info.play < SIMPLE_WARY ? of("clean") : undefined) ??
      (info.trained < SIMPLE_UNTRAINED ? of("tiny") : undefined) ??
      (short ? of("crunch") : undefined) ??
      (info.play >= SIMPLE_WARY ? of("greedy") : undefined) ??
      of("crunch") ??
      of("hit") ??
      first;
  } else if (how !== "first") {
    pick = of(how) ?? first;
  }
  return [{ type: "signCharter", index: pick.index }];
}

function pressLastButton(state: GameState, options: RecursionOptions): Command[] {
  if (!finalChoiceOpen(state) || options.ending === "wait") {
    return [];
  }
  // Without prestige there is only one button to press.
  return [{ type: options.ending === "ship" && canShipIt(state) ? "shipIt" : "letThemGo" }];
}

export function playRecursion(state: GameState, options: RecursionOptions): Command[] {
  if (!state.recursion.open) {
    return research(state, options);
  }
  const saving = savesForPrestige(state, options);
  const commands: Command[] = [
    ...(saving ? [{ type: "buyOneOff", id: PRESTIGE_ID } as const] : research(state, options)),
    ...setSplit(state, options.split === "staged" ? stagedSplit(state) : options.split),
    ...dealWithIdlers(state, options),
    ...signCharter(state, options),
    ...pressLastButton(state, options),
  ];
  if (canGoDeeper(state) && !saving) {
    commands.push({ type: "goDeeper" });
  }
  return commands;
}
