import { describe, expect, it } from "vitest";
import { buildGates, phase2State, revealedState, runFor, shipOne } from "../../tests/helpers";
import { addBoost } from "./boosts";
import { applyCommand, canApply } from "./commands";
import { EVENT_ANSWER_SECONDS, EVENTS_BY_ID, EVENTS_END_ATTENTION } from "./content/events";
import { BATCH_MIN_LINES, HUMANS, WAKING_HOURS } from "./content/factory";
import { COOLING_AFTER_RUNS, LAYOFF_CASH_MULT, LAYOFF_DATA_MULT } from "./content/generator";
import { GREED_MAX, GREED_REFERENCE } from "./content/greed";
import { HEADLINES_KEPT } from "./content/headlines";
import { THEME_IDS, type ThemeId } from "./content/ids";
import { PLATFORM_RESEARCH } from "./content/platform";
import { ENERGY_CLICK_MULT, ENERGY_MAX, NOTIFICATIONS_MAX } from "./content/platformDarkPatterns";
import { BOUGHT_PLAYERS_KEPT, OUTGROWN_AT } from "./content/rivals";
import { FORECAST_SECONDS } from "./content/themes";
import { derive } from "./derived";
import { bestGreed } from "./greed";
import { applyOffline } from "./offline";
import {
  boughtPlayers,
  cloneCost,
  computeRate,
  dataRate,
  fadeRate,
  floodMult,
  gamesShippedTotal,
  gemPackPrice,
  platformIncome,
  pullPerLine,
  releaseRate,
  rivalBuy,
  rivalMult,
  rivalPrice,
  settledPlayers,
  targetedThemes,
  themeAppeal,
  themeDemand,
  themeForecast,
  trendMult,
} from "./platform";
import {
  attention,
  attentionProgress,
  bugsFixedRate,
  cashPerPlayer,
  codePerClick,
  crunchEffects,
  goodwillTarget,
  hoursPerPlayer,
  portfolioPlayers,
  studioHealth,
  studioRates,
  totalPlayers,
} from "./rates";
import { deserialize, serialize } from "./save";
import { type GameState, ownedCount, type Rival } from "./state";
import { attentionGroup } from "./systems/ticker";
import { tick } from "./tick";

const BALANCED = { newGames: 50, liveOps: 15, engine: 20, bugFixing: 15 };

// A studio in the middle of phase 2, with the factory running and players in every theme.
function platform(seed = 1): GameState {
  const state = phase2State(seed);
  for (const id of ["buildServer", "analytics", "productionBoard", "bugTracker", "liveOpsTeam"]) {
    state.owned[id] = 1;
  }
  Object.assign(state.owned, { autoCoder: 10, programmer: 10 });
  state.resources.cash = 1e9;
  for (const id of THEME_IDS) {
    Object.assign(state.portfolio.themes[id], { stock: 1000, players: 20_000, flood: 1 / 6 });
  }
  return state;
}

function withRivals(state = platform()): { state: GameState; rival: Rival } {
  state.milestones.rivalsRevealed = state.time;
  tick(state, 0.1);
  const [rival] = state.rivals;
  if (rival === undefined) {
    throw new Error("No rival came.");
  }
  return { state, rival };
}

function openEvent(state: GameState, event: string): void {
  state.event = { id: 999, event, openedAt: state.time, answerBy: state.time + 75 };
}

function fillTheWorld(state: GameState, share: number): void {
  for (const id of THEME_IDS) {
    state.portfolio.themes[id].players = (HUMANS * share) / THEME_IDS.length;
  }
}

