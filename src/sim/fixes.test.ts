import { describe, expect, it } from "vitest";
import { phase2State, phase3State, revealedState, runFor, shipOne } from "../../tests/helpers";
import { applyCommand, canApply } from "./commands";
import { ACHIEVEMENTS } from "./content/achievements";
import { ATTENTION_FULL } from "./content/factory";
import { DARK_PATTERN_IDS, PLATFORM_DARK_PATTERN_IDS, STAFF_IDS, THEME_IDS } from "./content/ids";
import {
  CRUNCH_MACHINES_OFF_LINES,
  CRUNCH_MACHINES_ON_LINES,
  CRUNCH_OFF_LINES,
  CRUNCH_ON_LINES,
} from "./content/lines";
import { EVENT_RETURN_SECONDS, OFFLINE_SHORT_SECONDS } from "./content/offline";
import { CRUNCH_SOLO_START_BELOW, CRUNCH_TIRE_SECONDS } from "./content/work";
import { dailyBonusInfo } from "./darkPatterns";
import { advance, applyOffline, presenceWhen } from "./offline";
import {
  cloneCost,
  gemPackPrice,
  secondsOfIncome,
  targetedThemes,
  updatesShippedTotal,
} from "./platform";
import { crunchCrew, incomeRate, referenceIncome } from "./rates";
import { deserialize, serialize } from "./save";
import { type GameState, JOB_IDS, ownedCount } from "./state";
import { MAX_STEP, STEP } from "./tick";

// One test, at least, for each thing that the review of phases 1 and 2 found.

const achievement = (id: string) => {
  const def = ACHIEVEMENTS.find((each) => each.id === id);
  if (def === undefined) {
    throw new Error(`There is no achievement called ${id}.`);
  }
  return def;
};

// A studio in the middle of phase 2 with the factory running, staff, cash, and players.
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

describe("prices in seconds of income", () => {
  // Everything that is priced or paid in seconds of income, as one list of numbers.
  function prices(state: GameState): number[] {
    return [
      referenceIncome(state),
      dailyBonusInfo(state).cash,
      cloneCost(state),
      secondsOfIncome(state, 60),
      gemPackPrice(state),
    ];
  }

  it("do not move with the greed slider", () => {
    const state = platform();
    Object.assign(state.flags, { dailyBonus: true, gemShop: true });
    state.greed = 50;
    const before = prices(state);
    const income = incomeRate(state);
    for (const greed of [0, 15, 100]) {
      state.greed = greed;
      expect(prices(state)).toEqual(before);
    }
    // The income itself does move, or the slider would be for nothing.
    state.greed = 0;
    expect(incomeRate(state)).toBeLessThan(income * 0.5);
  });

  it("pay the same for a crate and an ad whatever the slider says", () => {
    const paid = (greed: number, command: "openCrate" | "clickAd") => {
      const state = shipOne(shipOne(revealedState(3)));
      state.flags.lootBoxes = true;
      state.flags.interstitialAds = true;
      for (const game of state.games) {
        game.players = 5000;
      }
      state.loot.crates = 1;
      state.ad = { id: 1, gameId: 1, gameName: "A", text: "B", shownAt: 0, closableAt: 0 };
      state.greed = greed;
      const { cash } = state.resources;
      expect(applyCommand(state, { type: command })).toBe(true);
      return state.resources.cash - cash;
    };
    expect(paid(100, "clickAd")).toBeGreaterThan(0);
    expect(paid(100, "clickAd")).toBe(paid(0, "clickAd"));
    expect(paid(100, "openCrate")).toBe(paid(0, "openCrate"));
  });
});

