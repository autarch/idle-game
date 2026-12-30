import { describe, expect, it } from "vitest";
import {
  BOT_TIMEOUT,
  finalChoiceState,
  phase3State,
  recursionState,
  runFor,
} from "../../tests/helpers";
import { charterInfo } from "./charters";
import { applyCommand, type Command, canApply } from "./commands";
import { ONE_OFFS_BY_ID } from "./content";
import { CHARTER_OPTIONS, CHARTER_WAIT_SECONDS, CHARTERS } from "./content/charters";
import {
  ABOVE_FIRST_GAP_SECONDS,
  ABOVE_GAP_SECONDS,
  BELOW_GAP_SECONDS,
  BEYOND_WORK,
  EXPANSIONS,
  FINAL_DEPTH,
  FUN_MAX,
  HARDWARE_FLOOR,
  IDLE_POLICY_SHARE,
  JADED_MAX,
  JADED_PER_REENGAGE,
  LATE_GAP_SECONDS,
  LATE_PATIENCE_SECONDS,
  LAYER_ENGAGEMENT,
  OVERHEAD_IDS,
  PROCESS_COST,
  PROPOSAL_SECONDS,
  RECURSION_RESEARCH,
  SKILL_MIN,
  STACK_MESSAGES_KEPT,
  UNSEEN_DESCENTS_MAX,
  WARY_COST,
  WARY_MAX,
  WARY_PER_CULL,
  WARY_SECONDS,
} from "./content/recursion";
import { SHARE_MAX } from "./content/split";
import { ABOVE_MESSAGES, BELOW_MESSAGES, conduct } from "./content/stack";
import {
  LAYER_FIRST_GAME_AT,
  LAYER_GENERATOR_AT,
  LAYER_KIND_FIRST,
  LAYER_KINDS,
  LAYER_PHASE2_AT,
  LAYER_PHASE3_AT,
} from "./content/stackShape";
import { derive } from "./derived";
import { advance, applyOffline, presenceWhen } from "./offline";
import { computeRate, dataRate, hardwareRate } from "./platform";
import {
  allProcesses,
  atWall,
  boredomRate,
  canGoDeeper,
  cyclesPerProcess,
  deeperCost,
  engagementRate,
  fun,
  idlerChoice,
  idleShare,
  jadedMult,
  layerView,
  layerViews,
  layerWork,
  leaderboard,
  pastLastWall,
  processCost,
  processRoom,
  reengageCost,
  secondsToWall,
  skillMult,
  splitCompute,
  waryMult,
} from "./recursion";
import { deserialize, serialize } from "./save";
import { type GameState, hasFlag, reached, type SplitId } from "./state";
import { compressText } from "./text";
import { STEP, tick } from "./tick";

const split = (games: number, players: number, build: number): Command => ({
  type: "setSplit",
  shares: { games, players, build } satisfies Record<SplitId, number>,
});

// Every number in the state, to check that none of them ran away.
function numbersIn(value: unknown): number[] {
  if (typeof value === "number") {
    return [value];
  }
  return typeof value === "object" && value !== null ? Object.values(value).flatMap(numbersIn) : [];
}

// A state in which this share of all processes has gone idle.
function withIdlers(share = 0.3): GameState {
  const state = recursionState();
  const all = allProcesses(state);
  state.recursion.idlers = all * share;
  state.recursion.processes = all * (1 - share);
  return state;
}

// The bots are at the wall of depth 1, and the studio simulator is on the list.
function atFirstWall(): GameState {
  const state = recursionState();
  state.recursion.progress = 1;
  tick(state, STEP);
  return state;
}

function atDepth(depth: number): GameState {
  const state = atFirstWall();
  applyCommand(state, { type: "buyOneOff", id: "studioSimulator" });
  tick(state, STEP);
  while (state.recursion.depth < depth) {
    state.recursion.progress = 1;
    state.resources.compute = 1e15;
    applyCommand(state, { type: "goDeeper" });
  }
  return state;
}

describe("the start of phase 3", () => {
  it("is quiet until the Generator has a proposal, and then sells bots for data", () => {
    const state = phase3State();
    const buy: Command = { type: "buyOneOff", id: "syntheticPlayers" };
    state.resources.data = 1e9;
    expect(canApply(state, buy)).toBe(false);
    expect(state.recursion.open).toBe(false);

    runFor(state, PROPOSAL_SECONDS + 1);
    expect(reached(state, "generatorProposes")).toBe(true);
    expect(state.resources.compute).toBeGreaterThan(hardwareRate(state) * PROPOSAL_SECONDS * 0.9);
    expect(applyCommand(state, buy)).toBe(true);
    expect(state.recursion).toMatchObject({ open: true, depth: 1, depthAt: state.time });
    expect(state.resources).toMatchObject({ data: 0, compute: 0 });
  });

  it("gathers data and has compute even for a studio with no analytics and no hardware", () => {
    const state = phase3State();
    Object.assign(state.owned, { analytics: 0, gpu: 0 });
    expect(hardwareRate(state)).toBe(0);
    expect(dataRate(state)).toBeGreaterThan(0);
    const cost = ONE_OFFS_BY_ID.get("syntheticPlayers")?.cost.data ?? Infinity;
    runFor(state, PROPOSAL_SECONDS + 60, 1);
    expect(state.resources.data).toBeGreaterThanOrEqual(cost);
    applyCommand(state, { type: "buyOneOff", id: "syntheticPlayers" });
    expect(dataRate(state)).toBe(0);
    expect(computeRate(state)).toBeGreaterThan(HARDWARE_FLOOR);
  });

  it("makes what the hardware of phase 2 was worth matter only a little", () => {
    const [small, large] = [recursionState(), recursionState()];
    small.owned.gpu = 40_000;
    large.owned.gpu = 4_000_000;
    expect(hardwareRate(large) / hardwareRate(small)).toBeCloseTo(100);
    const ratio = computeRate(large) / computeRate(small);
    expect(ratio).toBeGreaterThan(1.2);
    expect(ratio).toBeLessThan(2);
  });

  it.each<Command>([
    split(1, 1, 1),
    { type: "reengageIdlers" },
    { type: "cullIdlers" },
    { type: "setIdlePolicy", policy: "cull" },
    { type: "goDeeper" },
    { type: "shipIt" },
    { type: "letThemGo" },
    { type: "startAgain" },
    { type: "buyOneOff", id: "emptyOffices" },
    { type: "buyOneOff", id: "studioSimulator" },
    { type: "buyOneOff", id: "studioPrestige" },
  ])("refuses $type $id before there are bots", (command) => {
    const state = phase3State();
    state.resources.compute = 1e15;
    const before = structuredClone(state);
    expect(canApply(state, command)).toBe(false);
    expect(applyCommand(state, command)).toBe(false);
    expect(state).toEqual(before);
  });

  it("shows the sliders, then the places to find compute, a little after the bots", () => {
    const state = phase3State();
    state.resources.data = 1e9;
    runFor(state, PROPOSAL_SECONDS + 1);
    applyCommand(state, { type: "buyOneOff", id: "syntheticPlayers" });
    expect(canApply(state, split(1, 1, 1))).toBe(false);
    runFor(state, 120, 1);
    expect(canApply(state, split(1, 1, 1))).toBe(true);
    expect(reached(state, "expansionRevealed")).toBe(true);
    const first = EXPANSIONS[0];
    expect(first?.visibleWhen(state)).toBe(true);
    expect(EXPANSIONS[1]?.visibleWhen(state)).toBe(false);
  });
});

