import { describe, expect, it } from "vitest";
import { recursionState } from "../../tests/helpers";
import { applyCommand } from "./commands";
import { AUTO_UPDATE_SHARE_MAX, AUTO_UPDATE_SHARE_MIN } from "./content/games";
import { GOODWILL_MAX } from "./content/goodwill";
import { GREED_MAX } from "./content/greed";
import { ENERGY_MAX } from "./content/platformDarkPatterns";
import { FINAL_DEPTH, JADED_MAX, WARY_MAX } from "./content/recursion";
import { textSeed } from "./rng";
import { deserialize, type Migration, migrate, serialize } from "./save";
import { createGame, createInitialState, type GameState, hasFlag } from "./state";
import { STEP, tick } from "./tick";

function playedState(): GameState {
  const state = createInitialState(7);
  for (let i = 0; i < 2000; i++) {
    applyCommand(state, { type: "writeCode" });
    applyCommand(state, { type: "shipGame" });
    tick(state, STEP);
  }
  return state;
}

describe("save", () => {
  it("comes back the same, and plays on the same", () => {
    const state = playedState();
    const loaded = deserialize(serialize(state, 1234));
    expect(loaded).toEqual({ savedAt: 1234, state });

    for (const each of [state, loaded.state]) {
      applyCommand(each, { type: "shipGame" });
      tick(each, STEP);
    }
    expect(loaded.state).toEqual(state);
  });

  it("keeps an open ad, junk, reviews, and achievements", () => {
    const state = playedState();
    state.ad = { id: 99, gameId: 1, gameName: "A", text: "B", shownAt: 1, closableAt: 4 };
    state.loot = {
      crates: 2,
      gems: 3,
      junk: { "A spoon": 4 },
      lastDrop: { id: 98, name: "A spoon", rarity: "common", text: "B" },
    };
    state.achievements.helloWorld = 12;
    state.reviews = [{ id: 97, time: 1, gameName: "A", author: "C", stars: 2, text: "D" }];
    expect(deserialize(serialize(state, 0)).state).toEqual(state);
  });

  it("loads a save from before phase 1 had more than code and cash", () => {
    const raw = JSON.parse(serialize(playedState(), 0));
    for (const field of ["greed", "tiredness", "ad", "loot", "reviews", "dailyBonus"]) {
      delete raw.state[field];
    }
    raw.state.resources = { code: 5, cash: 6 };
    const fresh = createInitialState(1);
    const loaded = deserialize(JSON.stringify(raw)).state;
    expect(loaded.resources).toEqual({ ...fresh.resources, code: 5, cash: 6 });
    expect(loaded).toMatchObject({ greed: fresh.greed, ad: null, loot: fresh.loot, reviews: [] });
  });

  it("fills in missing and bad fields, in games too, and keeps the rest", () => {
    const state = playedState();
    const raw = JSON.parse(serialize(state, 0));
    delete raw.state.usedNames;
    delete raw.state.stats.clicks;
    delete raw.state.games[0].freshness;
    raw.state.resources.cash = null;

    const loaded = deserialize(JSON.stringify(raw)).state;
    expect(loaded.usedNames).toEqual({ games: {}, people: {} });
    expect(loaded.stats).toEqual({ ...state.stats, clicks: 0 });
    expect(loaded.games[0]).toEqual({ ...state.games[0], freshness: 1 });
    expect(loaded.resources).toEqual({ ...state.resources, cash: 0 });
    expect(loaded.milestones).toEqual(state.milestones);
  });

  it("keeps the random stream for words and what they remember", () => {
    const state = playedState();
    expect(state.text.rng).not.toBe(createInitialState(7).text.rng);
    expect(Object.keys(state.text.recent)).toContain("ship");
    const loaded = deserialize(serialize(state, 0)).state;
    expect(loaded.text).toEqual(state.text);
    // The next names and lines are the same ones.
    for (const each of [state, loaded]) {
      each.resources.code = 1e9;
      applyCommand(each, { type: "shipGame" });
      applyCommand(each, { type: "postOnForum" });
    }
    expect(loaded.games.at(-1)?.name).toBe(state.games.at(-1)?.name);
    expect(loaded.log).toEqual(state.log);
  });

  it("loads a save from before the words had a stream of their own", () => {
    const state = playedState();
    const raw = JSON.parse(serialize(state, 0));
    delete raw.state.text;
    const loaded = deserialize(JSON.stringify(raw)).state;
    expect(loaded.text).toEqual({ rng: textSeed(state.rng), recent: {}, saidAt: {} });
    expect(loaded.rng).toBe(state.rng);
    // It plays on, and by the same numbers as the game that was saved.
    for (const each of [state, loaded]) {
      for (let i = 0; i < 300; i++) {
        applyCommand(each, { type: "writeCode" });
        applyCommand(each, { type: "shipGame" });
        tick(each, STEP);
      }
    }
    expect(loaded.rng).toBe(state.rng);
    expect(loaded.resources).toEqual(state.resources);
    expect(new Set(loaded.games.map(({ name }) => name)).size).toBe(loaded.games.length);

    // Two old saves do not get the same words from here on.
    raw.state.rng = state.rng + 1;
    expect(deserialize(JSON.stringify(raw)).state.text.rng).not.toBe(loaded.text.rng);
  });

  it("drops what the words remember when it is not a list of numbers", () => {
    const raw = JSON.parse(serialize(playedState(), 0));
    raw.state.text.recent = { ship: "all of them", forum: [1, "two"], hit: [3, 4] };
    raw.state.text.saidAt = { idlers: "yesterday", other: 5 };
    raw.state.text.rng = "seven";
    const loaded = deserialize(JSON.stringify(raw)).state;
    expect(loaded.text.recent).toEqual({ hit: [3, 4] });
    expect(loaded.text.saidAt).toEqual({ other: 5 });
    expect(loaded.text.rng).toBe(createInitialState(0).text.rng);
    expect(applyCommand(loaded, { type: "postOnForum" })).toBe(true);
  });

  it("drops keys that it does not know from the records with a fixed set of keys", () => {
    // A save that was edited by hand. An extra theme that is null used to stop the load with
    // "Cannot read properties of null".
    const raw = JSON.parse(serialize(playedState(), 0));
    raw.state.portfolio.themes.pirates = null;
    raw.state.portfolio.themes.ninjas = {
      stock: 5,
      players: 5,
      flood: 0,
      target: true,
      shipped: 1,
    };
    raw.state.portfolio.themes.cats = null;
    raw.state.waves.pirates = null;
    raw.state.allocation.marketing = "all of it";
    raw.state.automation.everything = null;
    raw.state.recursion.split.naps = null;
    const loaded = deserialize(JSON.stringify(raw)).state;
    const fresh = createInitialState(0);
    expect(Object.keys(loaded.portfolio.themes)).toEqual(Object.keys(fresh.portfolio.themes));
    expect(loaded.portfolio.themes.cats).toEqual(fresh.portfolio.themes.cats);
    expect(Object.keys(loaded.waves)).toEqual(Object.keys(fresh.waves));
    expect(loaded.allocation).toEqual(fresh.allocation);
    expect(loaded.automation).toEqual(fresh.automation);
    expect(loaded.recursion.split).toEqual(fresh.recursion.split);
    for (let i = 0; i < 50; i++) {
      tick(loaded, STEP);
    }
    expect(Number.isFinite(loaded.resources.cash)).toBe(true);
  });

  it("turns on the flags of research that is already owned", () => {
    const state = createInitialState(1);
    state.owned.numberFormatting = 1;
    expect(hasFlag(deserialize(serialize(state, 0)).state, "numberFormatting")).toBe(true);
  });

  it("keeps the greed slider for a save from when it was free, and for no other save", () => {
    const state = createInitialState(1);
    expect(deserialize(serialize(state, 0)).state.owned.priceTags).toBeUndefined();
    state.milestones.greedRevealed = 5;
    state.greed = 40;
    const { state: loaded } = deserialize(serialize(state, 0));
    expect(loaded.owned.priceTags).toBe(1);
    expect(applyCommand(loaded, { type: "setGreed", value: 60 })).toBe(true);
  });

  it("takes staff as paid in a save from before partial pay", () => {
    const raw = JSON.parse(serialize(playedState(), 0));
    delete raw.state.staffPaidShare;
    expect(deserialize(JSON.stringify(raw)).state.staffPaidShare).toBe(1);
  });

  it("holds every number with a known range inside it", () => {
    const state = recursionState();
    state.games.push(createGame({ id: 1, name: "A", shippedAt: 0, size: 1, quality: 1 }));
    // Where a number is, and the least and the most that it can be in play.
    const ranges: [string, number, number][] = [
      ["greed", 0, GREED_MAX],
      ["tiredness", 0, 1],
      ["staffPaidShare", 0, 1],
      ["energy", 0, ENERGY_MAX],
      ["grudge", 0, Infinity],
      ["resources.goodwill", 0, GOODWILL_MAX],
      ["resources.code", 0, Infinity],
      ["resources.compute", 0, Infinity],
      ["owned.gpu", 0, Infinity],
      ["autoUpdate.share", AUTO_UPDATE_SHARE_MIN, AUTO_UPDATE_SHARE_MAX],
      ["autoUpdate.pool", 0, Infinity],
      ["games.0.rating", 1, 5],
      ["games.0.freshness", 0, 1],
      ["portfolio.rating", 1, 5],
      ["portfolio.themes.cats.flood", 0, 1],
      ["recursion.depth", 1, FINAL_DEPTH],
      ["recursion.skill", 0, 1],
      ["recursion.progress", 0, 1],
      ["recursion.beyond", 0, 1],
      ["recursion.wary", 0, WARY_MAX],
      ["recursion.jaded", 0, JADED_MAX],
      ["recursion.idlers", 0, Infinity],
    ];
    const at = (from: unknown, path: string) =>
      path.split(".").reduce((value, key) => (value as Record<string, unknown>)[key], from);
    for (const [path, least, most] of ranges) {
      const parent = path.split(".").slice(0, -1).join(".");
      const key = path.split(".").at(-1) ?? "";
      for (const [bad, good] of [
        [-900, least],
        [1e30, Math.min(most, 1e30)],
      ]) {
        const raw = JSON.parse(serialize(state, 0));
        const record = parent === "" ? raw.state : at(raw.state, parent);
        (record as Record<string, unknown>)[key] = bad;
        expect([path, at(deserialize(JSON.stringify(raw)).state, path)]).toEqual([path, good]);
      }
    }
  });

  it.each(["", "hello", "[]", "{}", '{"state":{}}', '{"state":{"version":9999}}'])(
    "refuses %j",
    (text) => {
      expect(() => deserialize(text)).toThrow();
    },
  );
});

describe("migrate", () => {
  const migrations: Migration[] = [
    { from: 1, migrate: ({ money, ...rest }) => ({ ...rest, cash: money }) },
    { from: 2, migrate: (raw) => ({ ...raw, cash: Number(raw.cash) * 100 }) },
  ];

  it("runs each step from the saved version up to the current one", () => {
    expect(migrate({ version: 1, money: 5 }, migrations, 3)).toEqual({ version: 3, cash: 500 });
    expect(migrate({ version: 2, cash: 5 }, migrations, 3)).toEqual({ version: 3, cash: 500 });
    expect(migrate({ version: 3, cash: 5 }, migrations, 3)).toEqual({ version: 3, cash: 5 });
  });

  it("refuses a version it has no step for", () => {
    expect(() => migrate({ version: 0 }, migrations, 3)).toThrow("version 0");
  });
});
