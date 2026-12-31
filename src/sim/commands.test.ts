import { describe, expect, it } from "vitest";
import { phase2State, recursionState, revealedState, runFor, shipOne } from "../../tests/helpers";
import { drawCharters } from "./charters";
import { applyCommand, COMMAND_TYPES, type Command, canApply } from "./commands";
import { ONE_OFFS, ONE_OFFS_BY_ID, REPEATABLES, REPEATABLES_BY_ID } from "./content";
import {
  AD_CLICK_LOG_EVERY,
  AD_CLICK_LOG_FIRST,
  CRATE_GEM_PRICE,
  CRATES_MAX,
  DAY_SECONDS,
  LOOT,
  NAG_SETS,
  NAGS,
} from "./content/darkPatterns";
import { EVENTS } from "./content/events";
import { FIRST_GAME_CODE, UPDATE_BELOW_FRESHNESS } from "./content/games";
import { LAYOFFS } from "./content/generator";
import { GREED_START } from "./content/greed";
import {
  DARK_PATTERN_IDS,
  PLATFORM_DARK_PATTERN_IDS,
  PLEDGE_ID,
  PRICE_TAGS_ID,
} from "./content/ids";
import { GEM_ITEMS } from "./content/platformDarkPatterns";
import { EXPANSIONS, IDLE_DETECTION_ID, RECURSION_RESEARCH } from "./content/recursion";
import { GHOST_ID } from "./content/research";
import { RIVAL_STYLES } from "./content/rivals";
import { FIX_SHARE, FORUM_COOLDOWN_SECONDS, HYPE_PER_POST } from "./content/work";
import { dailyBonusInfo } from "./darkPatterns";
import { derive } from "./derived";
import { drawPitch } from "./pitches";
import { AUTOMATION_RESEARCH } from "./platform";
import { bugsPerFix, nextGameCode, updateCode } from "./rates";
import { createInitialState, type GameState, hasFlag, reached, staffCount } from "./state";
import { tick } from "./tick";

const richState = (): GameState => {
  const state = revealedState();
  state.resources.code = 1e9;
  state.resources.cash = 1e9;
  state.resources.ideas = 1e9;
  return state;
};

describe("commands", () => {
  it("writes code", () => {
    const state = createInitialState(1);
    expect(applyCommand(state, { type: "writeCode" })).toBe(true);
    expect(state.resources.code).toBe(1);
    expect(state.stats).toMatchObject({ clicks: 1, codeWritten: 1 });
  });

  it("ships a game, and the next one costs more and is better", () => {
    const state = createInitialState(1);
    state.resources.code = FIRST_GAME_CODE * 2;
    expect(applyCommand(state, { type: "shipGame" })).toBe(true);
    expect(state.resources.code).toBe(FIRST_GAME_CODE);
    expect(state.games).toHaveLength(1);
    expect(nextGameCode(state)).toBeGreaterThan(FIRST_GAME_CODE);
    expect(canApply(state, { type: "shipGame" })).toBe(false);

    shipOne(state);
    expect(state.games[1]?.quality).toBeGreaterThan(state.games[0]?.quality ?? Infinity);
  });

  it.each<Command>([
    { type: "shipGame" },
    { type: "updateGame", id: 1 },
    { type: "buyOneOff", id: "numberFormatting" },
    { type: "buyOneOff", id: "no such thing" },
    { type: "buyRepeatable", id: "autoCoder", count: 1 },
    { type: "buyRepeatable", id: "no such thing", count: 1 },
    { type: "postOnForum" },
    { type: "fixBug" },
    { type: "setGreed", value: 50 },
    { type: "setCrunch", on: true },
    { type: "fireStaff", id: "programmer" },
    { type: "claimDailyBonus" },
    { type: "dismissAd" },
    { type: "clickAd" },
    { type: "openCrate" },
    { type: "buyCrate" },
    { type: "shipBatch" },
    { type: "setAllocation", shares: { newGames: 1, liveOps: 0, engine: 0, bugFixing: 0 } },
    { type: "setThemeTarget", id: "cats", on: false },
    { type: "setAutomation", id: "greed", on: false },
    { type: "cloneHit", id: 1 },
    { type: "buyRival", id: 1 },
    { type: "answerEvent", choice: "wait" },
    { type: "answerPitch", index: 0 },
    { type: "redrawPitch" },
    { type: "setPitchAuto", on: false },
    { type: "layOff", id: "designer" },
    { type: "openNotification", id: 1 },
    { type: "dismissNotification", id: 1 },
    { type: "buyGems" },
    { type: "buyGemItem", id: "goldenHat" },
    { type: "setSplit", shares: { games: 1, players: 1, build: 1 } },
    { type: "reengageIdlers" },
    { type: "cullIdlers" },
    { type: "setIdlePolicy", policy: "cull" },
    { type: "goDeeper" },
    { type: "signCharter", index: 0 },
    { type: "chooseKeepsake", id: "team" },
    { type: "shipIt" },
    { type: "letThemGo" },
    { type: "startAgain" },
    { type: "buyOneOff", id: "syntheticPlayers" },
    { type: "setAutoUpdates", on: true },
    { type: "setAutoUpdates", on: true, share: 30 },
    { type: "setHiringFocus", focus: "designers" },
  ])("changes nothing when refused: $type $id", (command) => {
    const state = createInitialState(1);
    expect(canApply(state, command)).toBe(false);
    expect(applyCommand(state, command)).toBe(false);
    expect(state).toEqual(createInitialState(1));
  });
});