describe("shipping", () => {
  it("ships a batch by hand until the build server does it", () => {
    const state = phase2State();
    state.resources.code = BATCH_MIN_LINES - 1;
    expect(canApply(state, { type: "shipBatch" })).toBe(false);
    state.resources.code = BATCH_MIN_LINES * 3;
    expect(canApply(state, { type: "shipGame" })).toBe(false);
    expect(applyCommand(state, { type: "shipBatch" })).toBe(true);
    expect(state.resources.code).toBe(0);
    expect(gamesShippedTotal(state)).toBe(3);
    expect(state.portfolio.themes.cats.stock).toBeGreaterThan(0);

    state.owned.buildServer = 1;
    state.resources.code = BATCH_MIN_LINES * 3;
    expect(canApply(state, { type: "shipBatch" })).toBe(false);
  });

  it("turns all code into games in the themes that are targeted", () => {
    const state = platform();
    for (const id of THEME_IDS.slice(1)) {
      expect(applyCommand(state, { type: "setThemeTarget", id, on: false })).toBe(true);
    }
    expect(targetedThemes(state)).toEqual(["cats"]);
    expect(canApply(state, { type: "setThemeTarget", id: "cats", on: false })).toBe(false);
    runFor(state, 60);
    const { cats, space } = state.portfolio.themes;
    expect(cats.stock).toBeGreaterThan(space.stock);
    expect(cats.shipped).toBeGreaterThan(0);
    expect(space.shipped).toBe(0);
    expect(cats.flood).toBeGreaterThan(space.flood);
    expect(floodMult(state, "cats")).toBeLessThan(floodMult(state, "space"));
    expect(state.portfolio.recent.every(({ theme }) => theme === "cats")).toBe(true);
    // Each tick's code is gone by the end of the tick.
    expect(state.resources.code).toBe(0);
  });
});

describe("sliders", () => {
  it("scales the shares to 100 and refuses bad ones", () => {
    const state = platform();
    const shares = { newGames: 2, liveOps: 1, engine: 1, bugFixing: 0 };
    expect(applyCommand(state, { type: "setAllocation", shares })).toBe(true);
    expect(state.allocation).toEqual({ newGames: 50, liveOps: 25, engine: 25, bugFixing: 0 });

    for (const newGames of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
      const bad = { ...shares, newGames };
      expect(canApply(state, { type: "setAllocation", shares: bad })).toBe(false);
    }
    const none = { newGames: 0, liveOps: 0, engine: 0, bugFixing: 0 };
    expect(canApply(state, { type: "setAllocation", shares: none })).toBe(false);
    state.owned.liveOpsTeam = 0;
    expect(canApply(state, { type: "setAllocation", shares })).toBe(false);
  });

  it("gives each job something that only it does", () => {
    const state = platform();
    const before = { fade: fadeRate(state), fixes: bugsFixedRate(state) };
    applyCommand(state, { type: "setAllocation", shares: BALANCED });
    expect(fadeRate(state)).toBeLessThan(before.fade);
    expect(bugsFixedRate(state)).toBeGreaterThan(before.fixes);
    const pull = pullPerLine(state);
    const releases = releaseRate(state);
    runFor(state, 60);
    expect(pullPerLine(state)).toBeGreaterThan(pull);
    applyCommand(state, { type: "setAllocation", shares: { ...BALANCED, newGames: 500 } });
    expect(releaseRate(state)).toBeGreaterThan(releases);
  });
});

describe("trends", () => {
  it("moves demand around 1, never to 0 or below", () => {
    const state = platform();
    for (const id of THEME_IDS) {
      const demand = Array.from({ length: 2000 }, (_, i) => themeDemand(state, id, i * 20));
      expect(Math.min(...demand)).toBeGreaterThan(0.1);
      expect(Math.max(...demand)).toBeLessThan(1.9);
      expect(demand.reduce((sum, one) => sum + one, 0) / demand.length).toBeCloseTo(1, 1);
    }
  });

  it("forecasts what then happens, once there is market research", () => {
    const state = platform();
    expect(themeForecast(state, "space")).toEqual([]);
    state.owned.marketResearch = 1;
    const last = themeForecast(state, "space").at(-1);
    expect(last?.in).toBe(FORECAST_SECONDS);
    runFor(state, FORECAST_SECONDS, 1);
    expect(themeDemand(state, "space")).toBeCloseTo(last?.demand ?? 0, 5);
  });

  it("pays more players and more data for games that people want now", () => {
    const ranked = (state: GameState): ThemeId[] =>
      THEME_IDS.toSorted((a, b) => themeDemand(state, b) - themeDemand(state, a));
    const [hot, cold] = [platform(), platform()];
    const best = ranked(hot)[0] ?? "cats";
    const worst = ranked(cold).at(-1) ?? "cats";
    hot.portfolio.themes[best].stock += 10_000;
    cold.portfolio.themes[worst].stock += 10_000;
    expect(trendMult(hot)).toBeGreaterThan(trendMult(cold));
    expect(dataRate(hot)).toBeGreaterThan(dataRate(cold));
    expect(settledPlayers(hot)[best]).toBeGreaterThan(settledPlayers(cold)[worst]);
  });
});