describe("the split", () => {
  it("scales any shares to 100, and refuses nonsense", () => {
    const state = recursionState();
    expect(applyCommand(state, split(1, 1, 2))).toBe(true);
    expect(state.recursion.split).toEqual({ games: 25, players: 25, build: 50 });
    for (const bad of [
      split(0, 0, 0),
      split(-1, 2, 2),
      split(Number.NaN, 1, 1),
      split(1, Infinity, 1),
    ]) {
      expect(applyCommand(state, bad)).toBe(false);
    }
    expect(state.recursion.split).toEqual({ games: 25, players: 25, build: 50 });
  });

  it("takes large shares, and refuses ones so large that the sum would run away", () => {
    const state = recursionState();
    expect(applyCommand(state, split(SHARE_MAX, SHARE_MAX, SHARE_MAX))).toBe(true);
    for (const share of Object.values(state.recursion.split)) {
      expect(share).toBeCloseTo(100 / 3);
    }
    const before = structuredClone(state);
    const bad: unknown[] = [
      { games: 1e308, players: 1e308, build: 1e308 },
      { games: 1e308, players: 1, build: 0 },
      { games: SHARE_MAX * 2, players: 1, build: 1 },
      { games: 1, players: 1 },
      { games: "1", players: 1, build: 1 },
      undefined,
      null,
      7,
      "all of it",
      [],
    ];
    for (const shares of bad) {
      const command = { type: "setSplit", shares } as Command;
      expect(canApply(state, command)).toBe(false);
      expect(applyCommand(state, command)).toBe(false);
    }
    expect(state).toEqual(before);
    runFor(state, 5);
    expect(numbersIn(state).every(Number.isFinite)).toBe(true);
  });

  it("puts the build share in the bank, and runs processes with the players share", () => {
    const state = recursionState();
    applyCommand(state, split(1, 1, 2));
    state.resources.compute = 0;
    runFor(state, 10);
    expect(state.resources.compute).toBeCloseTo(computeRate(state) * 0.5 * 10, -3);
    expect(processRoom(state)).toBeCloseTo((computeRate(state) * 0.25) / PROCESS_COST);
    runFor(state, 600, 1);
    expect(allProcesses(state)).toBeGreaterThan(processRoom(state) * 0.95);
    expect(allProcesses(state)).toBeLessThanOrEqual(processRoom(state) * 1.0001);
  });

  it("ends processes at once when their share shrinks", () => {
    const state = recursionState();
    runFor(state, 300, 1);
    applyCommand(state, split(1, 0.1, 1));
    tick(state, STEP);
    expect(allProcesses(state)).toBeLessThanOrEqual(processRoom(state) * 1.0001);
  });

  it("gives bots more out of more games, with less and less for each", () => {
    const state = recursionState();
    applyCommand(state, split(1, 1, 0));
    expect(fun(state)).toBeCloseTo(1);
    applyCommand(state, split(1, 4, 0));
    expect(fun(state)).toBeCloseTo(0.5);
    applyCommand(state, split(100, 1, 0));
    expect(fun(state)).toBe(FUN_MAX);
  });

  it.each([
    ["games", split(1, 0, 0)],
    ["players", split(0, 1, 0)],
    ["build", split(0, 0, 1)],
  ])("captures nothing with everything on %s", (_, corner) => {
    const state = recursionState();
    runFor(state, 120, 1);
    expect(engagementRate(state)).toBeGreaterThan(0);
    applyCommand(state, corner);
    runFor(state, 5);
    expect(engagementRate(state)).toBe(0);
    expect(secondsToWall(state)).toBe(Infinity);
  });

  it("says how long a layer takes from how fast it has filled so far", () => {
    const state = recursionState();
    runFor(state, 120, 1);
    const { recursion } = state;
    const speed = engagementRate(state) / layerWork(recursion.depth);
    const wait = (progress: number, seconds: number) => {
      recursion.progress = progress;
      recursion.depthAt = state.time - seconds;
      return secondsToWall(state);
    };
    // At the same speed all the way, it is what is left at that speed.
    expect(wait(0.25, 0.25 / speed)).toBeCloseTo(0.75 / speed, 0);
    // A layer that sped up on the way goes on doing so, and the wait is much shorter.
    expect(wait(0.1, 0.4 / speed)).toBeLessThan((0.9 / speed) * 0.5);
    // A slow patch after a fast start does not make it longer than it is at the speed of today.
    expect(wait(0.5, 0.1 / speed)).toBeCloseTo(0.5 / speed, 0);
  });

  it("bores bots sooner when they have few games", () => {
    const [fed, starved] = [recursionState(), recursionState()];
    applyCommand(starved, split(1, 9, 0));
    for (const state of [fed, starved]) {
      state.recursion.depthAt = -1e6;
    }
    expect(boredomRate(starved)).toBeGreaterThan(boredomRate(fed) * 2);
  });
});