describe("time away", () => {
  function away(state: GameState, seconds: number): GameState {
    state.flags.offlineProgress = true;
    applyOffline(state, seconds);
    return state;
  }

  it("does not give back what HR and procurement spent", () => {
    const state = platform();
    Object.assign(state.owned, { hrDepartment: 1, procurement: 1, dataCenter: 1 });
    const staff = STAFF_IDS.reduce((sum, id) => sum + ownedCount(state, id), 0);
    const cash = state.resources.cash;
    away(state, 600);
    const spent = state.stats.automationSpent;
    expect(spent).toBeGreaterThan(0);
    expect(STAFF_IDS.reduce((sum, id) => sum + ownedCount(state, id), 0)).toBeGreaterThan(staff);
    // They have the hires and the hardware, so they do not have the money too.
    expect(state.resources.cash).toBeLessThan(cash + 600 * incomeRate(state) * 2);
    expect(state.log.at(-1)?.text).toContain("spent");
  });

  it("still never costs anything by itself", () => {
    const state = platform();
    state.automation = { hiring: false, greed: false, purchasing: false, training: false };
    // Far more salaries than the games can pay.
    state.owned.programmer = 400;
    state.resources.cash = 5000;
    away(state, 3600);
    expect(state.stats.automationSpent).toBe(0);
    expect(state.resources.cash).toBeGreaterThanOrEqual(5000);
  });

  it("gives the player time to read an event that was open", () => {
    const state = platform();
    state.milestones.eventsBegin = 0;
    state.nextEventAt = 1e12;
    state.event = { id: 999, event: "dataLeak", openedAt: state.time, answerBy: state.time + 5 };
    away(state, 3600);
    expect(state.event).not.toBeNull();
    expect(state.event?.answerBy).toBeGreaterThanOrEqual(state.time + EVENT_RETURN_SECONDS);
    runFor(state, EVENT_RETURN_SECONDS - 1);
    expect(state.event).not.toBeNull();
    expect(state.stats.eventsIgnored).toBe(0);
  });

  it("treats a short gap as catch-up, and leaves crunch on", () => {
    for (const research of [true, false]) {
      const state = shipOne(shipOne(revealedState()));
      state.flags.offlineProgress = research;
      Object.assign(state.owned, { autoCoder: 10 });
      state.crunch = true;
      const { code } = state.resources;
      applyOffline(state, OFFLINE_SHORT_SECONDS - 1);
      expect(state.crunch).toBe(true);
      expect(state.time).toBeCloseTo(OFFLINE_SHORT_SECONDS - 1);
      expect(state.resources.code).toBeGreaterThan(code);
      expect(state.stats.offlineSeconds).toBe(0);
    }
  });

  it("still sends everyone home after a long one", () => {
    const state = shipOne(shipOne(revealedState()));
    state.crunch = true;
    away(state, OFFLINE_SHORT_SECONDS + 1);
    expect(state.crunch).toBe(false);
    expect(state.stats.offlineSeconds).toBeGreaterThan(0);
  });
});

describe("a page that nobody can see", () => {
  it("has staff and no player", () => {
    expect(presenceWhen(true)).toBe("player");
    expect(presenceWhen(false)).toBe("staff");
  });

  it.each([STEP, MAX_STEP])(
    "works on, and waits with everything that is for the player",
    (step) => {
      const state = platform();
      state.milestones.eventsBegin = 0;
      state.nextEventAt = 1e12;
      state.event = { id: 999, event: "dataLeak", openedAt: state.time, answerBy: state.time + 5 };
      const lines = state.portfolio.lines;
      for (let left = 600; left > 0; left -= step) {
        advance(state, step, 10, presenceWhen(false));
      }
      expect(state.portfolio.lines).toBeGreaterThan(lines);
      expect(state.event).not.toBeNull();
      expect(state.stats.eventsIgnored).toBe(0);
      expect(state.stats.reviews).toBe(0);
      // All of the time to answer is still there when the page is back.
      expect(state.event?.answerBy).toBeCloseTo(state.time + 5, 3);
    },
  );
});

describe("the Generator", () => {
  // The roads themselves are walked in tests/roads.test.ts.
  it("can be bought by a studio with one hire and no designers in sight", () => {
    const state = platform();
    state.owned.hrDepartment = 1;
    Object.assign(state.owned, { programmer: 1, designer: 0, marketer: 0, qa: 0 });
    for (const id of ["designersRevealed", "marketersRevealed", "qaRevealed"] as const) {
      delete state.milestones[id];
    }
    runFor(state, 120, MAX_STEP);
    // HR used to wait for a designer that the studio could not hire yet.
    expect(ownedCount(state, "programmer")).toBeGreaterThan(1);
  });
});