describe("portfolio", () => {
  it("starts at the change of phase with waves of its own for each seed", () => {
    expect(revealedState().portfolio.open).toBe(false);
    expect(phase2State(1).portfolio.open).toBe(true);
    expect(phase2State(1).waves).not.toEqual(phase2State(2).waves);
  });

  it("earns cash and data, and fades without new games", () => {
    const state = platform();
    Object.assign(state.owned, { autoCoder: 0, programmer: 0 });
    const { stock } = state.portfolio.themes.cats;
    const { cash } = state.resources;
    runFor(state, 30);
    expect(state.portfolio.themes.cats.stock).toBeLessThan(stock);
    expect(state.resources.cash).toBeGreaterThan(cash);
    expect(state.stats.dataGathered).toBeGreaterThan(0);
  });

  it("never has more players than there are people", () => {
    const state = platform();
    buildGates(state);
    for (const id of THEME_IDS) {
      state.portfolio.themes[id].stock = 1e15;
    }
    const wanted = Object.values(settledPlayers(state)).reduce((sum, each) => sum + each, 0);
    expect(wanted).toBeLessThanOrEqual(HUMANS * 1.0001);
    expect(wanted).toBeGreaterThan(HUMANS * 0.98);
  });

  it("earns from the store only when there is one, also from rivals", () => {
    const { state } = withRivals();
    const without = platformIncome(state);
    state.owned.ownStore = 1;
    expect(platformIncome(state)).toBeGreaterThan(without);
    expect(studioRates(state).income).toBeCloseTo(platformIncome(state));
    runFor(state, 5);
    expect(state.stats.storeEarned).toBeGreaterThan(0);
  });
});

describe("automation", () => {
  it("sets greed once A/B testing is owned, and stops when the player takes over", () => {
    const state = platform();
    state.greed = 100;
    expect(canApply(state, { type: "setAutomation", id: "greed", on: false })).toBe(false);
    runFor(state, 5);
    expect(state.greed).toBe(100);
    state.owned.abTesting = 1;
    runFor(state, 5);
    expect(state.greed).toBeCloseTo(bestGreed(state, derive(state)), -1);
    applyCommand(state, { type: "setGreed", value: 90 });
    expect(state.automation.greed).toBe(false);
    runFor(state, 5);
    expect(state.greed).toBe(90);
    expect(applyCommand(state, { type: "setAutomation", id: "greed", on: true })).toBe(true);
    runFor(state, 5);
    expect(state.greed).toBeLessThan(90);
  });

  it("hires staff, buys scripts, and trains, each with its own research", () => {
    const state = platform();
    fillTheWorld(state, 0.0005);
    Object.assign(state.owned, { dataCenter: 1, generator: 1 });
    const count = () => ["designer", "gpu", "trainingRun"].map((id) => ownedCount(state, id));
    Object.assign(state.resources, { data: 1e6, compute: 1e4 });
    runFor(state, 10);
    expect(count()).toEqual([0, 0, 0]);
    Object.assign(state.owned, { hrDepartment: 1, procurement: 1, autoTraining: 1 });
    runFor(state, 10);
    for (const owned of count()) {
      expect(owned).toBeGreaterThan(0);
    }
  });

  it("leaves greed alone when there is no slider for it", () => {
    const state = platform();
    delete state.milestones.greedRevealed;
    Object.assign(state.owned, { abTesting: 1, priceTags: 0 });
    state.greed = 15;
    runFor(state, 5);
    expect(state.greed).toBe(15);
  });

  it("buys cooling once there is something to cool", () => {
    const state = platform();
    Object.assign(state.owned, { dataCenter: 1, generator: 1, autoTraining: 1, gpu: 1 });
    Object.assign(state.owned, { trainingRun: COOLING_AFTER_RUNS - 1 });
    state.stats.trainingRuns = COOLING_AFTER_RUNS - 1;
    runFor(state, 10);
    expect(ownedCount(state, "cooling")).toBe(0);
    state.owned.trainingRun = COOLING_AFTER_RUNS;
    state.stats.trainingRuns = COOLING_AFTER_RUNS;
    runFor(state, 10);
    expect(ownedCount(state, "cooling")).toBeGreaterThan(0);
  });

  it("leaves most of the cash alone", () => {
    const state = platform();
    Object.assign(state.owned, { hrDepartment: 1, procurement: 1 });
    state.resources.cash = 1000;
    fillTheWorld(state, 0);
    for (const id of THEME_IDS) {
      state.portfolio.themes[id].stock = 0;
    }
    state.owned.programmer = 0;
    tick(state, 0.1);
    expect(state.resources.cash).toBeGreaterThan(550);
  });
});