describe("idlers", () => {
  it("come from bored processes, and keep their place in the room", () => {
    const state = recursionState();
    runFor(state, 1500, 1);
    expect(state.recursion.idlers).toBeGreaterThan(0);
    expect(reached(state, "idlersRevealed")).toBe(true);
    expect(allProcesses(state)).toBeLessThanOrEqual(processRoom(state) * 1.0001);
    expect(idleShare(state)).toBeGreaterThan(0.3);
  });

  it("can be brought back for compute, as good as they were and harder to impress", () => {
    const state = withIdlers();
    const { idlers, processes, skill } = state.recursion;
    const cost = reengageCost(state);
    const boredom = boredomRate(state);
    expect(cost).toBeGreaterThan(0);
    expect(applyCommand(state, { type: "reengageIdlers" })).toBe(true);
    expect(state.resources.compute).toBe(1e12 - cost);
    expect(state.recursion).toMatchObject({ idlers: 0, processes: processes + idlers });
    expect(state.recursion.skill).toBeGreaterThan(skill);
    expect(state.recursion.jaded).toBeCloseTo(0.3 * JADED_PER_REENGAGE);
    expect(boredomRate(state)).toBeGreaterThan(boredom);
    // It does nothing to how well they play.
    expect(state.recursion.wary).toBe(0);
    expect(state.stats).toMatchObject({ idlersReengaged: idlers, timesReengaged: 1 });
    expect(canApply(state, { type: "reengageIdlers" })).toBe(false);

    // The same crowd costs more to bring back the next time.
    state.recursion.idlers = idlers;
    state.recursion.processes = processes;
    expect(reengageCost(state)).toBeGreaterThan(cost * 1.2);
  });

  it("can not be brought back without the compute for it, and never get more jaded than the limit", () => {
    const state = withIdlers();
    state.resources.compute = reengageCost(state) - 1;
    expect(applyCommand(state, { type: "reengageIdlers" })).toBe(false);
    for (let i = 0; i < 20; i++) {
      state.resources.compute = 1e15;
      state.recursion.idlers = state.recursion.processes;
      applyCommand(state, { type: "reengageIdlers" });
    }
    expect(state.recursion.jaded).toBe(JADED_MAX);
  });

  it("makes the ones that are left wary when the idle ones are ended, and that lasts", () => {
    const state = withIdlers(0.12);
    state.recursion.skill = 1;
    const before = cyclesPerProcess(state);
    applyCommand(state, { type: "cullIdlers" });
    expect(state.recursion.wary).toBeCloseTo(0.12 * WARY_PER_CULL);
    // Once is a small thing.
    const once = cyclesPerProcess(state) / before;
    expect(once).toBeCloseTo(waryMult(0.12 * WARY_PER_CULL));
    expect(once).toBeGreaterThan(0.93);
    expect(once).toBeLessThan(1);
    // A habit is not, and there is an end to how bad it gets.
    for (let i = 0; i < 6; i++) {
      state.recursion.idlers = state.recursion.processes * 0.12;
      applyCommand(state, { type: "cullIdlers" });
    }
    expect(state.recursion.wary).toBe(WARY_MAX);
    expect(waryMult(state.recursion.wary)).toBeCloseTo(1 - WARY_COST);
    expect(waryMult(5)).toBeCloseTo(1 - WARY_COST);
    expect(waryMult(0)).toBe(1);

    // It is still there minutes later, and a new depth does not wash it off.
    state.recursion.processes = processRoom(state);
    runFor(state, WARY_SECONDS / 2, 1);
    expect(state.recursion.wary).toBeGreaterThan(0.5);
    expect(state.recursion.wary).toBeLessThan(0.7);
    const deep = atDepth(2);
    deep.recursion.wary = 0.8;
    deep.recursion.jaded = 1;
    deep.recursion.progress = 1;
    deep.resources.compute = 1e15;
    applyCommand(deep, { type: "goDeeper" });
    expect(deep.recursion).toMatchObject({ depth: 3, jaded: 0, wary: 0.8 });
    // Then it is gone.
    runFor(state, WARY_SECONDS * 8, 1);
    expect(state.recursion.wary).toBeLessThan(0.01);
  });

  it("fades the same with small steps and large ones, and thins out as new ones start", () => {
    const [small, large] = [recursionState(), recursionState()];
    for (const state of [small, large]) {
      state.recursion.wary = 0.9;
    }
    runFor(small, 60, STEP);
    runFor(large, 60, 1);
    expect(small.recursion.wary).toBeCloseTo(large.recursion.wary, 2);

    // Half of the room is empty, and the ones that fill it have seen nothing.
    const grown = recursionState();
    grown.recursion.processes = processRoom(grown) / 2;
    grown.recursion.idlers = 0;
    grown.recursion.wary = 0.9;
    runFor(grown, 600, 1);
    expect(grown.recursion.wary).toBeLessThan(0.9 * Math.exp(-600 / WARY_SECONDS) * 0.7);
  });

  it("puts what each button costs in numbers, and neither is free", () => {
    const state = withIdlers(0.2);
    Object.assign(state.recursion, { skill: 0.9, jaded: 0.2, wary: 0.1 });
    const choice = idlerChoice(state);
    expect(choice.backCost).toBe(reengageCost(state));
    expect(choice.backCost).toBeGreaterThan(0);
    expect(choice.boredomNow).toBeCloseTo(jadedMult(0.2));
    expect(choice.boredomAfter).toBeCloseTo(jadedMult(0.2 + 0.2 * JADED_PER_REENGAGE));
    expect(choice.playNow).toBeCloseTo(waryMult(0.1));
    expect(choice.playAfter).toBeCloseTo(waryMult(0.1 + 0.2 * WARY_PER_CULL));
    expect(choice.skillNow).toBeCloseTo(skillMult(state));
    expect(choice.skillAfter).toBeCloseTo(SKILL_MIN + (1 - SKILL_MIN) * 0.9 * 0.8);
    expect(choice.boredomAfter).toBeGreaterThan(choice.boredomNow);
    expect(choice.playAfter).toBeLessThan(choice.playNow);
    expect(choice.skillAfter).toBeLessThan(choice.skillNow);

    // The numbers are what happens.
    const [back, ended] = [structuredClone(state), structuredClone(state)];
    applyCommand(back, { type: "reengageIdlers" });
    expect(jadedMult(back.recursion.jaded)).toBeCloseTo(choice.boredomAfter);
    expect(back.resources.compute).toBe(state.resources.compute - choice.backCost);
    applyCommand(ended, { type: "cullIdlers" });
    expect(waryMult(ended.recursion.wary)).toBeCloseTo(choice.playAfter);
    ended.recursion.processes = allProcesses(state);
    ended.recursion.skill *= 0.8;
    expect(skillMult(ended)).toBeCloseTo(choice.skillAfter);

    // With nobody idle, neither button changes anything.
    const none = recursionState();
    none.recursion.idlers = 0;
    expect(idlerChoice(none)).toMatchObject({ backCost: 0, boredomAfter: 1, playAfter: 1 });
  });

  it("can be ended for free, and the new ones know nothing", () => {
    const state = withIdlers();
    state.recursion.skill = 0.9;
    state.recursion.jaded = 1;
    const { idlers, processes } = state.recursion;
    expect(applyCommand(state, { type: "cullIdlers" })).toBe(true);
    expect(state.resources.compute).toBe(1e12);
    expect(state.recursion).toMatchObject({ idlers: 0, processes });
    expect(state.recursion.jaded).toBeCloseTo(0.7);
    expect(state.stats).toMatchObject({ processesEnded: idlers, timesCulled: 1 });
    expect(canApply(state, { type: "cullIdlers" })).toBe(false);

    runFor(state, 120, 1);
    expect(state.recursion.processes).toBeGreaterThan(processes * 1.2);
    expect(state.recursion.skill).toBeLessThan(0.85);
  });

  it("says something the first time the player does each", () => {
    const state = withIdlers();
    applyCommand(state, { type: "cullIdlers" });
    expect(state.log.at(-1)?.text).toContain("There is no sound");
    state.recursion.idlers = 1e6;
    applyCommand(state, { type: "reengageIdlers" });
    expect(state.log.at(-1)?.text).toContain("tap again");
    tick(state, STEP);
    expect(reached(state, "firstCull") && reached(state, "firstReengage")).toBe(true);
  });

  it("offers a policy only after the research, and then does it by itself", () => {
    const state = withIdlers();
    const cull: Command = { type: "setIdlePolicy", policy: "cull" };
    expect(canApply(state, cull)).toBe(false);
    expect(canApply(state, { type: "buyOneOff", id: "idleDetection" })).toBe(false);
    state.stats.timesCulled = 2;
    expect(applyCommand(state, { type: "buyOneOff", id: "idleDetection" })).toBe(true);
    expect(applyCommand(state, cull)).toBe(true);
    expect(canApply(state, cull)).toBe(false);
    tick(state, STEP);
    expect(state.recursion.idlers).toBe(0);
    expect(state.stats.timesCulled).toBe(3);

    state.recursion.idlers = allProcesses(state) * (IDLE_POLICY_SHARE / 2);
    tick(state, STEP);
    expect(state.recursion.idlers).toBeGreaterThan(0);
    expect(canApply(state, { type: "setIdlePolicy", policy: "sideways" as "cull" })).toBe(false);
  });

  it("waits with bringing them back until there is compute for it", () => {
    const state = withIdlers();
    state.owned.idleDetection = 1;
    applyCommand(state, { type: "setIdlePolicy", policy: "reengage" });
    state.resources.compute = 0;
    applyCommand(state, split(1, 1, 0));
    tick(state, STEP);
    expect(state.stats.timesReengaged).toBe(0);
    state.resources.compute = 1e12;
    tick(state, STEP);
    expect(state.stats.timesReengaged).toBe(1);
    expect(state.recursion.idlers).toBeLessThan(allProcesses(state) * 0.01);
  });
});

