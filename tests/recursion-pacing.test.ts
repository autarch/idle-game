import { describe, expect, it } from "vitest";
import { applyCommand } from "../src/sim/commands";
import { FINAL_DEPTH } from "../src/sim/content/recursion";
import { applyOffline } from "../src/sim/offline";
import { isOver } from "../src/sim/recursion";
import { deserialize, serialize } from "../src/sim/save";
import type { GameState } from "../src/sim/state";
import { POLICIES } from "../tools/policies";
import { dryWatcher, longestRevealGap, run } from "../tools/runner";
import { BOT_TIMEOUT, runFor } from "./helpers";
import { chartersAreAChoice, choicesCostTime } from "./recursion-choices";
import { expectBetween, play } from "./recursion-pacing";

// The same as pacing.test.ts and platform-pacing.test.ts, for phase 3 and the two endings. All the
// bot tests of phase 3 are in this one file, so that they run one after the other. The machine is
// busy enough with the bots of phases 1 and 2.

const DEPTHS = [
  "depth2",
  "depth3",
  "depth4",
  "depth5",
  "depth6",
  "depth7",
  "depth8",
  "depth9",
] as const;

describe("an active player in phase 3", { timeout: BOT_TIMEOUT }, () => {
  const { start, state, minute, sincePhase3, gap } = play("active", 1);

  it("has bots within a few minutes, and the first nested studio at about 3 hours", () => {
    expectBetween(sincePhase3("generatorProposes"), 1, 2);
    expect(sincePhase3("syntheticOn")).toBeLessThan(4);
    expect(sincePhase3("splitRevealed")).toBeLessThan(5);
    expect(sincePhase3("idlersRevealed")).toBeLessThan(10);
    expectBetween(sincePhase3("wallReached"), 30, 48);
    expectBetween(minute("depth2"), 170, 195);
  });

  it("gets to the final choice between 3:30 and 4:00, or close to it", () => {
    expectBetween(minute("finalChoice"), 205, 245);
    expect(state.recursion.depth).toBe(FINAL_DEPTH);
    expect(minute("belowFirst")).toBeLessThan(minute("aboveFirst"));
    expect(minute("aboveFirst")).toBeLessThan(minute("finalChoice"));
  });

  it("never waits much more than 6 minutes for something new", () => {
    expect(gap.seconds).toBeLessThan(380);
  });

  it("goes down faster and faster", () => {
    const times = DEPTHS.map(minute);
    const waits = times.slice(1).map((time, index) => time - (times[index] ?? 0));
    for (const [index, wait] of waits.entries()) {
      // A layer may take longer than the one before it, but not much. Since the charters, the
      // one before may have started a third of the way in, or this one may have a higher wall.
      expect(wait).toBeLessThan((waits[index - 1] ?? Infinity) * 1.7);
    }
    expect(waits.at(-1)).toBeLessThan((waits[0] ?? 0) / 2);
    // The whole way down from the first studio takes about half an hour.
    expectBetween(minute("depth9") - minute("depth2"), 18, 40);
  });

  it("invents prestige on the way, and deals with idlers both ways", () => {
    expectBetween(minute("prestigeOn"), minute("depth3"), minute("depth5"));
    expect(state.stats.timesReengaged).toBeGreaterThan(3);
    expect(state.stats.timesCulled).toBeGreaterThan(3);
  });

  it("signs a charter every few minutes on the way down from prestige", () => {
    expect(state.stats.chartersSigned).toBe(FINAL_DEPTH - 3);
    expect(state.stats.chartersUnsigned).toBe(0);
    const from = state.milestones.prestigeOn ?? 0;
    const asked = state.recursion.layers
      .filter(({ startedAt }) => startedAt > from)
      .map(({ startedAt }) => startedAt);
    const times = [from, ...asked, state.milestones.finalChoice ?? Infinity];
    const waits = times.slice(1).map((time, index) => (time - (times[index] ?? 0)) / 60);
    for (const wait of waits) {
      expectBetween(wait, 1, 5);
    }
    // And not the same one every time.
    const kinds = new Set(state.recursion.layers.map(({ charter }) => charter));
    kinds.delete("");
    expect(kinds.size).toBeGreaterThanOrEqual(3);
  });

  it("keeps the numbers readable", () => {
    const { recursion, resources, stats } = state;
    const values = [
      ...Object.values(resources),
      ...Object.values(stats),
      recursion.processes,
      recursion.idlers,
    ];
    expect(values.every(Number.isFinite)).toBe(true);
    expect(Math.max(...values.map(Math.abs))).toBeLessThan(1e24);
  });

  chartersAreAChoice(start, true);

  describe("and then ships it", () => {
    const first = state.milestones.finalChoice ?? Infinity;
    const again = structuredClone(state);
    applyCommand(again, { type: "shipIt" });
    const dry = dryWatcher();
    run({
      seed: 1,
      from: again,
      policy: POLICIES.active.create(),
      maxSeconds: first,
      until: "finalChoice",
      watch: dry.watch,
    });
    const { phase2 = Infinity, phase3 = Infinity, finalChoice = Infinity } = again.milestones;

    it("plays the second run 25% to 40% faster, or close to it", () => {
      expect(again.legacy.runs).toBe(1);
      expectBetween(finalChoice / first, 0.57, 0.78);
      expect(again.recursion.depth).toBe(FINAL_DEPTH);
    });

    it("has no more dead air in the second run than in the first", () => {
      expect(longestRevealGap(again, 0, phase2).seconds).toBeLessThan(245);
      expect(longestRevealGap(again, phase2, phase3).seconds).toBeLessThan(390);
      expect(longestRevealGap(again, phase3, finalChoice).seconds).toBeLessThan(380);
      expect(dry.longest().seconds).toBeLessThan(60);
    });

    it("starts the second run with what the first one left, and no more", () => {
      expect(again.achievements.shipped).toBeDefined();
      expect(again.stats.autoClicks).toBeGreaterThan(1000);
      expect(again.achievements.helloWorld).toBe(0);
    });
  });

  describe("or lets them go", () => {
    const quiet = structuredClone(state);
    applyCommand(quiet, { type: "letThemGo" });
    const from = quiet.time;
    run({ seed: 1, from: quiet, policy: { act: () => [] }, maxSeconds: from + 3600 });

    it("runs to its end in a few minutes", () => {
      expect(isOver(quiet)).toBe(true);
      expectBetween(quiet.time - from, 120, 300);
      expect(Object.keys(quiet.flags)).toEqual(["cashDead"]);
      expect(quiet.recursion.layers).toEqual([]);
    });

    it("stays stopped across a save, a load, time away, and time at the screen", () => {
      const check = (each: GameState) => {
        const { state: loaded } = deserialize(serialize(each, 0));
        loaded.flags.offlineProgress = true;
        applyOffline(loaded, 8 * 3600);
        delete loaded.flags.offlineProgress;
        runFor(loaded, 600, 1);
        expect(loaded).toEqual(each);
      };
      check(quiet);
      // The same for a game that was saved in the middle of the shutdown, apart from the clock,
      // which only runs while the player watches.
      const half = structuredClone(state);
      applyCommand(half, { type: "letThemGo" });
      runFor(half, 60);
      const { state: loaded } = deserialize(serialize(half, 0));
      loaded.flags.offlineProgress = true;
      applyOffline(loaded, 8 * 3600);
      expect(loaded.time).toBe(half.time);
      runFor(loaded, 600);
      expect(isOver(loaded)).toBe(true);
      expect(Object.keys(loaded.flags)).toEqual(["cashDead"]);
    });
  });
});

describe("a clean player in phase 3", { timeout: BOT_TIMEOUT }, () => {
  const { start, state, minute, gap } = play("clean", 1);

  it("gets there in about the same time", () => {
    expectBetween(minute("depth2"), 170, 200);
    expectBetween(minute("finalChoice"), 205, 250);
    expect(gap.seconds).toBeLessThan(400);
  });

  it("is told by the ones above that the pledge was kept", () => {
    expect(state.recursion.messages.map(({ text }) => text).join(" ")).toContain("Kept it");
  });

  choicesCostTime(start, false);
  chartersAreAChoice(start, false);
});

// This player looks once in a while, leaves the sliders alone, and only ever brings idlers back.
it("a casual player gets there between 4:30 and 5:45, or close to it", {
  timeout: BOT_TIMEOUT,
}, () => {
  const { state, minute, sincePhase3, gap } = play("casual", 1);
  expect(sincePhase3("syntheticOn")).toBeLessThan(5);
  expectBetween(minute("finalChoice"), 265, 350);
  expect(gap.seconds).toBeLessThan(500);
  expect(state.stats.timesCulled).toBe(0);
  expect(state.achievements.nobodyLeftBehind).toBeDefined();
});