// A state in which the command works, and the command itself. For a command with nothing but a type,
// null: it has nothing in it that could be bad.
type Working = readonly [() => GameState, Command] | null;

const changed = (state: GameState, change: (state: GameState) => void): GameState => {
  change(state);
  return state;
};

const withRival = () =>
  changed(phase2State(), (state) => {
    state.resources.cash = 1e15;
    state.rivals = [
      {
        id: 77,
        name: "A",
        boss: "B",
        style: RIVAL_STYLES[0]?.id ?? "",
        theme: "cats",
        players: 1000,
        status: "open",
        hit: { name: "A", until: Infinity },
        held: 0,
      },
    ];
  });

// The factory runs and three ideas are on the table.
const withPitch = () =>
  changed(phase2State(), (state) => {
    state.owned.buildServer = 1;
    state.resources.ideas = 1e9;
    state.pitch.offer = drawPitch(state);
  });

// The studios ship themselves, and three drafts wait for a signature.
const withCharters = () =>
  changed(recursionState(), (state) => {
    state.flags.prestige = true;
    state.recursion.depth = 3;
    state.recursion.progress = 1;
    state.recursion.charter.offer = drawCharters(state);
  });

const WORKING: Record<Command["type"], Working> = {
  writeCode: null,
  shipGame: null,
  updateGame: [
    () =>
      changed(shipOne(richState()), ({ games }) => {
        Object.assign(games[0] as object, { id: 77, freshness: 0 });
      }),
    { type: "updateGame", id: 77 },
  ],
  setAutoUpdates: [
    () => changed(revealedState(), ({ owned }) => Object.assign(owned, { autoUpdates: 1 })),
    { type: "setAutoUpdates", on: true, share: 30 },
  ],
  buyOneOff: [richState, { type: "buyOneOff", id: "numberFormatting" }],
  buyRepeatable: [richState, { type: "buyRepeatable", id: "autoCoder", count: 2 }],
  postOnForum: null,
  fixBug: null,
  setGreed: [revealedState, { type: "setGreed", value: 50 }],
  setCrunch: [revealedState, { type: "setCrunch", on: true }],
  fireStaff: [
    () => changed(revealedState(), ({ owned }) => Object.assign(owned, { programmer: 2 })),
    { type: "fireStaff", id: "programmer" },
  ],
  claimDailyBonus: null,
  dismissAd: null,
  clickAd: null,
  openCrate: null,
  buyCrate: null,
  shipBatch: null,
  setAllocation: [
    () => changed(phase2State(), ({ owned }) => Object.assign(owned, { buildServer: 1 })),
    { type: "setAllocation", shares: { newGames: 1, liveOps: 0, engine: 0, bugFixing: 0 } },
  ],
  setThemeTarget: [phase2State, { type: "setThemeTarget", id: "cats", on: false }],
  setAutomation: [
    () =>
      changed(phase2State(), ({ owned }) => {
        for (const id of Object.values(AUTOMATION_RESEARCH)) {
          owned[id] = 1;
        }
      }),
    { type: "setAutomation", id: "greed", on: false },
  ],
  setHiringFocus: [phase2State, { type: "setHiringFocus", focus: "designers" }],
  cloneHit: [withRival, { type: "cloneHit", id: 77 }],
  buyRival: [withRival, { type: "buyRival", id: 77 }],
  answerEvent: [
    () =>
      changed(phase2State(), (state) => {
        state.event = { id: 1, event: EVENTS[0]?.id ?? "", openedAt: 0, answerBy: Infinity };
      }),
    { type: "answerEvent", choice: EVENTS[0]?.choices[0].id ?? "" },
  ],
  answerPitch: [withPitch, { type: "answerPitch", index: 1 }],
  redrawPitch: null,
  setPitchAuto: [
    () => changed(phase2State(), ({ owned }) => Object.assign(owned, { generatorDesign: 1 })),
    { type: "setPitchAuto", on: false },
  ],
  layOff: [
    () =>
      changed(phase2State(), ({ owned }) => {
        for (const { id, after } of LAYOFFS) {
          Object.assign(owned, { [id]: 2, [after]: 1 });
        }
      }),
    { type: "layOff", id: LAYOFFS[0]?.id ?? "designer" },
  ],
  openNotification: [
    () =>
      changed(phase2State(), (state) => {
        state.notifications = [{ id: 77, time: 0, text: "A" }];
      }),
    { type: "openNotification", id: 77 },
  ],
  dismissNotification: [
    () =>
      changed(phase2State(), (state) => {
        state.notifications = [{ id: 77, time: 0, text: "A" }];
      }),
    { type: "dismissNotification", id: 77 },
  ],
  buyGems: null,
  buyGemItem: [
    () =>
      changed(phase2State(), (state) => {
        Object.assign(state.flags, { gemShop: true, energy: true });
        state.loot.gems = 1e6;
      }),
    { type: "buyGemItem", id: GEM_ITEMS[0]?.id ?? "" },
  ],
  setSplit: [recursionState, { type: "setSplit", shares: { games: 1, players: 1, build: 1 } }],
  reengageIdlers: null,
  cullIdlers: null,
  setIdlePolicy: [
    () =>
      changed(recursionState(), ({ owned }) => Object.assign(owned, { [IDLE_DETECTION_ID]: 1 })),
    { type: "setIdlePolicy", policy: "cull" },
  ],
  goDeeper: null,
  signCharter: [withCharters, { type: "signCharter", index: 1 }],
  chooseKeepsake: [
    () =>
      changed(revealedState(), ({ legacy }) => {
        // Only a run after a shipped game has anything to keep.
        legacy.runs = 1;
        legacy.keepsakeOffer = ["team", "prices"];
      }),
    { type: "chooseKeepsake", id: "prices" },
  ],
  shipIt: null,
  letThemGo: null,
  startAgain: null,
};

