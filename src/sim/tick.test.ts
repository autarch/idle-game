import { describe, expect, it } from "vitest";
import { runFor, shipOne } from "../../tests/helpers";
import { applyCommand } from "./commands";
import { FRESHNESS_DECAY_PER_SECOND, RETIRED_GAMES_KEPT } from "./content/games";
import { LOG_LIMIT } from "./log";
import { createInitialState } from "./state";
import { MAX_STEP, STEP } from "./tick";

const withOneGame = () => shipOne(createInitialState(1));

describe("tick", () => {
  it("moves sim time forward and makes nothing from nothing", () => {
    const state = createInitialState(1);
    runFor(state, 10);
    expect(state.time).toBeCloseTo(10);
    expect(state.resources).toMatchObject({ code: 0, cash: 0, ideas: 0, hype: 0, bugs: 0 });
  });

  it("gives a game a rise and a fall, and then retires it", () => {
    const state = withOneGame();
    const game = state.games[0];
    runFor(state, 60);
    const early = game?.players ?? 0;
    expect(early).toBeGreaterThan(1);
    expect(state.resources.cash).toBeGreaterThan(0);

    runFor(state, 2 / FRESHNESS_DECAY_PER_SECOND);
    expect(game?.players).toBeLessThan(game?.peakPlayers ?? 0);

    // In large steps, since this hour is most of the ticks in the file and nothing in it is new.
    runFor(state, 3600, MAX_STEP);
    expect(game).toMatchObject({ retired: true, players: 0 });
    expect(game?.earned).toBeCloseTo(state.stats.cashEarned);
  });

  it("gives nearly the same result with small and large steps", () => {
    const small = withOneGame();
    const large = withOneGame();
    runFor(small, 600, STEP);
    runFor(large, 600, MAX_STEP);
    const ratio = large.stats.cashEarned / small.stats.cashEarned;
    expect(ratio).toBeGreaterThan(0.98);
    expect(ratio).toBeLessThan(1.02);
  });

  it("records a milestone once, at the time it was first reached", () => {
    const state = withOneGame();
    runFor(state, 1);
    expect(state.milestones.firstGame).toBeCloseTo(STEP);
    expect(state.milestones.phase2).toBeUndefined();
  });

  it("does not let the log or the list of retired games grow forever", () => {
    const state = createInitialState(1);
    for (let i = 0; i < LOG_LIMIT; i++) {
      state.resources.code = 1e9;
      applyCommand(state, { type: "shipGame" });
    }
    const newest = state.games.at(-1)?.id;
    runFor(state, 3600, MAX_STEP);
    expect(state.log).toHaveLength(LOG_LIMIT);
    expect(state.games).toHaveLength(RETIRED_GAMES_KEPT);
    expect(state.games.at(-1)?.id).toBe(newest);
  });
});
