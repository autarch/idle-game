import { describe, expect, it } from "vitest";
import { revealedState, runFor, shipOne } from "../../tests/helpers";
import { applyCommand, canApply } from "./commands";
import {
  AUTO_UPDATE_AFTER_GAMES,
  AUTO_UPDATE_BELOW_FRESHNESS,
  AUTO_UPDATE_SHARE_MAX,
  AUTO_UPDATE_SHARE_MIN,
  AUTO_UPDATE_SHARE_START,
} from "./content/games";
import { MILESTONES } from "./content/milestones";
import { RESEARCH } from "./content/research";
import { BULK_BUY_COUNT } from "./content/work";
import { derive } from "./derived";
import { canBuyRepeatable } from "./purchases";
import { codeRate, liveGames } from "./rates";
import { deserialize, serialize } from "./save";
import { type GameState, ownedCount } from "./state";
import { MAX_STEP, STEP } from "./tick";
import {
  autoUpdateQueue,
  autoUpdateShare,
  autoUpdatesRunning,
  autoUpdatesUnlocked,
} from "./updates";

// A studio in the garage with a few games that have gone stale, and scripts that write code.
function garage(games = 4): GameState {
  const state = revealedState();
  for (let i = 0; i < games; i++) {
    shipOne(state);
  }
  for (const game of state.games) {
    game.freshness = 0.2;
    game.players = 100;
  }
  state.owned.autoCoder = 20;
  return state;
}

const research = (state: GameState) => {
  state.resources.ideas = 1000;
  return applyCommand(state, { type: "buyOneOff", id: "autoUpdates" });
};

describe("automatic updates", () => {
  it("shows up for a studio with four live games and a programmer", () => {
    const def = RESEARCH.find(({ id }) => id === "autoUpdates");
    const when = MILESTONES.find(({ id }) => id === "autoUpdatesRevealed")?.when;
    const state = garage(AUTO_UPDATE_AFTER_GAMES - 1);
    state.owned.programmer = 1;
    Object.assign(state.owned, { numberFormatting: 1, mechanicalKeyboard: 1, color: 1 });
    expect(when?.(state)).toBe(false);
    shipOne(state);
    state.owned.programmer = 0;
    expect(when?.(state)).toBe(false);
    state.owned.programmer = 1;
    expect(when?.(state)).toBe(true);
    // And it waits its turn on the list like the rest of the research.
    expect(def?.visibleWhen(state)).toBe(false);
    for (const id of ["tooltips", "jobListing", "spreadsheet", "progressBars", "betterCoffee"]) {
      state.owned[id] = 1;
    }
    state.owned.versionControl = 1;
    expect(def?.visibleWhen(state)).toBe(true);
  });

  it("is on from the moment it is researched, and can be switched off and set", () => {
    const state = garage();
    expect(canApply(state, { type: "setAutoUpdates", on: true })).toBe(false);
    for (const { id } of RESEARCH.slice(0, 12)) {
      state.owned[id] = 1;
    }
    state.owned.autoUpdates = 0;
    expect(research(state)).toBe(true);
    expect(autoUpdatesUnlocked(state)).toBe(true);
    expect(state.autoUpdate).toEqual({ on: true, share: AUTO_UPDATE_SHARE_START, pool: 0 });
    expect(autoUpdatesRunning(state)).toBe(true);

    expect(canApply(state, { type: "setAutoUpdates", on: true })).toBe(false);
    expect(applyCommand(state, { type: "setAutoUpdates", on: true, share: 40 })).toBe(true);
    expect(state.autoUpdate.share).toBe(40);
    for (const share of [AUTO_UPDATE_SHARE_MIN - 1, AUTO_UPDATE_SHARE_MAX + 1, NaN, Infinity]) {
      expect(canApply(state, { type: "setAutoUpdates", on: true, share })).toBe(false);
    }
    expect(applyCommand(state, { type: "setAutoUpdates", on: false })).toBe(true);
    expect(state.autoUpdate).toMatchObject({ on: false, share: 40 });
    expect(autoUpdatesRunning(state)).toBe(false);
  });

  it.each([STEP, MAX_STEP])("updates games with a share of the new code, step %f", (step) => {
    const state = garage();
    state.owned.autoUpdates = 1;
    state.autoUpdate.on = true;
    const derived = derive(state);
    const lines = codeRate(state, derived);
    expect(autoUpdateShare(state, derived)).toBe(AUTO_UPDATE_SHARE_START / 100);
    const { code } = state.resources;
    runFor(state, 10, step);
    // The pile only got the rest, and what was already on it was not touched.
    const share = AUTO_UPDATE_SHARE_START / 100;
    const spent = state.autoUpdate.pool + lines * 10 * share;
    expect(spent).toBeGreaterThan(0);
    expect(state.resources.code - code).toBeGreaterThan(lines * 10 * (1 - share) * 0.98);
    expect(state.resources.code - code).toBeLessThan(lines * 10 * (1 - share) * 1.02);

    runFor(state, 600, step);
    expect(state.stats.updatesShipped).toBeGreaterThanOrEqual(4);
    expect(state.games.every((game) => game.updates >= 1)).toBe(true);
    expect(state.stats.codeWritten).toBeGreaterThan(lines * 600);
  });

  it("takes nothing while no game needs an update", () => {
    const state = garage();
    state.owned.autoUpdates = 1;
    state.autoUpdate.on = true;
    for (const game of state.games) {
      game.freshness = 1;
    }
    expect(autoUpdateQueue(state, derive(state))).toEqual([]);
    expect(autoUpdateShare(state, derive(state))).toBe(0);
    runFor(state, 5);
    expect(state.autoUpdate.pool).toBe(0);
    expect(state.stats.updatesShipped).toBe(0);
  });

  it("waits until an update is not wasted, and leaves games that cost too much", () => {
    const state = garage();
    const [first, second] = liveGames(state);
    if (first === undefined || second === undefined) {
      throw new Error("There are no games.");
    }
    for (const game of state.games) {
      game.freshness = 1;
    }
    first.freshness = AUTO_UPDATE_BELOW_FRESHNESS + 0.05;
    expect(autoUpdateQueue(state, derive(state))).toEqual([]);
    first.freshness = AUTO_UPDATE_BELOW_FRESHNESS - 0.05;
    expect(autoUpdateQueue(state, derive(state))).toEqual([first]);
    // Each update of a game costs half again as much as the one before.
    first.updates = 12;
    second.freshness = 0.1;
    expect(autoUpdateQueue(state, derive(state))).toEqual([second]);
  });

  it("gives the code back when it is switched off", () => {
    const state = garage();
    state.owned.autoUpdates = 1;
    state.autoUpdate = { on: true, share: AUTO_UPDATE_SHARE_MAX, pool: 0 };
    runFor(state, 1);
    const { pool } = state.autoUpdate;
    expect(pool).toBeGreaterThan(0);
    const { code } = state.resources;
    applyCommand(state, { type: "setAutoUpdates", on: false });
    expect(state.resources.code).toBeCloseTo(code + pool);
    expect(state.autoUpdate.pool).toBe(0);
  });

  it("stops when the factory takes the code", () => {
    const state = garage();
    state.owned.autoUpdates = 1;
    state.autoUpdate.on = true;
    state.phase = 2;
    state.owned.buildServer = 1;
    expect(autoUpdatesRunning(state)).toBe(false);
    expect(autoUpdateShare(state, derive(state))).toBe(0);
  });

  it("is still there after a save, and off in a save from before it", () => {
    const state = garage();
    state.owned.autoUpdates = 1;
    state.autoUpdate = { on: true, share: 35, pool: 12 };
    expect(deserialize(serialize(state, 0)).state.autoUpdate).toEqual(state.autoUpdate);
    const raw = JSON.parse(serialize(state, 0));
    delete raw.state.autoUpdate;
    delete raw.state.hiringFocus;
    delete raw.state.portfolio.updates;
    delete raw.state.stats.automationSpent;
    const old = deserialize(JSON.stringify(raw)).state;
    expect(old.autoUpdate).toEqual({ on: false, share: AUTO_UPDATE_SHARE_START, pool: 0 });
    expect(old.hiringFocus).toBe("balanced");
    expect(old.portfolio.updates).toBe(0);
    expect(old.stats.automationSpent).toBe(0);
    runFor(old, 5);
  });
});