const ODD_VALUES: readonly unknown[] = [
  undefined,
  null,
  Number.NaN,
  Infinity,
  -1,
  "5",
  "no such thing",
  "toString",
  true,
  1,
  {},
  [],
];

// Everything odd that could stand in the place of a good value. A record goes one level down as
// well, since one slider can be missing from the shares.
function spoiled(good: unknown): unknown[] {
  const fits = (odd: unknown) =>
    typeof odd === typeof good &&
    typeof good !== "string" &&
    (typeof odd !== "number" || (Number.isFinite(odd) && odd >= 0));
  const odd = ODD_VALUES.filter((value) => !fits(value));
  if (typeof good !== "object" || good === null) {
    return odd;
  }
  const inside = Object.entries(good).flatMap(([key, value]) =>
    spoiled(value).map((bad) => ({ ...good, [key]: bad })),
  );
  return [...odd, {}, [], ...inside];
}

describe("bad commands", () => {
  const table = Object.entries(WORKING).flatMap(([type, working]) =>
    working === null ? [] : [{ type, make: working[0], command: working[1] }],
  );

  it("has every command there is in the table", () => {
    expect(Object.keys(WORKING).toSorted()).toEqual([...COMMAND_TYPES].toSorted());
  });

  it.each(table)("refuses anything odd in $type, and does not throw", ({ make, command }) => {
    // Without this the test would pass for a command that is refused for some other reason.
    expect(canApply(make(), command)).toBe(true);
    const state = make();
    const before = structuredClone(state);
    const { type, ...fields } = command;
    const bad: unknown[] = Object.entries(fields).flatMap(([key, value]) =>
      spoiled(value)
        // Automatic updates can be switched on without a share.
        .filter((odd) => key !== "share" || odd !== undefined)
        .map((odd) => ({ ...command, [key]: odd })),
    );
    expect(bad.length).toBeGreaterThan(5);
    for (const each of [{ type }, ...bad]) {
      expect([each, applyCommand(state, each as Command)]).toEqual([each, false]);
    }
    expect(state).toEqual(before);
  });

  it.each([
    [undefined],
    [null],
    [1],
    ["writeCode"],
    [[]],
    [{}],
    [{ type: null }],
    [{ type: "no such thing" }],
    [{ type: "toString" }],
    [{ type: ["writeCode"] }],
  ])("refuses what is not a command: %j", (command) => {
    expect(applyCommand(createInitialState(1), command as unknown as Command)).toBe(false);
  });
});