describe("crunch", () => {
  it("ends by itself in a studio of one, and needs sleep before the next", () => {
    const state = revealedState();
    expect(applyCommand(state, { type: "setCrunch", on: true })).toBe(true);
    runFor(state, CRUNCH_TIRE_SECONDS + 5, MAX_STEP);
    expect(state.crunch).toBe(false);
    expect(state.log.some(({ text }) => /sleep|asleep|floor|lie down|desk/.test(text))).toBe(true);
    expect(canApply(state, { type: "setCrunch", on: true })).toBe(false);
    while (state.tiredness > CRUNCH_SOLO_START_BELOW) {
      runFor(state, 1, MAX_STEP);
    }
    expect(canApply(state, { type: "setCrunch", on: true })).toBe(true);
  });

  it("goes on for as long as there are people to lose", () => {
    const state = revealedState();
    state.owned.programmer = 50;
    state.resources.cash = 1e9;
    applyCommand(state, { type: "setCrunch", on: true });
    runFor(state, CRUNCH_TIRE_SECONDS + 5, MAX_STEP);
    expect(state.crunch).toBe(true);
    expect(state.stats.staffQuit).toBeGreaterThan(0);
  });

  it("talks about machines when nobody is left who writes or designs", () => {
    const state = revealedState();
    expect(crunchCrew(state)).toBe("alone");
    Object.assign(state.owned, { programmer: 2, qa: 3, autoCoder: 5 });
    expect(crunchCrew(state)).toBe("staff");
    state.owned.programmer = 0;
    expect(crunchCrew(state)).toBe("machines");
    state.owned.designer = 1;
    expect(crunchCrew(state)).toBe("staff");
    state.owned.designer = 0;

    const said = (lines: readonly string[]) => state.log.some(({ text }) => lines.includes(text));
    applyCommand(state, { type: "setCrunch", on: true });
    expect(said(CRUNCH_MACHINES_ON_LINES)).toBe(true);
    expect(said(CRUNCH_ON_LINES)).toBe(false);
    applyCommand(state, { type: "setCrunch", on: false });
    expect(said(CRUNCH_MACHINES_OFF_LINES)).toBe(true);
    expect(said(CRUNCH_OFF_LINES)).toBe(false);

    // Testers with nothing that writes code are plain staff who work late.
    for (const id of Object.keys(state.owned)) {
      state.owned[id] = 0;
    }
    state.owned.qa = 1;
    expect(crunchCrew(state)).toBe("staff");
  });

  it("is over, like crates, once cash is dead", () => {
    const state = phase3State();
    state.loot.crates = 3;
    state.loot.gems = 500;
    state.flags.lootBoxes = true;
    for (const command of [
      { type: "setCrunch", on: true },
      { type: "openCrate" },
      { type: "buyCrate" },
    ] as const) {
      expect(canApply(state, command)).toBe(false);
    }
  });
});

describe("achievements", () => {
  it("counts the games of the factory as shovelware", () => {
    const state = platform();
    state.stats.gamesShipped = 5;
    expect(achievement("shovelware").when(state)).toBe(false);
    state.portfolio.themes.cats.shipped = 30;
    expect(achievement("shovelware").when(state)).toBe(true);
  });

  it("counts live ops as updates", () => {
    const state = platform();
    applyCommand(state, {
      type: "setAllocation",
      shares: { newGames: 0, liveOps: 1, engine: 0, bugFixing: 0 },
    });
    expect(achievement("patched").when(state)).toBe(false);
    for (let i = 0; i < 600 && !achievement("patched").when(state); i++) {
      runFor(state, 10, MAX_STEP);
    }
    expect(updatesShippedTotal(state)).toBeGreaterThanOrEqual(10);
    expect(state.stats.updatesShipped).toBe(0);
  });

  it("wants the dark patterns of phase 2 as well for all the tricks", () => {
    const state = platform();
    for (const id of DARK_PATTERN_IDS) {
      state.owned[id] = 1;
    }
    expect(achievement("allTheTricks").when(state)).toBe(false);
    for (const id of PLATFORM_DARK_PATTERN_IDS) {
      state.owned[id] = 1;
    }
    expect(achievement("allTheTricks").when(state)).toBe(true);
  });

  it("has no two with the same name", () => {
    const names = ACHIEVEMENTS.map(({ name }) => name);
    expect(new Set(names).size).toBe(names.length);
  });

  it("measures a tenth of attention the way the meter does", () => {
    const state = platform();
    state.stats.mostAttention = 0.1 * ATTENTION_FULL * 0.99;
    expect(achievement("nothingCopied").when(state)).toBe(false);
    state.stats.mostAttention = 0.1 * ATTENTION_FULL;
    expect(achievement("nothingCopied").when(state)).toBe(true);
  });

  it("does not hand out last one standing at the end of phase 2", () => {
    const state = platform();
    state.rivals = [
      {
        id: 1,
        name: "A",
        boss: "B",
        style: "",
        theme: THEME_IDS[0],
        players: 0,
        status: "folded",
        hit: null,
        held: 0,
      },
    ];
    expect(achievement("lastOneStanding").when(state)).toBe(true);
    state.phase = 3;
    expect(achievement("lastOneStanding").when(state)).toBe(false);
  });
});

describe("setAllocation", () => {
  it("takes huge numbers without making NaN", () => {
    const state = platform();
    const shares = { newGames: 1e308, liveOps: 1e308, engine: 1e308, bugFixing: 1e308 };
    expect(applyCommand(state, { type: "setAllocation", shares })).toBe(true);
    for (const job of JOB_IDS) {
      expect(state.allocation[job]).toBeCloseTo(25);
    }
    const lopsided = { newGames: 1e308, liveOps: 1, engine: 0, bugFixing: 0 };
    expect(applyCommand(state, { type: "setAllocation", shares: lopsided })).toBe(true);
    expect(state.allocation.newGames).toBeCloseTo(100);
    expect(JOB_IDS.every((job) => Number.isFinite(state.allocation[job]))).toBe(true);
  });
});