describe("rivals", () => {
  it("sends three, in three themes, who take players", () => {
    const { state, rival } = withRivals();
    expect(state.rivals).toHaveLength(3);
    expect(new Set(state.rivals.map(({ theme }) => theme)).size).toBe(3);
    expect(rivalMult(state, rival.theme)).toBeLessThan(1);
    const before = rivalMult(state, rival.theme);
    rival.hit = { name: "A", until: 1e9 };
    expect(rivalMult(state, rival.theme)).toBeLessThan(before);
  });

  it("clones a hit for cash, players, and bad feelings", () => {
    const { state, rival } = withRivals();
    rival.hit = null;
    expect(canApply(state, { type: "cloneHit", id: rival.id })).toBe(false);
    rival.hit = { name: "A", until: 1e9 };
    const cost = cloneCost(state);
    const { cash } = state.resources;
    const { stock } = state.portfolio.themes[rival.theme];
    const target = goodwillTarget(state);
    expect(applyCommand(state, { type: "cloneHit", id: rival.id })).toBe(true);
    expect(state.resources.cash).toBeCloseTo(cash - cost);
    expect(state.portfolio.themes[rival.theme].stock).toBeGreaterThan(stock);
    expect(goodwillTarget(state)).toBeLessThan(target);
    expect(rival.hit).toBeNull();
  });

  it("buys one, for its people, its players, and the games that hold them", () => {
    const { state, rival } = withRivals();
    delete state.milestones.rivalSalesRevealed;
    state.resources.cash = rivalPrice(rival) + 1;
    expect(canApply(state, { type: "buyRival", id: rival.id })).toBe(false);
    state.milestones.rivalSalesRevealed = 0;
    const { code } = studioRates(state);
    const players = totalPlayers(state);
    const more = rivalBuy(state, rival);
    expect(more).toBeCloseTo(rival.players * BOUGHT_PLAYERS_KEPT);
    expect(applyCommand(state, { type: "buyRival", id: rival.id })).toBe(true);
    expect(rival).toMatchObject({ status: "bought", players: 0, hit: null, held: more });
    expect(totalPlayers(state)).toBeCloseTo(players + more);
    expect(studioRates(state).code).toBeGreaterThan(code);
    expect(canApply(state, { type: "buyRival", id: rival.id })).toBe(false);
  });

  const settledInAll = (state: GameState) =>
    Object.values(settledPlayers(state)).reduce((sum, here) => sum + here, 0);

  // Without the games, the players of a bought studio were gone within a minute or two: the
  // studio was heading for no more players than before.
  it("heads for as many more players as came over, and the games do not get old", () => {
    const { state, rival } = withRivals();
    // A rival that was left alone for an hour is far bigger than the studio.
    rival.players = totalPlayers(state) * 20;
    state.resources.cash = rivalPrice(rival);
    const before = settledInAll(state);
    const more = rivalBuy(state, rival);
    applyCommand(state, { type: "buyRival", id: rival.id });
    // In a plain studio and a plain market it is all of them. The fashion of the moment does to
    // these games what it does to the player's own, and so does how the studio is doing.
    const plain = more * themeAppeal(state, rival.theme) * studioHealth(state);
    expect(settledInAll(state) - before).toBeGreaterThan(plain * 0.99);
    expect(settledInAll(state) - before).toBeLessThan(plain * 1.5);
    expect(boughtPlayers(state, rival.theme)).toBe(more);
    runFor(state, 600, 1);
    expect(boughtPlayers(state, rival.theme)).toBe(more);
    expect(deserialize(serialize(state, 0)).state.rivals).toEqual(state.rivals);
  });

  it("does to the players of a bought studio what it does to its own", () => {
    const { state, rival } = withRivals();
    state.resources.cash = rivalPrice(rival);
    state.greed = GREED_REFERENCE;
    applyCommand(state, { type: "buyRival", id: rival.id });
    const bought = (changed: GameState) =>
      boughtPlayers(changed, rival.theme) * studioHealth(changed);
    const worse: readonly ((changed: GameState) => void)[] = [
      (changed) => {
        changed.greed = GREED_MAX;
      },
      (changed) => {
        changed.resources.bugs = (changed.resources.bugs + 1000) * 100;
      },
      (changed) => {
        changed.resources.goodwill = 0;
      },
      (changed) => {
        changed.portfolio.rating = 1;
      },
    ];
    for (const change of worse) {
      const changed = structuredClone(state);
      change(changed);
      expect(bought(changed)).toBeLessThan(bought(state));
      expect(settledInAll(changed)).toBeLessThan(settledInAll(state));
    }
    const boosted = structuredClone(state);
    addBoost(boosted, "A", "players", 1.7, 300);
    expect(bought(boosted)).toBeCloseTo(bought(state) * 1.7);
    // Hype and research brought the studio's own players, not these.
    const hyped = structuredClone(state);
    hyped.resources.hype += 10_000;
    expect(bought(hyped)).toBeCloseTo(bought(state));
  });

  // The studio once got games sized to how it was doing at the moment of the buy. Then a minute
  // of bugs, or of anything else that looks bad, was worth twice the games for good.
  it("brings the same players however the studio looks in the moment of the buy", () => {
    const { state, rival } = withRivals();
    const looks: readonly ((looked: GameState) => void)[] = [
      (looked) => {
        looked.greed = 0;
      },
      (looked) => {
        looked.greed = GREED_MAX;
      },
      (looked) => {
        looked.crunch = !looked.crunch;
      },
      (looked) => {
        addBoost(looked, "A", "players", 1.7, 300);
      },
      (looked) => {
        looked.allocation = { newGames: 0, liveOps: 100, engine: 0, bugFixing: 0 };
      },
      (looked) => {
        for (const id of THEME_IDS) {
          looked.portfolio.themes[id].target = id === rival.theme;
        }
      },
      (looked) => {
        looked.resources.bugs = (looked.resources.bugs + 1000) * 100;
      },
      (looked) => {
        Object.assign(looked.resources, { hype: 0, goodwill: 0 });
      },
      (looked) => {
        looked.portfolio.rating = 1;
      },
    ];
    for (const look of looks) {
      const looked = structuredClone(state);
      look(looked);
      const [same] = looked.rivals;
      expect(same && rivalBuy(looked, same)).toBe(rivalBuy(state, rival));
      // And once things are as they were again, the studio heads for what it would have.
      const [first, second] = [structuredClone(state), looked];
      for (const [bought, id] of [
        [first, rival.id],
        [second, rival.id],
      ] as const) {
        bought.resources.cash = 1e15;
        applyCommand(bought, { type: "buyRival", id });
      }
      expect(second.rivals[0]?.held).toBe(first.rivals[0]?.held);
    }
  });

  it("brings no more players than there are people left", () => {
    const { state, rival } = withRivals();
    fillTheWorld(state, 0.9);
    rival.players = HUMANS;
    expect(rival.players * BOUGHT_PLAYERS_KEPT).toBeGreaterThan(HUMANS - totalPlayers(state));
    expect(rivalBuy(state, rival)).toBeCloseTo(HUMANS - totalPlayers(state));
    state.resources.cash = rivalPrice(rival);
    applyCommand(state, { type: "buyRival", id: rival.id });
    expect(totalPlayers(state)).toBeLessThanOrEqual(HUMANS);
  });

  it("loads a studio that was bought before its games came along", () => {
    const { state, rival } = withRivals();
    state.resources.cash = rivalPrice(rival);
    applyCommand(state, { type: "buyRival", id: rival.id });
    const old = JSON.parse(serialize(state, 0));
    delete old.state.rivals[0].held;
    old.state.rivals[1].held = null;
    const loaded = deserialize(JSON.stringify(old)).state;
    expect(loaded.rivals.map(({ held }) => held)).toEqual([0, 0, 0]);
    expect(Number.isFinite(settledInAll(loaded))).toBe(true);
  });

  it("closes one that the studio has outgrown", () => {
    const { state, rival } = withRivals();
    rival.players = totalPlayers(state) / OUTGROWN_AT / 2;
    tick(state, 0.1);
    expect(rival).toMatchObject({ status: "folded", players: 0 });
    expect(state.stats.rivalsFolded).toBe(1);
  });
});