describe("updateGame", () => {
  it("costs code and makes an old game fresh again, for more each time", () => {
    const state = shipOne(revealedState());
    const game = state.games[0];
    if (game === undefined) {
      throw new Error("There is no game.");
    }
    const command: Command = { type: "updateGame", id: game.id };
    state.resources.code = 1000;
    expect(canApply(state, command)).toBe(false);

    game.freshness = UPDATE_BELOW_FRESHNESS / 2;
    const cost = updateCode(game, derive(state));
    expect(applyCommand(state, command)).toBe(true);
    expect(state.resources.code).toBe(1000 - cost);
    expect(game.freshness).toBeGreaterThan(UPDATE_BELOW_FRESHNESS);
    expect(updateCode(game, derive(state))).toBeGreaterThan(cost);

    game.freshness = 0;
    game.retired = true;
    expect(canApply(state, command)).toBe(false);
  });
});

describe("studio commands", () => {
  it("posts on the forum for hype, and then has to wait", () => {
    const state = revealedState();
    expect(applyCommand(state, { type: "postOnForum" })).toBe(true);
    expect(state.resources.hype).toBe(HYPE_PER_POST);
    expect(canApply(state, { type: "postOnForum" })).toBe(false);
    runFor(state, FORUM_COOLDOWN_SECONDS + 1);
    expect(canApply(state, { type: "postOnForum" })).toBe(true);
  });

  it("fixes one bug, or a share of them when there are many", () => {
    const state = revealedState();
    state.resources.bugs = 3;
    applyCommand(state, { type: "fixBug" });
    expect(state.resources.bugs).toBe(2);
    state.resources.bugs = 10_000;
    applyCommand(state, { type: "fixBug" });
    expect(state.resources.bugs).toBeLessThan(9_950);
    expect(state.resources.bugs).toBeGreaterThan(9_000);
  });

  it("keeps the fix button worth a click, however big the pile is", () => {
    const state = revealedState();
    for (const bugs of [100, 1000, 10_000]) {
      state.resources.bugs = bugs;
      expect(bugsPerFix(state) / bugs).toBeCloseTo(FIX_SHARE);
    }
    expect(FIX_SHARE).toBeGreaterThan(0.02);
  });

  it.each([-1, 101, Number.NaN, Infinity])("refuses a greed of %s", (value) => {
    expect(canApply(revealedState(), { type: "setGreed", value })).toBe(false);
  });

  it("sets greed", () => {
    const state = revealedState();
    expect(applyCommand(state, { type: "setGreed", value: 72 })).toBe(true);
    expect(state.greed).toBe(72);
  });

  it("turns crunch on and off", () => {
    const state = revealedState();
    expect(canApply(state, { type: "setCrunch", on: false })).toBe(false);
    expect(applyCommand(state, { type: "setCrunch", on: true })).toBe(true);
    expect(state.crunch).toBe(true);
    expect(canApply(state, { type: "setCrunch", on: true })).toBe(false);
  });

  it("hires and fires staff", () => {
    const state = richState();
    applyCommand(state, { type: "buyRepeatable", id: "programmer", count: 3 });
    expect(state.stats.staffHired).toBe(3);
    expect(state.log.at(-1)?.text).toContain("2 more");
    expect(applyCommand(state, { type: "fireStaff", id: "programmer" })).toBe(true);
    expect(staffCount(state)).toBe(2);
    expect(state.stats.staffFired).toBe(1);
  });
});