describe("buy x10", () => {
  it("comes late in phase 1, after most of the other research", () => {
    const index = RESEARCH.findIndex(({ id }) => id === "bulkBuy");
    const def = RESEARCH[index];
    expect(index).toBeGreaterThan(RESEARCH.length * 0.6);
    const costs = RESEARCH.map(({ cost }) => cost.ideas ?? 0).toSorted((a, b) => a - b);
    expect(def?.cost.ideas).toBeGreaterThan(costs[Math.floor(costs.length / 2)] ?? Infinity);
    expect(def?.flags).toEqual(["bulkBuy"]);
  });

  it("buys ten of the things of phase 2 in one go", () => {
    const state = revealedState();
    state.phase = 2;
    Object.assign(state.owned, { dataCenter: 1, generator: 1, trainingRun: 2 });
    state.milestones.coolingRevealed = 0;
    state.milestones.satelliteRevealed = 0;
    state.resources.cash = 1e15;
    for (const id of ["gpu", "cooling", "satellite", "autoCoder", "programmer"]) {
      const before = ownedCount(state, id);
      expect(applyCommand(state, { type: "buyRepeatable", id, count: BULK_BUY_COUNT })).toBe(true);
      expect(ownedCount(state, id)).toBe(before + BULK_BUY_COUNT);
    }
    state.resources.cash = 0;
    expect(canApply(state, { type: "buyRepeatable", id: "gpu", count: BULK_BUY_COUNT })).toBe(
      false,
    );
    expect(canBuyRepeatable(state, { ...gpu(), baseCost: { cash: 0 } }, BULK_BUY_COUNT)).toBe(true);
  });
});

function gpu() {
  return {
    id: "gpu",
    name: "",
    description: "",
    flavor: "",
    costGrowth: 1.1,
    visibleWhen: () => true,
  };
}