describe("events", () => {
  it("does what the choice says, and takes the cash for it", () => {
    const state = platform();
    openEvent(state, "streamer");
    expect(canApply(state, { type: "answerEvent", choice: "no such choice" })).toBe(false);
    const { cash } = state.resources;
    expect(applyCommand(state, { type: "answerEvent", choice: "pay" })).toBe(true);
    expect(state.resources.cash).toBeLessThan(cash);
    expect(state.event).toBeNull();
    expect(state.boosts).toMatchObject([{ stat: "players", mult: 1.7 }]);
    expect(state.stats.eventsAnswered).toBe(1);
    runFor(state, 300, 1);
    expect(state.boosts).toEqual([]);
  });

  it("refuses a choice that costs too much", () => {
    const state = platform();
    openEvent(state, "streamer");
    state.resources.cash = 0;
    expect(canApply(state, { type: "answerEvent", choice: "pay" })).toBe(false);
    expect(canApply(state, { type: "answerEvent", choice: "decline" })).toBe(true);
  });

  it("takes the first choice when nobody answers, but only with the player there", () => {
    const state = platform();
    state.milestones.eventsBegin = 0;
    state.nextEventAt = 1e9;
    openEvent(state, "dataLeak");
    runFor(state, EVENT_ANSWER_SECONDS + 1, 1, "staff");
    expect(state.event).not.toBeNull();
    // The clock stood still while they were gone, so they get to read it first.
    runFor(state, 10);
    expect(state.event).not.toBeNull();
    runFor(state, 75);
    expect(state.event).toBeNull();
    expect(state.stats.eventsIgnored).toBe(1);
    expect(state.grudge).toBeGreaterThan(5);
  });

  it("brings nothing new in the last stretch, so that the phase ends as a hit", () => {
    const opened = (share: number) => {
      const state = platform();
      state.milestones.eventsBegin = 0;
      buildGates(state);
      fillTheWorld(state, share);
      state.nextEventAt = state.time + 1;
      runFor(state, 5, 1);
      return { state, progress: attentionProgress(state) };
    };
    const before = opened(0.05);
    expect(before.progress).toBeLessThan(EVENTS_END_ATTENTION);
    expect(before.state.event).not.toBeNull();
    const late = opened(0.6);
    expect(late.progress).toBeGreaterThan(EVENTS_END_ATTENTION);
    expect(late.state.event).toBeNull();
    // One that is already open still gets its answer.
    openEvent(late.state, "dataLeak");
    runFor(late.state, 80, 1);
    expect(late.state.event).toBeNull();
    expect(late.state.stats.eventsIgnored).toBe(1);
  });

  it.each([
    [10, "bad"],
    [90, "good"],
  ] as const)("brings what fits a goodwill of %i", (goodwill, mood) => {
    const moods = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) {
      const state = platform(seed);
      state.owned.analytics = 0;
      state.milestones.eventsBegin = 0;
      state.resources.goodwill = goodwill;
      state.nextEventAt = 0.1;
      tick(state, 0.1);
      const def = EVENTS_BY_ID.get(state.event?.event ?? "");
      if (def !== undefined) {
        moods.add(def.mood);
      }
    }
    expect(moods).toContain(mood);
    expect(moods).not.toContain(mood === "bad" ? "good" : "bad");
  });

  it("lets a grudge fade", () => {
    const state = platform();
    state.grudge = 20;
    runFor(state, 600, 1);
    expect(state.grudge).toBeGreaterThan(3);
    expect(state.grudge).toBeLessThan(12);
  });
});