describe("dark pattern commands", () => {
  it("pays the daily bonus once a day, with a streak that breaks", () => {
    const state = revealedState();
    state.flags.dailyBonus = true;
    const first = dailyBonusInfo(state);
    expect(first).toMatchObject({ ready: true, streak: 0, nag: NAGS[0] });
    expect(applyCommand(state, { type: "claimDailyBonus" })).toBe(true);
    expect(state.resources.cash).toBe(first.cash);
    expect(canApply(state, { type: "claimDailyBonus" })).toBe(false);

    runFor(state, DAY_SECONDS + 1, 1);
    const second = dailyBonusInfo(state);
    expect(second).toMatchObject({ ready: true, streak: 1 });
    expect(second.cash).toBeGreaterThan(first.cash);

    runFor(state, DAY_SECONDS + 1, 1);
    // The nag has a new set of lines after each claim, and it ends on the last of the set.
    expect(dailyBonusInfo(state)).toMatchObject({
      ready: true,
      streak: 0,
      nag: NAG_SETS[1]?.at(-1),
    });
    expect(NAG_SETS[0]).toBe(NAGS);
    expect(new Set(NAG_SETS.flat()).size).toBe(NAG_SETS.flat().length);
    expect(NAG_SETS.filter((set) => set.length !== NAGS.length)).toEqual([]);
  });

  it("lets the player close an ad only after a moment, but click it at once", () => {
    const state = shipOne(revealedState());
    const ad = { id: 99, gameId: 1, gameName: "A", text: "B", shownAt: 0, closableAt: 3 };
    state.ad = { ...ad };
    expect(canApply(state, { type: "dismissAd" })).toBe(false);
    const { hype } = state.resources;
    expect(applyCommand(state, { type: "clickAd" })).toBe(true);
    expect(state.ad).toBeNull();
    expect(state.resources.hype).toBeGreaterThan(hype);

    state.ad = { ...ad };
    state.time = 3;
    expect(applyCommand(state, { type: "dismissAd" })).toBe(true);
    expect(state.ad).toBeNull();
    expect(state.stats).toMatchObject({ adsClicked: 1, adsDismissed: 1 });
  });

  it("the log tells the first clicks on an ad, and then only some of them", () => {
    const state = shipOne(revealedState());
    const ad = { id: 99, gameId: 1, gameName: "A", text: "B", shownAt: 0, closableAt: 3 };
    const told: number[] = [];
    for (let click = 1; click <= 20; click++) {
      state.ad = { ...ad };
      const before = state.log.at(-1)?.id;
      const { hype } = state.resources;
      expect(applyCommand(state, { type: "clickAd" })).toBe(true);
      // Every click counts, told or not.
      expect(state.resources.hype).toBeGreaterThan(hype);
      expect(state.stats.adsClicked).toBe(click);
      if (state.log.at(-1)?.id !== before) {
        told.push(click);
      }
    }
    const first = Array.from({ length: AD_CLICK_LOG_FIRST }, (_, index) => index + 1);
    const later = Array.from({ length: 20 }, (_, index) => index + 1).filter(
      (click) => click > AD_CLICK_LOG_FIRST && click % AD_CLICK_LOG_EVERY === 0,
    );
    expect(told).toEqual([...first, ...later]);
    expect(later.length).toBeGreaterThan(2);
    expect(told.length).toBeLessThan(12);
  });

  it("opens crates that are mostly junk, and buys more with gems", () => {
    const state = revealedState();
    state.flags.lootBoxes = true;
    state.loot.crates = 1000;
    for (let i = 0; i < 1000; i++) {
      applyCommand(state, { type: "openCrate" });
    }
    expect(canApply(state, { type: "openCrate" })).toBe(false);
    const junk = Object.values(state.loot.junk).reduce((sum, count) => sum + count, 0);
    expect(junk).toBeGreaterThan(500);
    expect(junk).toBeLessThan(900);
    // With this many crates, every common thing should have turned up.
    expect(Object.keys(state.loot.junk)).toHaveLength(
      LOOT.filter(({ rarity }) => rarity === "common").length,
    );
    expect(state.loot.lastDrop).not.toBeNull();

    state.loot.gems = CRATE_GEM_PRICE;
    expect(applyCommand(state, { type: "buyCrate" })).toBe(true);
    expect(state.loot).toMatchObject({ gems: 0, crates: 1 });
    state.loot.gems = CRATE_GEM_PRICE;
    state.loot.crates = CRATES_MAX;
    expect(canApply(state, { type: "buyCrate" })).toBe(false);
  });
});