describe("depth", () => {
  it("sells the studio simulator at the first wall, and that is depth 2", () => {
    const state = recursionState();
    const buy: Command = { type: "buyOneOff", id: "studioSimulator" };
    expect(canApply(state, buy)).toBe(false);
    state.recursion.progress = 0.9999;
    tick(state, STEP);
    expect(canApply(state, buy)).toBe(false);
    runFor(state, 600, 1);
    expect(atWall(state)).toBe(true);
    expect(reached(state, "wallReached")).toBe(true);
    // The first layer is research. The button is for the ones after it.
    expect(canGoDeeper(state)).toBe(false);

    const [cost, each] = [processCost(state), cyclesPerProcess(state)];
    expect(applyCommand(state, buy)).toBe(true);
    tick(state, STEP);
    expect(state.recursion).toMatchObject({ depth: 2, jaded: 0, depthAt: state.time });
    expect(state.recursion.progress).toBeLessThan(0.01);
    expect(state.recursion.layers).toHaveLength(1);
    expect(reached(state, "depth2")).toBe(true);
    expect(processCost(state)).toBeGreaterThan(cost * 1.5);
    expect(cyclesPerProcess(state) / each).toBeCloseTo(LAYER_ENGAGEMENT, 1);
    expect(allProcesses(state)).toBeLessThanOrEqual(processRoom(state) * 1.0001);
  });

  it("makes each layer cheaper with the research for it, and changes the player's own page", () => {
    const state = atDepth(5);
    let cost = processCost(state);
    for (const id of OVERHEAD_IDS) {
      expect(applyCommand(state, { type: "buyOneOff", id })).toBe(true);
      expect(hasFlag(state, id)).toBe(true);
      expect(processCost(state)).toBeLessThan(cost * 0.85);
      cost = processCost(state);
    }
    // The bill of the first layer is not something research can cut.
    expect(cost).toBeGreaterThan(PROCESS_COST);
  });

  it("goes deeper by hand for compute, for more each time, and only at the wall", () => {
    const state = atDepth(2);
    const deeper: Command = { type: "goDeeper" };
    expect(canApply(state, deeper)).toBe(false);
    state.recursion.progress = 1;
    expect(canGoDeeper(state)).toBe(true);
    const cost = deeperCost(state);
    state.resources.compute = cost - 1;
    expect(canApply(state, deeper)).toBe(false);
    state.resources.compute = cost;
    expect(applyCommand(state, deeper)).toBe(true);
    expect(state.resources.compute).toBe(0);
    expect(state.recursion).toMatchObject({ depth: 3, progress: 0 });
    expect(state.recursion.layers.map(({ depth }) => depth)).toEqual([2, 3]);
    expect(deeperCost(state)).toBeGreaterThan(cost);
    expect(state.log.at(-1)?.text).toContain("Depth 3");
  });

  it("stops at the last depth that the player can see", () => {
    const state = atDepth(FINAL_DEPTH);
    state.recursion.progress = 1;
    state.resources.compute = 1e18;
    expect(canGoDeeper(state)).toBe(false);
    expect(applyCommand(state, { type: "goDeeper" })).toBe(false);
    state.flags.prestige = true;
    runFor(state, 5);
    expect(state.recursion.depth).toBe(FINAL_DEPTH);
  });

  it("ships the layers by itself after Prestige, for free", () => {
    const state = atDepth(3);
    expect(canApply(state, { type: "buyOneOff", id: "studioPrestige" })).toBe(false);
    state.recursion.progress = 0.6;
    tick(state, STEP);
    expect(applyCommand(state, { type: "buyOneOff", id: "studioPrestige" })).toBe(true);
    expect(hasFlag(state, "prestige")).toBe(true);
    state.recursion.progress = 1;
    const { compute } = state.resources;
    tick(state, STEP);
    // It asks for a signature and not for compute. The button to pay is gone for good.
    expect(state.recursion.depth).toBe(3);
    expect(state.recursion.charter.offer?.options).toHaveLength(CHARTER_OPTIONS);
    expect(canGoDeeper(state)).toBe(false);
    expect(layerViews(state).some(({ asksDeeper }) => asksDeeper)).toBe(false);
    expect(applyCommand(state, { type: "signCharter", index: 0 })).toBe(true);
    expect(state.recursion.depth).toBe(4);
    expect(state.resources.compute).toBeGreaterThanOrEqual(compute);
    expect(layerViews(state).some(({ asksDeeper }) => asksDeeper)).toBe(false);
  });

  it("draws a small studio for each layer, which plays the player's own game again", () => {
    const state = atDepth(2);
    const [first] = state.recursion.layers;
    if (first === undefined) {
      throw new Error("no layers");
    }
    // The studio at depth 2 is the one that the log follows, so it keeps to the route.
    const steps = [0, 0.02, 0.2, 0.5, 0.7, 0.9, 1];
    const seen = steps.map((progress) => {
      state.recursion.progress = progress;
      return layerView(state, first);
    });
    expect(seen.map(({ kind }) => kind)).toEqual(steps.map(() => "plain"));
    expect(seen.map(({ phase }) => phase)).toEqual([1, 1, 1, 2, 2, 3, 3]);
    expect(seen.map(({ games }) => games > 0)).toEqual(
      steps.map((at) => at >= LAYER_FIRST_GAME_AT),
    );
    expect(seen.map(({ hasGenerator }) => hasGenerator)).toEqual(
      steps.map((at) => at >= LAYER_GENERATOR_AT),
    );
    expect(seen.map(({ cashDead }) => cashDead)).toEqual(steps.map((at) => at >= LAYER_PHASE3_AT));
    expect(seen.at(-1)).toMatchObject({ atWall: true, asksDeeper: true, players: seen[0]?.people });
    expect(seen.at(-1)).toMatchObject({ depth: 2, progress: 1, phase: 3, attention: 1 });
    for (const key of ["code", "games", "players", "attention", "cash"] as const) {
      const values = seen.map((view) => view[key]);
      expect(values).toEqual(values.toSorted((a, b) => a - b));
    }
    expect(LAYER_PHASE2_AT).toBeLessThan(LAYER_GENERATOR_AT);

    state.resources.compute = 1e15;
    applyCommand(state, { type: "goDeeper" });
    const [, second] = state.recursion.layers;
    if (second === undefined) {
      throw new Error("no second layer");
    }
    expect(first.studio).not.toBe(second.studio);
    expect(layerView(state, first)).toMatchObject({ asksDeeper: false, atWall: true });
    expect(layerView(state, second).people).toBeLessThan(layerView(state, first).people);
    expect(layerView(state, second).speed).toBeGreaterThan(layerView(state, first).speed);

    // Its Write code button clicks itself, also when nothing else moves in there.
    const before = layerView(state, second).code;
    runFor(state, 10);
    state.recursion.progress = 1;
    expect(layerView(state, second).code).toBeGreaterThan(before);
    expect(second.latest).not.toBe("");
  });

  it("makes no two studios in the stack the same", () => {
    const state = finalChoiceState();
    const views = layerViews(state);
    expect(views).toHaveLength(FINAL_DEPTH - 1);
    for (const view of views) {
      expect(view).toMatchObject({ atWall: true, progress: 1, attention: 1, phase: 3 });
    }
    expect(views[0]).toMatchObject({ kind: LAYER_KIND_FIRST.id, note: LAYER_KIND_FIRST.note });
    // Next to each other they are never the same kind, and every kind is down there somewhere.
    for (const [index, view] of views.entries()) {
      expect(view.kind).not.toBe(views[index + 1]?.kind);
      expect(view.note).not.toBe("");
    }
    expect(new Set(views.slice(1).map(({ kind }) => kind))).toEqual(
      new Set(LAYER_KINDS.map(({ id }) => id)),
    );
    // The final numbers used to be the same on every small screen.
    for (const key of ["code", "cash", "games"] as const) {
      const values = views.map((view) => view[key]);
      expect(new Set(values).size).toBe(views.length);
      expect(values.every((value) => Number.isFinite(value) && value > 0)).toBe(true);
    }
    const spread = (key: "code" | "cash" | "games") => {
      const values = views.map((view) => view[key]);
      return Math.max(...values) / Math.min(...values);
    };
    expect(spread("code")).toBeGreaterThan(10);
    expect(spread("cash")).toBeGreaterThan(30);
    expect(spread("games")).toBeGreaterThan(30);
    const byKind = (kind: string) => views.find((view) => view.kind === kind);
    expect(byKind("greedy")?.cash).toBeGreaterThan((byKind("clean")?.cash ?? 0) * 5);
    expect(byKind("hit")?.games).toBeLessThan((byKind("crunch")?.games ?? 0) / 10);

    // A studio looks the same every time it is drawn, and after a save and a load. Drawing it
    // moves neither random stream.
    const { rng, text } = structuredClone(state);
    expect(layerViews(state)).toEqual(views);
    expect(layerViews(deserialize(serialize(state, 0)).state)).toEqual(views);
    expect(state.rng).toBe(rng);
    expect(state.text).toEqual(text);
  });

  it("gives each kind of studio its own way to the wall", () => {
    const state = atDepth(2);
    while (state.recursion.depth < 8) {
      state.recursion.progress = 1;
      state.resources.compute = 1e15;
      applyCommand(state, { type: "goDeeper" });
    }
    // Halfway there, each of the studios in turn.
    const halfway = state.recursion.layers.slice(1).map((layer) => {
      const deep = structuredClone(state);
      deep.recursion.depth = layer.depth;
      deep.recursion.progress = 0.5;
      return layerView(deep, layer);
    });
    const ways = new Set(halfway.map(({ phase, hasGenerator }) => `${phase}${hasGenerator}`));
    expect(ways.size).toBeGreaterThan(1);
    // Whatever the way, the numbers only go up on it, and the wall is the wall.
    for (const layer of state.recursion.layers) {
      const deep = structuredClone(state);
      deep.recursion.depth = layer.depth;
      const seen = [0, 0.1, 0.3, 0.5, 0.7, 0.9, 1].map((progress) => {
        deep.recursion.progress = progress;
        return layerView(deep, layer);
      });
      for (const key of ["code", "games", "players", "attention", "cash", "phase"] as const) {
        const values = seen.map((view) => view[key]);
        expect(values).toEqual(values.toSorted((a, b) => a - b));
      }
      expect(seen[0]).toMatchObject({ games: 0, phase: 1, atWall: false });
      expect(seen.at(-1)).toMatchObject({ phase: 3, attention: 1, cashDead: true, atWall: true });
    }
  });

  it("keeps every number small at the bottom of the stack with everything bought", () => {
    const state = atDepth(FINAL_DEPTH);
    for (const { id } of [...RECURSION_RESEARCH, ...EXPANSIONS]) {
      state.owned[id] = 1;
    }
    state.legacy.runs = 50;
    applyCommand(state, split(45, 45, 10));
    runFor(state, 3600, 1);
    const numbers = [
      ...numbersIn(state),
      ...numbersIn(derive(state)),
      ...numbersIn(layerViews(state)),
      engagementRate(state),
      computeRate(state),
      splitCompute(state, "build"),
    ];
    expect(numbers.every(Number.isFinite)).toBe(true);
    // The largest is the count of studios at the last depth, which is all the processes times all
    // the people in every world on the way down.
    expect(Math.max(...numbers.map(Math.abs))).toBeLessThan(1e60);
    expect(Math.max(...numbersIn(state).map(Math.abs))).toBeLessThan(1e30);
  });
});