describe("crunch in phase 2", () => {
  it("is milder, since most of the work is done by machines", () => {
    const state = platform();
    const { code } = studioRates(state);
    state.crunch = true;
    expect(studioRates(state).code).toBeCloseTo(code * crunchEffects(state).code);
    expect(crunchEffects(state).code).toBeLessThan(crunchEffects(revealedState()).code);
  });
});

describe("the clean road", () => {
  it.each(["communityGarden", "playerCouncil", "openLetter"])("%s needs the pledge", (id) => {
    const state = platform();
    for (const def of PLATFORM_RESEARCH) {
      state.owned[def.id] = def.id === id ? 0 : 1;
    }
    Object.assign(state.resources, { data: 1e9, cash: 1e12 });
    expect(canApply(state, { type: "buyOneOff", id })).toBe(false);
    state.flags.fairPlay = true;
    expect(canApply(state, { type: "buyOneOff", id })).toBe(true);
  });
});

describe("the news", () => {
  it("starts with the flag, keeps a few headlines, and gets darker", () => {
    const state = platform();
    runFor(state, 60, 1);
    expect(state.headlines).toEqual([]);
    state.flags.newsTicker = true;
    runFor(state, 600, 1);
    expect(state.headlines).toHaveLength(HEADLINES_KEPT);
    expect(state.headlines.some(({ text }) => text.includes("{"))).toBe(false);
    const early = attentionGroup(state);
    fillTheWorld(state, 0.9);
    expect(attentionGroup(state)).not.toEqual(early);
  });
});

