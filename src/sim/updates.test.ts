import { describe, expect, it } from "vitest";
import { phase2State, revealedState, runFor, shipOne } from "../../tests/helpers";
import { applyCommand, canApply } from "./commands";
import { REPEATABLES_BY_ID } from "./content";
import {
  AUTO_UPDATE_ADVICE,
  AUTO_UPDATE_AFTER_GAMES,
  AUTO_UPDATE_BELOW_FRESHNESS,
  AUTO_UPDATE_CLOSE_DEAL,
  AUTO_UPDATE_GOOD_WORTH,
  AUTO_UPDATE_SHARE_MAX,
  AUTO_UPDATE_SHARE_MIN,
  AUTO_UPDATE_SHARE_START,
  KEPT_CHURN_CUT,
  KEPT_FALL_PER_SECOND,
  KEPT_FRESH_ABOVE,
  KEPT_IDEAS,
  KEPT_PER_UPDATE,
} from "./content/games";
import { MILESTONES } from "./content/milestones";
import { RESEARCH } from "./content/research";
import { derive } from "./derived";
import { BUY_MAX_MOST, canBuyRepeatable, maxAffordable, repeatableCost } from "./purchases";
import {
  churnRate,
  codeRate,
  fadeRate,
  ideaParts,
  ideaRate,
  jobShare,
  liveGames,
  regularsShare,
} from "./rates";
import { deserialize, serialize } from "./save";
import { type Game, type GameState, ownedCount } from "./state";
import { MAX_STEP, STEP, tick } from "./tick";
import {
  autoUpdateInfo,
  autoUpdateQueue,
  autoUpdateShare,
  autoUpdatesRunning,
  autoUpdatesUnlocked,
  runAutoUpdates,
  updateWorth,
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
    // Each update of a game costs twice as much as the one before.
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

  it("gives the code back when the factory starts", () => {
    const state = garage();
    state.owned.autoUpdates = 1;
    state.autoUpdate = { on: true, share: 40, pool: 345 };
    state.phase = 2;
    const { code } = state.resources;
    state.owned.buildServer = 1;
    // The factory takes the pile on the same tick, so look at what the function does.
    runAutoUpdates(state, derive(state));
    expect(state.autoUpdate.pool).toBe(0);
    expect(state.resources.code).toBeCloseTo(code + 345);
    // And a player who had switched it off loses nothing either.
    state.autoUpdate = { on: false, share: 40, pool: 20 };
    runAutoUpdates(state, derive(state));
    expect(state.autoUpdate.pool).toBe(0);
    expect(state.resources.code).toBeCloseTo(code + 365);
  });

  it.each([STEP, MAX_STEP])(
    "the code that was set aside is made into games when the factory starts, with a step of %f",
    (step) => {
      const empty = phase2State();
      empty.owned.autoUpdates = 1;
      empty.owned.programmer = 5;
      empty.resources.cash = 1e9;
      empty.autoUpdate = { on: true, share: 40, pool: 0 };
      const full = structuredClone(empty);
      full.autoUpdate.pool = 5000;
      // Before the factory, the code waits for an update to spend it on.
      tick(full, step);
      expect(full.autoUpdate.pool).toBeGreaterThanOrEqual(5000);
      tick(empty, step);
      empty.autoUpdate.pool = 0;
      full.autoUpdate.pool = 5000;

      empty.owned.buildServer = 1;
      full.owned.buildServer = 1;
      tick(empty, step);
      tick(full, step);
      expect(full.autoUpdate.pool).toBe(0);
      expect(jobShare(full, "newGames")).toBe(1);
      // All of it went into the factory on the same tick, on top of what was written. The
      // portfolio has aged by that one tick since.
      expect(empty.portfolio.lines).toBeGreaterThan(0);
      const aged = Math.exp(-fadeRate(full) * step);
      expect(full.portfolio.lines - empty.portfolio.lines).toBeCloseTo(5000 * aged, 4);
      // And it stays at nothing from then on.
      runFor(full, 5, step);
      expect(full.autoUpdate.pool).toBe(0);
    },
  );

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

// Two games that are the same in all that an update asks about, apart from what the test sets.
function twins(state: GameState): [Game, Game] {
  const [first, second] = liveGames(state);
  if (first === undefined || second === undefined) {
    throw new Error("There are no games.");
  }
  const { size } = first;
  for (const game of [first, second]) {
    Object.assign(game, { size, quality: 1, appeal: 1, updates: 0, kept: 0, freshness: 0.2 });
  }
  return [first, second];
}

describe("the order of automatic updates", () => {
  it("takes the staler game first when the deals are close", () => {
    const state = garage(2);
    const [first, second] = twins(state);
    const derived = derive(state);
    // The second one is a slightly better deal, and much fresher.
    second.appeal = 1 + AUTO_UPDATE_CLOSE_DEAL / 2;
    first.freshness = 0.05;
    second.freshness = 0.45;
    expect(updateWorth(state, second, derived)).toBeGreaterThan(updateWorth(state, first, derived));
    expect(autoUpdateQueue(state, derived)).toEqual([first, second]);
    // The same deal, to the last digit: still the staler one, whichever was shipped first.
    second.appeal = 1;
    expect(autoUpdateQueue(state, derived)).toEqual([first, second]);
    first.freshness = 0.45;
    second.freshness = 0.05;
    expect(autoUpdateQueue(state, derived)).toEqual([second, first]);
    // And with nothing to tell them apart, the older game, every time.
    first.freshness = 0.05;
    expect(autoUpdateQueue(state, derived)).toEqual([first, second]);
    expect(autoUpdateInfo(state, derived).next?.game).toBe(first);
  });

  it("takes a clearly better deal first, also when the other game is staler", () => {
    const state = garage(2);
    const [first, second] = twins(state);
    const derived = derive(state);
    second.appeal = 1 + AUTO_UPDATE_CLOSE_DEAL * 2;
    first.freshness = 0.05;
    second.freshness = 0.45;
    expect(autoUpdateQueue(state, derived)).toEqual([second, first]);
  });

  it("goes down the list the same way: the stalest of those close to the best one left", () => {
    const state = garage(4);
    const [a, b] = twins(state);
    const [, , c, d] = liveGames(state);
    if (c === undefined || d === undefined) {
      throw new Error("There are no games.");
    }
    for (const game of [c, d]) {
      Object.assign(game, { size: a.size, quality: 1, appeal: 0.5, updates: 0, kept: 0 });
    }
    Object.assign(a, { freshness: 0.4 });
    Object.assign(b, { freshness: 0.3 });
    Object.assign(c, { freshness: 0.1 });
    Object.assign(d, { freshness: 0.02 });
    // The two good deals first, staler one in front, and then the two poor ones the same way.
    expect(autoUpdateQueue(state, derive(state))).toEqual([b, a, d, c]);
  });
});

describe("regulars", () => {
  it("come with an update, by hand or by the studio", () => {
    const state = garage(2);
    const [first, second] = liveGames(state);
    if (first === undefined || second === undefined) {
      throw new Error("There are no games.");
    }
    expect(first.kept).toBe(0);
    expect(regularsShare(state)).toBe(0);
    state.resources.code = 1e9;
    expect(applyCommand(state, { type: "updateGame", id: first.id })).toBe(true);
    expect(first.kept).toBe(KEPT_PER_UPDATE);
    expect(regularsShare(state)).toBeCloseTo(0.5 * KEPT_PER_UPDATE);

    state.owned.autoUpdates = 1;
    state.autoUpdate = { on: true, share: 50, pool: 1e9 };
    runAutoUpdates(state, derive(state));
    expect(second.kept).toBe(KEPT_PER_UPDATE);
  });

  it.each([STEP, MAX_STEP])(
    "stay while the game is fresh, and drift off when it is not, step %f",
    (step) => {
      const state = garage(2);
      const [fresh, stale] = liveGames(state);
      if (fresh === undefined || stale === undefined) {
        throw new Error("There are no games.");
      }
      fresh.kept = 1;
      stale.kept = 1;
      fresh.freshness = 1;
      stale.freshness = KEPT_FRESH_ABOVE - 0.05;
      runFor(state, 30, step);
      expect(fresh.freshness).toBeGreaterThan(KEPT_FRESH_ABOVE);
      expect(fresh.kept).toBe(1);
      expect(stale.kept).toBeCloseTo(Math.exp(-30 * KEPT_FALL_PER_SECOND), 2);
      // The fresh one goes stale in time, and then its regulars go as well.
      runFor(state, 200, step);
      expect(fresh.freshness).toBeLessThan(KEPT_FRESH_ABOVE);
      expect(fresh.kept).toBeLessThan(1);
      expect(fresh.kept).toBeGreaterThan(stale.kept);
    },
  );

  it("leave less often, and send ideas", () => {
    const state = garage(3);
    const derived = derive(state);
    const [game] = liveGames(state);
    if (game === undefined) {
      throw new Error("There are no games.");
    }
    const before = ideaParts(state, derived);
    const churn = churnRate(game, 0.01);
    expect(before.regulars).toBe(0);
    for (const each of state.games) {
      each.kept = 1;
    }
    const after = ideaParts(state, derived);
    expect(churnRate(game, 0.01)).toBeCloseTo(churn * (1 - KEPT_CHURN_CUT));
    expect(after.crowd).toBeGreaterThan(0);
    expect(after.crowd).toBeCloseTo(before.crowd);
    expect(after.regulars).toBeCloseTo(after.crowd * KEPT_IDEAS);
    expect(ideaRate(state, derived)).toBeGreaterThan(
      ideaRate({ ...state, games: state.games.map((each) => ({ ...each, kept: 0 })) }, derived),
    );
  });

  it("the line under the slider says where the share should go", () => {
    const state = garage(4);
    state.owned.autoUpdates = 1;
    state.autoUpdate.on = true;
    const derived = derive(state);
    // Four stale games with no update yet: each update is a better deal than a new game.
    const many = autoUpdateInfo(state, derived);
    expect(many.waiting).toBe(4);
    expect(many.goodWaiting).toBe(4);
    expect(many.next?.worth).toBeGreaterThan(AUTO_UPDATE_GOOD_WORTH);
    expect(many.advice).toBe("raise");
    // The same games when nobody wants them: an update costs more than it is worth.
    for (const game of state.games) {
      game.appeal = 0.05;
    }
    const poor = autoUpdateInfo(state, derived);
    expect(poor.next?.worth).toBeLessThan(AUTO_UPDATE_GOOD_WORTH);
    expect(poor.advice).toBe("lower");
    for (const game of state.games) {
      game.freshness = 1;
    }
    const none = autoUpdateInfo(state, derived);
    expect(none.next).toBeNull();
    expect(none.advice).toBe("steady");
    expect(Object.keys(AUTO_UPDATE_ADVICE).toSorted()).toEqual(["lower", "raise", "steady"]);
  });

  it("an old save has games with no regulars, and a bad number is mended", () => {
    const state = garage(2);
    const raw = JSON.parse(serialize(state, 0));
    delete raw.state.games[0].kept;
    raw.state.games[1].kept = 9;
    const loaded = deserialize(JSON.stringify(raw)).state;
    expect(loaded.games.map(({ kept }) => kept)).toEqual([0, 1]);
  });
});

describe("buy max", () => {
  it("comes late in phase 1, after most of the other research", () => {
    const index = RESEARCH.findIndex(({ id }) => id === "bulkBuy");
    const def = RESEARCH[index];
    expect(index).toBeGreaterThan(RESEARCH.length * 0.6);
    const costs = RESEARCH.map(({ cost }) => cost.ideas ?? 0).toSorted((a, b) => a - b);
    expect(def?.cost.ideas).toBeGreaterThan(costs[Math.floor(costs.length / 2)] ?? Infinity);
    expect(def?.flags).toEqual(["bulkBuy"]);
    expect(def?.name).toBe("Buy max");
    expect(MILESTONES.find(({ id }) => id === "bulkBuyOn")?.name).toBe("Buy max");
  });

  // A studio in phase 2 where everything that can be bought many of is on the screen.
  const shop = () => {
    const state = revealedState();
    state.phase = 2;
    Object.assign(state.owned, { dataCenter: 1, generator: 1, trainingRun: 2 });
    state.milestones.coolingRevealed = 0;
    state.milestones.satelliteRevealed = 0;
    return state;
  };
  const IDS = ["gpu", "cooling", "satellite", "autoCoder", "programmer", "designer", "qa"];

  it.each(IDS)("buys as many of %s as the cash pays for, and not one more", (id) => {
    const def = REPEATABLES_BY_ID.get(id);
    if (def === undefined) {
      throw new Error("There is no such thing to buy.");
    }
    for (const cash of [0, 1, 500, 12_345, 1e6, 3.3e8, 1e12]) {
      const state = shop();
      state.resources.cash = cash;
      const { count, cost } = maxAffordable(state, id);
      // The same answer as pressing the button for one until it says no.
      const single = structuredClone(state);
      let presses = 0;
      while (presses < 2000 && applyCommand(single, { type: "buyRepeatable", id, count: 1 })) {
        presses++;
      }
      expect(count).toBe(presses);
      if (count === 0) {
        expect(cost).toEqual({});
        expect(canApply(state, { type: "buyRepeatable", id, count: 1 })).toBe(false);
        continue;
      }
      expect(cost).toEqual(repeatableCost(state, def, count));
      expect(canApply(state, { type: "buyRepeatable", id, count })).toBe(true);
      expect(canApply(state, { type: "buyRepeatable", id, count: count + 1 })).toBe(false);
      const before = ownedCount(state, id);
      expect(applyCommand(state, { type: "buyRepeatable", id, count })).toBe(true);
      expect(ownedCount(state, id)).toBe(before + count);
      expect(state.resources.cash).toBeCloseTo(cash - (cost.cash ?? 0), 0);
      expect(state.resources.cash).toBeGreaterThanOrEqual(0);
    }
  });

  it("buys nothing that the player may not buy, and stops at a thousand", () => {
    const state = shop();
    state.resources.cash = 1e300;
    expect(maxAffordable(state, "no such thing")).toEqual({ count: 0, cost: {} });
    expect(maxAffordable(state, "numberFormatting").count).toBe(0);
    // Not on the screen yet.
    delete state.milestones.satelliteRevealed;
    expect(canApply(state, { type: "buyRepeatable", id: "satellite", count: 1 })).toBe(false);
    expect(maxAffordable(state, "satellite").count).toBe(0);
    // Laid off, so nobody is hired.
    expect(maxAffordable(state, "designer").count).toBeGreaterThan(0);
    state.laidOff.designer = 3;
    expect(canApply(state, { type: "buyRepeatable", id: "designer", count: 1 })).toBe(false);
    expect(maxAffordable(state, "designer")).toEqual({ count: 0, cost: {} });
    const free = { ...gpu(), baseCost: { cash: 0 } };
    expect(canBuyRepeatable(state, free, BUY_MAX_MOST)).toBe(true);
    expect(maxAffordable(state, "gpu").count).toBeLessThanOrEqual(BUY_MAX_MOST);
    expect(maxAffordable(state, "gpu").count).toBeGreaterThan(10);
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
