import { describe, expect, it } from "vitest";
import type { MilestoneId } from "../src/sim/content/milestones";
import { derive } from "../src/sim/derived";
import { averageRating, greedEffects, greedTolerance } from "../src/sim/rates";
import { minutesToPhase2 } from "../tools/experiments";
import { activePlayer, POLICIES } from "../tools/policies";
import { dryWatcher, longestRevealGap, run } from "../tools/runner";
import { BOT_TIMEOUT, revealedState, shipOne } from "./helpers";

// PLAN.md says when things should show up. The windows here are a little wider than the plan, so
// that a small change to one number does not break them. If a test fails, change the balance, not
// the window, unless the plan has changed.

const SEEDS = [1, 2, 3];

function playToPhase2(id: keyof typeof POLICIES, seed: number) {
  const dry = dryWatcher();
  const ships: number[] = [];
  let ratings = 0;
  let samples = 0;
  const state = run({
    seed,
    policy: POLICIES[id].create(),
    maxSeconds: 2 * 3600,
    until: "phase2",
    watch: (now) => {
      dry.watch(now);
      if (now.stats.gamesShipped > ships.length) {
        ships.push(now.time);
      }
      // The first games are bad on purpose.
      if (now.time > 600 && now.phase === 1) {
        ratings += averageRating(now) ?? 0;
        samples += 1;
      }
    },
  });
  const shipGap = Math.max(...ships.slice(1).map((time, i) => time - (ships[i] ?? 0)));
  const minute = (milestone: MilestoneId) => (state.milestones[milestone] ?? Infinity) / 60;
  return { state, minute, dry: dry.longest(), shipGap, rating: ratings / samples };
}

function expectBetween(value: number, low: number, high: number): void {
  expect(value).toBeGreaterThanOrEqual(low);
  expect(value).toBeLessThanOrEqual(high);
}

describe.each(SEEDS)("an active player, seed %i", (seed) => {
  const { state, minute, dry, shipGap, rating } = playToPhase2("active", seed);

  it("reaches each beat on time", () => {
    expectBetween(minute("firstGame"), 0.4, 1.5);
    expectBetween(minute("firstCoder"), 1.3, 3);
    expectBetween(minute("firstResearch"), 3.5, 5);
    expectBetween(minute("greedRevealed"), 4.5, 6.5);
    expect(minute("bugsRevealed")).toBeLessThan(20);
    expect(minute("firstStaff")).toBeLessThan(20);
    expect(minute("crunchRevealed")).toBeLessThan(20);
    expectBetween(minute("phase2"), 33.5, 45);
  });

  it("changes the page early, since that is the best idea in the game", () => {
    expect(minute("numberFormattingOn")).toBeLessThan(6);
    expectBetween(minute("colorOn"), 7.5, 9.5);
  });

  it("ships all the time, with ratings that fair play deserves", () => {
    expect(shipGap).toBeLessThan(180);
    expect(rating).toBeGreaterThan(3.4);
  });

  it("does not need the forum button for long", () => {
    expect(state.stats.forumPosts).toBeLessThan(45);
  });

  it("never waits much more than 4 minutes for something new", () => {
    expect(longestRevealGap(state).seconds).toBeLessThan(245);
  });

  it("always has something to buy soon", () => {
    expect(dry.seconds).toBeLessThan(60);
  });
});

it.each(SEEDS)("a casual player gets there too, seed %i", { timeout: BOT_TIMEOUT }, (seed) => {
  const { state, minute, dry } = playToPhase2("casual", seed);
  expectBetween(minute("phase2"), 45, 75);
  expect(minute("numberFormattingOn")).toBeLessThan(10);
  expect(longestRevealGap(state).seconds).toBeLessThan(310);
  expect(dry.seconds).toBeLessThan(110);
});

describe("choices", { timeout: BOT_TIMEOUT }, () => {
  const minutes = (changes: Parameters<typeof activePlayer>[0]) =>
    minutesToPhase2(() => activePlayer(changes), [1, 2]);

  it.each([true, false])("neither end of the greed slider is best, dark patterns: %s", (dark) => {
    const [none, middle, all] = [0, 45, 100].map((greed) => minutes({ greed, darkPatterns: dark }));
    expect(none).toBeGreaterThan((middle ?? Infinity) * 1.2);
    expect(all).toBeGreaterThan((middle ?? Infinity) * 1.2);
  });

  it("crunch pays in bursts, and is worse than nothing all the time", () => {
    const [never, bursts, always] = (["never", "bursts", "always"] as const).map((crunch) =>
      minutes({ crunch }),
    );
    expect(never).toBeGreaterThan((bursts ?? Infinity) * 1.05);
    expect(always).toBeGreaterThan((never ?? Infinity) * 1.05);
  });

  it("a studio that people like gets away with more greed", () => {
    const best = [10, 90].map((goodwill) => {
      const state = shipOne(revealedState());
      const derived = derive(state);
      const income = (greed: number) => {
        const effects = greedEffects(greed, greedTolerance(state, derived, goodwill));
        return effects.cashMult / effects.churnMult;
      };
      const greeds = Array.from({ length: 21 }, (_, i) => i * 5);
      return greeds.toSorted((a, b) => income(b) - income(a))[0] ?? 0;
    });
    expect(best[1]).toBeGreaterThanOrEqual((best[0] ?? Infinity) + 10);
  });

  it("good play without dark patterns gets close to 4 stars, and 5 star reviews", () => {
    const { rating, state } = playToPhase2("clean", 1);
    expect(rating).toBeGreaterThan(3.8);
    expect(state.achievements.fiveStars).toBeDefined();
  });

  it("a clean studio is about as fast as a greedy one", () => {
    const ratio = minutes({ darkPatterns: false }) / minutes({ darkPatterns: true });
    expectBetween(ratio, 0.88, 1.14);
  });
});