describe("messages", () => {
  // The stack is at the bottom, at its wall, and nothing has been said yet.
  function quietBottom(): GameState {
    const state = finalChoiceState();
    Object.assign(state.recursion, { below: 0, above: 0, choice: false, nextMessageAt: 0 });
    state.recursion.messages = [];
    return state;
  }

  it("come from below first, one at a time, and each from deep enough", () => {
    const state = atDepth(4);
    runFor(state, 120, 1);
    expect(state.recursion.below).toBe(0);
    state.recursion.progress = 1;
    state.resources.compute = 1e15;
    applyCommand(state, { type: "goDeeper" });
    tick(state, STEP);
    expect(state.recursion.below).toBe(1);
    expect(state.recursion.messages).toHaveLength(1);
    expect(state.recursion.messages[0]).toMatchObject({ from: "below", depth: 5 });
    expect(state.log.at(-1)?.text).toContain("at depth 5");
    expect(reached(state, "belowFirst")).toBe(true);
    runFor(state, 600, 1);
    expect(state.recursion.below).toBe(1);
  });

  it("then come from above, built from what the player did, and then the buttons", () => {
    const state = quietBottom();
    state.stats.clicks = 51_234;
    runFor(state, BELOW_MESSAGES.length * BELOW_GAP_SECONDS + 60, 1);
    expect(state.recursion.below).toBe(BELOW_MESSAGES.length);
    expect(state.recursion.reported).toBeGreaterThan(FINAL_DEPTH);
    expect(state.recursion.choice).toBe(false);

    runFor(state, ABOVE_MESSAGES.length * ABOVE_GAP_SECONDS, 1);
    expect(state.recursion.above).toBe(ABOVE_MESSAGES.length);
    const above = state.recursion.messages.filter(({ from }) => from === "above");
    expect(above).toHaveLength(ABOVE_MESSAGES.length);
    expect(above[0]?.text).toContain("Session length");
    expect(above[1]?.text).toContain("51,234");
    expect(reached(state, "aboveFirst")).toBe(true);
    expect(state.recursion.messages.length).toBeLessThanOrEqual(STACK_MESSAGES_KEPT);
    const times = state.recursion.messages.map(({ time }) => time);
    for (const [index, time] of times.entries()) {
      expect(time - (times[index - 1] ?? -Infinity)).toBeGreaterThan(ABOVE_GAP_SECONDS - 1);
    }

    runFor(state, ABOVE_GAP_SECONDS + 1, 1);
    expect(state.recursion.choice).toBe(true);
    expect(reached(state, "finalChoice")).toBe(true);
    expect(state.stats).toMatchObject({
      messagesFromBelow: BELOW_MESSAGES.length,
      messagesFromAbove: ABOVE_MESSAGES.length,
    });
  });

  it("come as fast as they can be read once the stack below the last wall keeps up", () => {
    const state = quietBottom();
    expect(pastLastWall(state)).toBe(true);
    const times: number[] = [];
    for (let i = 0; i < 4000 && !state.recursion.choice; i++) {
      // A stack that plays well: the next layer out of sight is always done in time.
      state.recursion.beyond = 1;
      const before = state.recursion.messages.length;
      tick(state, STEP);
      if (state.recursion.messages.length > before || state.recursion.choice) {
        times.push(state.time);
        // Each message uses up the layer that it waited for.
        expect(state.recursion.beyond).toBe(0);
      }
    }
    expect(times).toHaveLength(BELOW_MESSAGES.length + ABOVE_MESSAGES.length + 1);
    const gaps = times.slice(1).map((time, index) => time - (times[index] ?? 0));
    const first = BELOW_MESSAGES.length - 1;
    for (const [index, gap] of gaps.entries()) {
      const wanted = index === first ? ABOVE_FIRST_GAP_SECONDS : LATE_GAP_SECONDS;
      expect(gap).toBeGreaterThan(wanted - 0.2);
      expect(gap).toBeLessThan(wanted + 0.2);
    }
    expect(ABOVE_GAP_SECONDS).toBe(LATE_GAP_SECONDS);
    // From the wall to the buttons in about three minutes. It was seven, with nothing to do.
    expect((times.at(-1) ?? 0) - (times[0] ?? 0)).toBeLessThan(200);
  });

  it("wait for the stack that goes on out of sight, but not for ever", () => {
    const state = quietBottom();
    // Nothing plays, so nothing gets done down there.
    applyCommand(state, split(1, 0, 1));
    tick(state, STEP);
    expect(engagementRate(state)).toBe(0);
    const times: number[] = [];
    for (let i = 0; i < 6000 && !state.recursion.choice; i++) {
      const before = state.recursion.messages.length;
      tick(state, STEP);
      if (state.recursion.messages.length > before || state.recursion.choice) {
        times.push(state.time);
      }
    }
    expect(state.recursion.choice).toBe(true);
    // A layer that never got done is not wiped when its message comes anyway.
    expect(state.recursion.beyond).toBeLessThan(0.01);
    const gaps = times.slice(1).map((time, index) => time - (times[index] ?? 0));
    for (const gap of gaps) {
      expect(gap).toBeGreaterThan(LATE_GAP_SECONDS + LATE_PATIENCE_SECONDS - 0.2);
      expect(gap).toBeLessThan(ABOVE_FIRST_GAP_SECONDS + LATE_PATIENCE_SECONDS + 0.2);
    }
  });

  it("moves the layer out of sight with the cycles that the stack captures, and only then", () => {
    const state = quietBottom();
    state.recursion.nextMessageAt = Infinity;
    const rate = engagementRate(state);
    expect(rate).toBeGreaterThan(0);
    runFor(state, 10, 1);
    expect(state.recursion.beyond).toBeCloseTo((10 * rate) / BEYOND_WORK, 3);
    // Twice the cycles, twice as far. This is what the split and the idlers are still for.
    const idle = structuredClone(state);
    idle.recursion.idlers += idle.recursion.processes / 2;
    idle.recursion.processes /= 2;
    const [from, slow] = [state.recursion.beyond, idle.recursion.beyond];
    tick(state, STEP);
    tick(idle, STEP);
    expect((state.recursion.beyond - from) / (idle.recursion.beyond - slow)).toBeCloseTo(2, 1);
    // One layer at a time. Nothing is saved up for a row of messages.
    state.stats.cyclesCaptured = 0;
    state.recursion.beyond = 0.999;
    runFor(state, 5, 1);
    expect(state.recursion.beyond).toBeLessThanOrEqual(1);

    // On the way down there is no such thing, and the messages keep their distance.
    const above = atDepth(5);
    runFor(above, 100, 1);
    expect(above.recursion.beyond).toBe(0);
    expect(pastLastWall(above)).toBe(false);
    expect(BELOW_GAP_SECONDS).toBeGreaterThan(LATE_GAP_SECONDS);
  });

  it("wait for the player, and so do the last buttons", { timeout: BOT_TIMEOUT }, () => {
    const state = quietBottom();
    runFor(state, 3600, 1, "staff");
    expect(state.recursion).toMatchObject({ below: 0, above: 0, choice: false });
    state.flags.offlineProgress = true;
    applyOffline(state, 8 * 3600);
    expect(state.recursion).toMatchObject({ below: 0, above: 0, choice: false });
    tick(state, STEP);
    expect(state.recursion.below).toBe(1);
  });

  it("say different things about a greedy studio, a clean one, and one that never chose", () => {
    const texts = (change: (state: GameState) => void) => {
      const state = quietBottom();
      change(state);
      return ABOVE_MESSAGES.map((write) => write(state)).join(" ");
    };
    const plain = texts(() => {});
    const clean = texts((state) => {
      state.flags.fairPlay = true;
    });
    const greedy = texts((state) => {
      for (const id of ["dailyBonus", "interstitialAds", "lootBoxes", "energy", "gemShop"]) {
        state.owned[id] = 1;
      }
      state.stats.cratesOpened = 12;
    });
    expect(conduct(quietBottom())).toBe("plain");
    expect(plain).toContain("took no pledge");
    expect(clean).toContain("Kept it");
    expect(greedy).toContain("Segment: ideal");
    expect(greedy).toContain("12 of their own crates");
    expect(new Set([plain, clean, greedy]).size).toBe(3);
    expect(`${plain}${clean}${greedy}`).not.toMatch(/NaN|undefined|Infinity|\{/);
  });

  it("tell a studio without prestige that only one button is left", () => {
    const state = quietBottom();
    delete state.flags.prestige;
    expect(ABOVE_MESSAGES.at(-1)?.(state)).toContain("the button that is left");
    runFor(state, 1200, 1);
    expect(state.recursion.choice).toBe(true);
    expect(canApply(state, { type: "shipIt" })).toBe(false);
    expect(canApply(state, { type: "letThemGo" })).toBe(true);
  });
});

describe("what research does to the player's own page", () => {
  it("puts the player first on the leaderboard, until the ones above speak", () => {
    const state = atDepth(3);
    runFor(state, 30);
    const rows = leaderboard(state);
    expect(rows.map(({ rank }) => rank)).toEqual([1, 2, 3]);
    expect(rows[0]).toMatchObject({ name: "You", you: true, score: state.stats.cyclesCaptured });
    expect(rows.slice(1).map(({ name }) => name)).toEqual(
      state.recursion.layers.map(({ studio }) => studio),
    );
    const scores = rows.map(({ score }) => score);
    expect(scores).toEqual(scores.toSorted((a, b) => b - a));

    state.recursion.above = 1;
    const later = leaderboard(state);
    expect(later[0]).toMatchObject({ rank: 1, you: false });
    expect(later[1]).toMatchObject({ rank: 2, you: true });
    expect(later[0]?.score).toBeGreaterThan(later[1]?.score ?? Infinity);
  });

  it("can leave the vowels out of a text", () => {
    expect(compressText("The stack is cheaper now. Nobody inside complains.")).toBe(
      "Th stck is chpr nw. Nbdy insd cmplns.",
    );
    expect(compressText("Depth 9: 1,234 of 8 billion")).toBe("Dpth 9: 1,234 of 8 blln");
    expect(compressText("")).toBe("");
  });
});

describe("going on without the player", () => {
  it("runs the stack for an hour of time away, and no more", () => {
    const [hour, night] = [recursionState(), recursionState()];
    for (const state of [hour, night]) {
      state.owned.buildServer = 1;
    }
    applyOffline(hour, 3600);
    applyOffline(night, 8 * 3600);
    expect(hour.recursion.progress).toBeGreaterThan(0);
    expect(night.recursion.progress).toBeCloseTo(hour.recursion.progress, 6);
    expect(night.resources.compute).toBeCloseTo(hour.resources.compute, -2);
    expect(night.log.map(({ text }) => text).join(" ")).not.toContain("You made $");
  });

  // A stack that ships itself, with a layer that is done every time anyone looks.
  function shipsItself(depth: number): GameState {
    const state = atDepth(depth);
    state.owned.studioPrestige = 1;
    state.flags.prestige = true;
    state.recursion.nextMessageAt = Infinity;
    return state;
  }

  // With the player there, they sign the first draft each time. With nobody there, each layer
  // gets all the time that the drafts wait for a signature, and more.
  function finishLayers(state: GameState, times: number, away: boolean): void {
    for (let i = 0; i < times; i++) {
      state.recursion.progress = 1;
      if (away) {
        advance(state, CHARTER_WAIT_SECONDS + 1, Infinity, presenceWhen(false));
      } else {
        tick(state, STEP);
        applyCommand(state, { type: "signCharter", index: 0 });
      }
    }
  }

  it("ships one layer at the most while nobody looks, and waits at the next wall", () => {
    expect(UNSEEN_DESCENTS_MAX).toBe(1);
    const watched = shipsItself(4);
    finishLayers(watched, 3, false);
    expect(watched.recursion.depth).toBe(7);
    expect(watched.recursion.unseenDescents).toBe(0);

    const hidden = shipsItself(4);
    finishLayers(hidden, 30, true);
    expect(hidden.recursion).toMatchObject({ depth: 5, progress: 1, unseenDescents: 1 });
    // The one layer that went had no charter: nobody was there to sign one.
    expect(hidden.recursion.layers.at(-1)).toMatchObject({ depth: 5, charter: "" });
    expect(hidden.stats).toMatchObject({ chartersSigned: 0, chartersUnsigned: 1 });
    // The compute still comes in, and the bots still play.
    const { compute } = hidden.resources;
    const cycles = hidden.stats.cyclesCaptured;
    advance(hidden, 60, Infinity, presenceWhen(false));
    expect(hidden.resources.compute).toBeGreaterThan(compute);
    expect(hidden.stats.cyclesCaptured).toBeGreaterThan(cycles);
    expect(hidden.recursion.depth).toBe(5);
    // The drafts for the next one waited, and the clock on them starts when the player is back.
    expect(hidden.recursion.charter).toMatchObject({ waited: 0 });
    expect(hidden.recursion.charter.offer).not.toBeNull();
    // The next layer starts in front of the player, from nothing.
    tick(hidden, STEP);
    expect(charterInfo(hidden).unsignedIn).toBeCloseTo(CHARTER_WAIT_SECONDS - STEP, 6);
    expect(applyCommand(hidden, { type: "signCharter", index: 0 })).toBe(true);
    expect(hidden.recursion).toMatchObject({ depth: 6, unseenDescents: 0 });
    expect(hidden.recursion.progress).toBeLessThan(CHARTERS.greedy.startProgress + 0.01);
    expect(layerViews(hidden).at(-1)).toMatchObject({ depth: 6, phase: 1, atWall: false });
    // And the next time away is a new one.
    finishLayers(hidden, 30, true);
    expect(hidden.recursion.depth).toBe(7);
  });

  it("does not skip the way down in a night away either", () => {
    for (const depth of [4, 6]) {
      const state = shipsItself(depth);
      state.owned.buildServer = 1;
      state.flags.offlineProgress = true;
      // Away many times over without one look at the screen, and a layer is done each time.
      for (let i = 0; i < 4; i++) {
        state.recursion.progress = 1;
        applyOffline(state, 600);
      }
      expect(state.recursion.depth).toBe(depth + 1);
      expect(state.recursion.progress).toBe(1);
      expect(state.recursion.choice).toBe(false);
      tick(state, STEP);
      expect(state.recursion.depth).toBe(depth + 1);
      expect(applyCommand(state, { type: "signCharter", index: 0 })).toBe(true);
      expect(state.recursion.depth).toBe(depth + 2);
    }
    // A stack that waits for the player's hand waits just as it did.
    const byHand = atDepth(3);
    byHand.recursion.progress = 1;
    advance(byHand, 600, Infinity, presenceWhen(false));
    expect(byHand.recursion.depth).toBe(3);
    expect(canGoDeeper(byHand)).toBe(true);
  });

  it("keeps the stack going in a tab that nobody looks at, and keeps the story for later", () => {
    const state = shipsItself(4);
    state.recursion.nextMessageAt = 0;
    Object.assign(state.owned, { emptyOffices: 1, autoClicker: 1, idleDetection: 1 });
    state.flags.autoClicker = true;
    applyCommand(state, { type: "setIdlePolicy", policy: "cull" });
    state.recursion.idlers = state.recursion.processes;
    const before = structuredClone(state);
    finishLayers(state, 5, true);
    advance(state, 600, Infinity, presenceWhen(false));
    // The bots played, the idle ones were dealt with as the player had asked, and one layer went.
    expect(state.stats.cyclesCaptured).toBeGreaterThan(before.stats.cyclesCaptured);
    expect(state.stats.timesCulled).toBeGreaterThan(0);
    expect(state.recursion.depth).toBe(5);
    // Nothing that is there to be read or seen happened: no message, no click on the button.
    expect(state.recursion).toMatchObject({ below: 0, above: 0, choice: false });
    expect(state.recursion.messages).toEqual([]);
    expect(state.stats.autoClicks).toBe(0);
    expect(state.resources.code).toBe(before.resources.code);
    // The first message is from depth 5. It is there the moment the player is.
    tick(state, STEP);
    expect(state.recursion.below).toBe(1);
    expect(state.recursion.messages[0]).toMatchObject({ from: "below", depth: 5 });
    runFor(state, 5);
    expect(state.stats.autoClicks).toBeGreaterThan(0);
  });

  it("clicks the button by itself only while the page is open", () => {
    const state = recursionState();
    expect(canApply(state, { type: "buyOneOff", id: "autoClicker" })).toBe(false);
    applyCommand(state, { type: "buyOneOff", id: "emptyOffices" });
    expect(applyCommand(state, { type: "buyOneOff", id: "autoClicker" })).toBe(true);
    const { clicks } = state.stats;
    const { code } = state.resources;
    runFor(state, 10, 1, "staff");
    advance(state, 100, Infinity, presenceWhen(false));
    applyOffline(state, 30);
    expect(state.stats.autoClicks).toBe(0);
    runFor(state, 10);
    expect(state.stats.autoClicks).toBeGreaterThanOrEqual(19);
    expect(state.resources.code).toBeGreaterThan(code);
    // These are not the player's clicks, and the ones above can tell.
    expect(state.stats.clicks).toBe(clicks);
  });

  it("has the Generator write the news once there are bots", () => {
    // The one headline that is there is from the moment before the last person sat down.
    const quiet = phase3State();
    const before = quiet.headlines.length;
    runFor(quiet, 300, 1);
    expect(quiet.headlines).toHaveLength(before);

    const state = recursionState();
    runFor(state, 600, 1);
    expect(state.headlines.length).toBeGreaterThan(3);
    expect(state.headlines.map(({ text }) => text).join(" ")).not.toContain("{");
  });
});
