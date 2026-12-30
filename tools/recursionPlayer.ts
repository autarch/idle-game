import type { Command } from "../src/sim/commands";
import {
  AUTO_CLICKER_AGAIN_ID,
  AUTO_CLICKER_ID,
  EXPANSIONS,
  expansionCount,
  IDLE_POLICY_SHARE,
  OVERHEAD_IDS,
  PRESTIGE_ID,
  RECURSION_RESEARCH,
} from "../src/sim/content/recursion";
import { reached } from "../src/sim/milestones";
import {
  atWall,
  canGoDeeper,
  canShipIt,
  finalChoiceOpen,
  idlePolicyUnlocked,
  idleShare,
  pastLastWall,
  reengageCost,
  stackShipsItself,
  waryAfterCull,
  waryMult,
} from "../src/sim/recursion";
import {
  type GameState,
  type IdlePolicy,
  ownedCount,
  SPLIT_IDS,
  type SplitId,
} from "../src/sim/state";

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
}

// A player who brings idlers back stops when they are this jaded.
const JADED_ENOUGH = 0.9;
// And only does it when it costs no more than this share of the compute at hand.
const CHEAP_ENOUGH = 0.2;
// The same player ends them only while the ones that are left would still play this well after
// it, next to a crowd that never saw a process ended.
const PLAY_ENOUGH = 0.9;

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
  return waryMult(waryAfterCull(state)) >= PLAY_ENOUGH ? "cull" : cheap ? "reengage" : "none";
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
    ...pressLastButton(state, options),
  ];
  if (canGoDeeper(state) && !saving) {
    commands.push({ type: "goDeeper" });
  }
  return commands;
}