describe("the Generator", () => {
  function withGenerator(): GameState {
    const state = platform();
    Object.assign(state.owned, { dataCenter: 1, generator: 1, gpu: 10 });
    Object.assign(state.resources, { data: 1e6, compute: 1e4 });
    return state;
  }

  it("gets better at everything with each training run, itself included", () => {
    const state = withGenerator();
    const before = { compute: computeRate(state), data: dataRate(state), pull: pullPerLine(state) };
    const { code } = studioRates(state);
    const buy = { type: "buyRepeatable", id: "trainingRun", count: 1 } as const;
    expect(applyCommand(state, buy)).toBe(true);
    expect(state.stats.trainingRuns).toBe(1);
    expect(computeRate(state)).toBeGreaterThan(before.compute);
    expect(dataRate(state)).toBeGreaterThan(before.data);
    expect(pullPerLine(state)).toBeGreaterThan(before.pull);
    expect(studioRates(state).code).toBeGreaterThan(code);
    state.resources.compute = 0;
    expect(canApply(state, buy)).toBe(false);
  });

  it("takes over jobs for good", () => {
    const state = withGenerator();
    state.owned.designer = 4;
    expect(canApply(state, { type: "layOff", id: "designer" })).toBe(false);
    state.owned.generatorDesign = 1;
    const [data, cash] = [dataRate(state), cashPerPlayer(state)];
    expect(canApply(state, { type: "layOff", id: "programmer" })).toBe(false);
    expect(canApply(state, { type: "layOff", id: "qa" })).toBe(false);
    const compute = computeRate(state);
    expect(applyCommand(state, { type: "layOff", id: "designer" })).toBe(true);
    expect(state.laidOff).toEqual({ designer: 4 });
    expect(state.stats.staffLaidOff).toBe(4);
    expect(ownedCount(state, "designer")).toBe(0);
    expect(computeRate(state)).toBeGreaterThan(compute);
    expect(dataRate(state)).toBeCloseTo(data * LAYOFF_DATA_MULT);
    expect(cashPerPlayer(state)).toBeCloseTo(cash * LAYOFF_CASH_MULT);
    expect(state.grudge).toBeGreaterThan(0);
    const hire = { type: "buyRepeatable", id: "designer", count: 1 } as const;
    expect(canApply(state, hire)).toBe(false);
  });
});

describe("the dark patterns of the platform", () => {
  it("sends notifications, which pay a little data", () => {
    const state = platform();
    state.flags.pushNotifications = true;
    runFor(state, 1200, 1);
    expect(state.notifications).toHaveLength(NOTIFICATIONS_MAX);
    const [first, second] = state.notifications;
    const { data } = state.resources;
    expect(applyCommand(state, { type: "openNotification", id: first?.id ?? 0 })).toBe(true);
    expect(state.resources.data).toBeGreaterThan(data);
    expect(canApply(state, { type: "openNotification", id: first?.id ?? 0 })).toBe(false);
    expect(applyCommand(state, { type: "dismissNotification", id: second?.id ?? 0 })).toBe(true);
    expect(state.notifications).toHaveLength(NOTIFICATIONS_MAX - 2);
  });

  it("makes clicks stronger with energy, and never weaker than before", () => {
    const state = phase2State();
    const plain = codePerClick(state);
    state.flags.energy = true;
    applyCommand(state, { type: "writeCode" });
    expect(state.resources.code).toBeCloseTo(plain);
    state.energy = 1;
    applyCommand(state, { type: "writeCode" });
    expect(state.resources.code).toBeCloseTo(plain * (1 + ENERGY_CLICK_MULT));
    expect(state.energy).toBe(0);
    runFor(state, 600, 1);
    expect(state.energy).toBe(ENERGY_MAX);
  });

  it("sells gems for cash, and things for gems", () => {
    const state = platform();
    expect(canApply(state, { type: "buyGems" })).toBe(false);
    state.flags.gemShop = true;
    const price = gemPackPrice(state);
    const { cash } = state.resources;
    expect(applyCommand(state, { type: "buyGems" })).toBe(true);
    expect(state.resources.cash).toBeCloseTo(cash - price);
    expect(state.loot.gems).toBe(10);
    // Everything costs 9 or 11, so one pack leaves something over or falls short.
    expect(canApply(state, { type: "buyGemItem", id: "skipTheWait" })).toBe(false);
    // No energy bar, so nothing to fill.
    expect(canApply(state, { type: "buyGemItem", id: "energyDrink" })).toBe(false);
    applyCommand(state, { type: "buyGems" });
    const { data } = state.resources;
    expect(applyCommand(state, { type: "buyGemItem", id: "skipTheWait" })).toBe(true);
    expect(state.loot.gems).toBe(9);
    expect(state.resources.data).toBeGreaterThan(data);
    expect(canApply(state, { type: "buyGemItem", id: "no such thing" })).toBe(false);
  });
});