describe("purchases", () => {
  it("has no id in two tables", () => {
    expect(ONE_OFFS_BY_ID.size + REPEATABLES_BY_ID.size).toBe(ONE_OFFS.length + REPEATABLES.length);
    expect(ONE_OFFS.filter(({ id }) => REPEATABLES_BY_ID.has(id))).toEqual([]);
  });

  it("buys a one-off once, sets its flag, and applies its effect", () => {
    const state = revealedState();
    state.resources.ideas = 100;
    const cost = ONE_OFFS_BY_ID.get("numberFormatting")?.cost.ideas;
    const command: Command = { type: "buyOneOff", id: "numberFormatting" };
    expect(applyCommand(state, command)).toBe(true);
    expect(state.resources.ideas).toBe(100 - (cost ?? 0));
    expect(hasFlag(state, "numberFormatting")).toBe(true);
    expect(derive(state).starsPerGame).toBeCloseTo(0.15);
    expect(applyCommand(state, command)).toBe(false);
  });

  it("can buy all research on a clean road, and all but the pledge on a dark one", () => {
    // The rest of the first list is what only a clean studio gets.
    const roads: readonly (readonly string[])[] = [
      [PLEDGE_ID, "communityGarden", "playerCouncil", "openLetter"],
      [...DARK_PATTERN_IDS, ...PLATFORM_DARK_PATTERN_IDS],
    ];
    for (const skip of roads) {
      const state = phase2State();
      state.owned = {};
      for (const id of ["code", "cash", "ideas", "data", "compute"] as const) {
        state.resources[id] = 1e12;
      }
      // The research of phase 3 is not for sale yet. recursion.test.ts and the bots buy that. And
      // one thing is only on the list in a run after a shipped game.
      const later = new Set([...RECURSION_RESEARCH, ...EXPANSIONS].map(({ id }) => id));
      later.add(GHOST_ID);
      const wanted = ONE_OFFS.filter(
        ({ id }) => !later.has(id) && !skip.some((skipped) => skipped === id),
      );
      // Some of it only shows up after other research, so go around until nothing more can be had.
      for (let round = 0; round < wanted.length; round++) {
        for (const { id } of wanted) {
          applyCommand(state, { type: "buyOneOff", id });
        }
      }
      expect(wanted.filter(({ id }) => state.owned[id] !== 1)).toEqual([]);
      for (const id of skip) {
        expect(canApply(state, { type: "buyOneOff", id })).toBe(false);
      }
    }
  });

  it("sells the greed slider, and there is no greed to set before that", () => {
    const state = revealedState();
    delete state.milestones.greedRevealed;
    state.owned.numberFormatting = 1;
    state.resources.ideas = 100;
    tick(state, 0.1);
    expect(reached(state, "greedRevealed")).toBe(false);
    expect(applyCommand(state, { type: "setGreed", value: 50 })).toBe(false);
    expect(state.greed).toBe(GREED_START);
    expect(applyCommand(state, { type: "buyOneOff", id: PRICE_TAGS_ID })).toBe(true);
    tick(state, 0.1);
    expect(reached(state, "greedRevealed")).toBe(true);
    expect(applyCommand(state, { type: "setGreed", value: 50 })).toBe(true);
  });

  it("ends phase 1 with the Engine", () => {
    const state = richState();
    state.crunch = true;
    expect(applyCommand(state, { type: "buyOneOff", id: "gameEngine" })).toBe(true);
    tick(state, 0.1);
    expect(state).toMatchObject({ phase: 2, crunch: false });
    expect(state.milestones.phase2).toBeCloseTo(0.1);
  });

  it("charges the same for five at once as for five in a row, apart from rounding", () => {
    const [bulk, single] = [revealedState(), revealedState()];
    for (const state of [bulk, single]) {
      state.resources.cash = 1000;
    }
    expect(applyCommand(bulk, { type: "buyRepeatable", id: "autoCoder", count: 5 })).toBe(true);
    for (let i = 0; i < 5; i++) {
      applyCommand(single, { type: "buyRepeatable", id: "autoCoder", count: 1 });
    }
    expect(bulk.owned).toEqual({ autoCoder: 5 });
    expect(single.owned).toEqual({ autoCoder: 5 });
    expect(Math.abs(bulk.resources.cash - single.resources.cash)).toBeLessThanOrEqual(5);

    tick(bulk, 1);
    expect(bulk.resources.code).toBeCloseTo(5);
  });

  it.each([0, -1, 1.5, Number.NaN])("refuses to buy %s of something", (count) => {
    const state = richState();
    expect(canApply(state, { type: "buyRepeatable", id: "autoCoder", count })).toBe(false);
  });
});