describe("a broken save", () => {
  type Raw = Record<string, unknown>;

  // Sets one value in raw JSON, by a path like "owned.programmer".
  function set(raw: Raw, path: string, value: unknown): void {
    const keys = path.split(".");
    const last = keys.pop() ?? "";
    const parent = keys.reduce<Raw>((at, key) => at[key] as Raw, raw);
    parent[last] = value;
  }

  // Loads a save after doing something to its raw JSON.
  function load(change: (raw: Raw) => void, state = platform()): GameState {
    const file = JSON.parse(serialize(state, 0));
    change(file.state);
    return deserialize(JSON.stringify(file)).state;
  }

  const plays = (state: GameState) => {
    runFor(state, 30, MAX_STEP);
    return JSON.stringify(state);
  };

  it("drops nulls and words from tables of numbers", () => {
    const state = load((raw) => {
      set(raw, "owned.programmer", null);
      set(raw, "owned.autoCoder", "ten");
      set(raw, "milestones.started", null);
      set(raw, "achievements.helloWorld", null);
      set(raw, "eventsSeen.dataLeak", null);
      set(raw, "laidOff.designer", null);
      set(raw, "usedNames.games.Slug", null);
      set(raw, "loot.junk.Spoon", null);
      set(raw, "flags.tabs", "yes");
    });
    expect(state.owned.programmer).toBeUndefined();
    expect(state.owned.autoCoder).toBeUndefined();
    expect(state.owned.analytics).toBe(1);
    expect(state.milestones.started).toBeUndefined();
    expect(state.laidOff.designer).toBeUndefined();
    expect(state.flags.tabs).toBeUndefined();
    plays(state);
    expect(Object.values(state.resources).every(Number.isFinite)).toBe(true);
    expect(Object.values(state.owned).every(Number.isFinite)).toBe(true);
  });

  it("drops list entries that are not records, and fills in the ones that are", () => {
    const state = load((raw) => {
      set(raw, "games", [null, 7, { id: 5, name: "Half a game" }]);
      set(raw, "log", [null, { id: 1, time: 0, kind: "nonsense", text: "Hello" }]);
      set(raw, "reviews", ["five stars"]);
      set(raw, "rivals", [null, { id: 3, name: "A", theme: "no such theme" }]);
      set(raw, "boosts", [{ id: 4, stat: "luck", mult: 2, until: 1e9 }, null]);
      set(raw, "headlines", [null]);
      set(raw, "notifications", [3]);
      set(raw, "portfolio.recent", [null, { id: 9, theme: "cats" }]);
    });
    expect(state.games).toHaveLength(1);
    expect(state.games[0]).toMatchObject({ id: 5, name: "Half a game", rating: 3, retired: false });
    expect(state.log).toEqual([{ id: 1, time: 0, kind: "system", text: "Hello" }]);
    expect(state.reviews).toEqual([]);
    expect(state.rivals).toEqual([]);
    expect(state.boosts).toEqual([]);
    expect(state.headlines).toEqual([]);
    expect(state.notifications).toEqual([]);
    expect(state.portfolio.recent).toEqual([{ id: 9, time: 0, name: "", theme: "cats" }]);
    plays(state);
  });

  it("closes what can not be open", () => {
    const state = load((raw) => {
      set(raw, "ad", 5);
      set(raw, "event", { id: 1, event: "no such event", openedAt: 0, answerBy: 0 });
      set(raw, "loot.lastDrop", []);
      set(raw, "ending", "soon");
      set(raw, "hiringFocus", "astronauts");
    });
    expect(state.ad).toBeNull();
    expect(state.event).toBeNull();
    expect(state.loot.lastDrop).toBeNull();
    expect(state.ending).toBeNull();
    expect(state.hiringFocus).toBe("balanced");
  });

  it("gives the factory something to make", () => {
    const state = load((raw) => {
      for (const id of THEME_IDS) {
        set(raw, `portfolio.themes.${id}.target`, false);
      }
      set(raw, "allocation", { newGames: null, liveOps: -5, engine: 0, bugFixing: 0 });
      set(raw, "recursion.split", { games: 0, players: 0, build: 0 });
    });
    expect(targetedThemes(state)).toHaveLength(THEME_IDS.length);
    expect(state.allocation.newGames).toBe(100);
    expect(state.recursion.split.games + state.recursion.split.players).toBeGreaterThan(0);
    const lines = state.portfolio.lines;
    plays(state);
    expect(state.portfolio.lines).toBeGreaterThan(lines);
  });

  it("leaves a good save as it was", () => {
    const state = platform();
    runFor(state, 60);
    expect(load(() => {}, state)).toEqual(state);
  });
});