describe("attention", () => {
  it("counts the hours of everyone, and ends the economy as it fills up", () => {
    const state = platform();
    expect(attention(state)).toBeLessThan(0.001);
    fillTheWorld(state, 0.5);
    expect(hoursPerPlayer(state)).toBeLessThan(WAKING_HOURS);
    const half = platformIncome(state);
    fillTheWorld(state, 0.99);
    expect(attention(state)).toBeGreaterThan(0.95);
    expect(platformIncome(state)).toBeLessThan(half);
  });

  function atTheEnd(): GameState {
    const { state } = withRivals(shipOne(platform()));
    state.owned.gpu = 5;
    Object.assign(state.resources, { data: 500, compute: 50 });
    openEvent(state, "streamer");
    buildGates(state);
    fillTheWorld(state, 1);
    return state;
  }

  it("ends phase 2, and cash, when it is full", () => {
    const state = atTheEnd();
    const { cash } = state.resources;
    tick(state, 0.1);
    expect(state).toMatchObject({
      phase: 3,
      flags: { cashDead: true },
      event: null,
      boosts: [],
      notifications: [],
      crunch: false,
    });
    expect(state.milestones.phase3).toBe(state.time);
    expect(state.resources.cash).toBe(0);
    expect(state.stats.cashAtEnd).toBeGreaterThan(cash * 0.9);
    expect(state.stats.staffAtEnd).toBe(10);
    expect(ownedCount(state, "programmer")).toBe(0);
    expect(state.rivals.every(({ status }) => status === "folded")).toBe(true);
    expect(portfolioPlayers(state)).toBeCloseTo(HUMANS, -1);
    expect(attentionProgress(state)).toBe(1);

    runFor(state, 600, 1);
    expect(state.resources.cash).toBe(0);
    expect(state.stats.cashEarned).toBeGreaterThan(0);
    expect(state.resources.compute).toBeGreaterThan(50);
    expect(portfolioPlayers(state)).toBeCloseTo(HUMANS, -1);
    for (const value of Object.values(state.resources)) {
      expect(Number.isFinite(value)).toBe(true);
    }
  });

  it("does not end while the player is away", () => {
    const state = atTheEnd();
    state.flags.offlineProgress = true;
    applyOffline(state, 30);
    expect(state.phase).toBe(2);
    fillTheWorld(state, 1);
    tick(state, 0.1);
    expect(state.phase).toBe(3);
  });
});

describe("saves and time away", () => {
  it("comes back the same in phase 2, and plays on the same", () => {
    const { state } = withRivals();
    state.flags.newsTicker = true;
    runFor(state, 120);
    const loaded = deserialize(serialize(state, 0)).state;
    expect(loaded).toEqual(state);
    runFor(state, 30);
    runFor(loaded, 30);
    expect(loaded).toEqual(state);
  });

  it("opens a portfolio for a save from before there was one", () => {
    const raw = JSON.parse(serialize(platform(), 0));
    for (const field of ["portfolio", "waves", "allocation", "automation", "rivals", "energy"]) {
      delete raw.state[field];
    }
    const { state } = deserialize(JSON.stringify(raw));
    tick(state, 0.1);
    expect(state.portfolio.open).toBe(true);
    expect(state.allocation.newGames).toBe(100);
  });

  it("makes ten minutes away worth it", () => {
    const state = platform();
    state.flags.offlineProgress = true;
    const { data, cash } = state.resources;
    const perSecond = dataRate(state);
    applyOffline(state, 600);
    expect(state.resources.data - data).toBeGreaterThan(perSecond * 150);
    expect(state.resources.cash).toBeGreaterThan(cash);
    expect(state.portfolio.themes.cats.shipped).toBeGreaterThan(0);
  });
});
