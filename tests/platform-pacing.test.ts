import { describe, expect, it } from "vitest";
import type { MilestoneId } from "../src/sim/content/milestones";
import { attentionProgress } from "../src/sim/rates";
import type { GameState } from "../src/sim/state";
import { activePlayer, POLICIES } from "../tools/policies";
import { longestRevealGap, run } from "../tools/runner";
import { BOT_TIMEOUT } from "./helpers";

// The same as pacing.test.ts, for phase 2. The windows are a little wider than the plan here too.

function play(id: keyof typeof POLICIES, seed: number, watch?: (state: GameState) => void) {
  const state = run({
    seed,
    policy: POLICIES[id].create(),
    maxSeconds: 6 * 3600,
    until: "phase3",
    ...(watch === undefined ? {} : { watch }),
  });
  const minute = (milestone: MilestoneId) => (state.milestones[milestone] ?? Infinity) / 60;
  return { state, minute };
}

function expectBetween(value: number, low: number, high: number): void {
  expect(value).toBeGreaterThanOrEqual(low);
  expect(value).toBeLessThanOrEqual(high);
}

const mix = play("active", 1).state;

describe.each([1, 2])("an active player in phase 2, seed %i", (seed) => {
  const curve: number[] = [];
  const { state, minute } = play("active", seed, (now) => {
    if (now.phase === 2) {
      curve[Math.floor(now.time / 60)] = attentionProgress(now);
    }
  });

  it("reaches each beat on time", () => {
    expect(minute("themesRevealed")).toBeLessThan(50);
    expect(minute("slidersRevealed")).toBeLessThan(52);
    expectBetween(minute("rivalsRevealed"), 50, 66);
    expectBetween(minute("storeRevealed"), 62, 83);
    expectBetween(minute("generatorOn"), 90, 115);
    expectBetween(minute("phase3"), 134, 165);
  });

  it("never waits much more than 6 minutes for something new", () => {
    const gap = longestRevealGap(state, state.milestones.phase2, state.milestones.phase3);
    expect(gap.seconds).toBeLessThan(390);
  });

  it("speeds up into the wall", () => {
    // An hour and more for the first percent, and then the rest in less than a quarter of an hour.
    expectBetween(minute("phase3") - minute("attention1"), 5, 16);
    expect(minute("attention1") - minute("phase2")).toBeGreaterThan(60);
    expect(minute("attention50") - minute("attention10")).toBeLessThan(5);
    // From the first percent on it only goes up, but for one thing: a boost from an event, such as
    // a streamer, runs out, and the players it brought leave again. That can take a tenth off for
    // a minute or two, and it is on the screen why. Anything more than that would be a sag.
    const last = curve.filter((share) => share > 0.01);
    let high = 0;
    for (const share of last) {
      expect(share).toBeGreaterThan(high * 0.8);
      high = Math.max(high, share);
    }
    expect(last.at(-1)).toBe(high);
  });

  it("ends as a hit, not as a fade", () => {
    const most = curve.findIndex((share) => share >= 0.9);
    expect(minute("phase3") - most).toBeLessThan(3.5);
  });

  it("keeps the numbers readable", () => {
    for (const value of [...Object.values(state.resources), ...Object.values(state.stats)]) {
      expect(Math.abs(value)).toBeLessThan(1e15);
    }
  });
});

it("a clean player does it in the same time, with something new as often", {
  timeout: BOT_TIMEOUT,
}, () => {
  const { state, minute } = play("clean", 1);
  expectBetween(minute("phase3"), 132, 165);
  expectBetween(state.time / mix.time, 0.88, 1.12);
  const gap = longestRevealGap(state, state.milestones.phase2, state.milestones.phase3);
  expect(gap.seconds).toBeLessThan(450);
});

// This player looks once in a while, so what is new to them comes in lumps.
it("a casual player gets to phase 3 too", { timeout: BOT_TIMEOUT }, () => {
  const { state, minute } = play("casual", 1);
  expectBetween(minute("phase3"), 170, 240);
  const gap = longestRevealGap(state, state.milestones.phase2, state.milestones.phase3);
  expect(gap.seconds).toBeLessThan(560);
});

it.each(["newGames", "liveOps", "engine", "bugFixing"] as const)(
  "all work on %s is worse than a mix",
  { timeout: BOT_TIMEOUT },
  (job) => {
    const none = { newGames: 0, liveOps: 0, engine: 0, bugFixing: 0 };
    // Some of these never get there, so stop when it is clear enough.
    const state = run({
      seed: 1,
      policy: activePlayer({ allocation: { ...none, [job]: 100 } }),
      maxSeconds: mix.time * 1.25,
      until: "phase3",
    });
    expect(mix.phase).toBe(3);
    expect(state.phase).toBe(2);
  },
);
