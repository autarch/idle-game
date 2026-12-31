import { describe, expect, it } from "vitest";
import { BOT_TIMEOUT, finalChoiceState, recursionState, runFor } from "../../tests/helpers";
import { applyCommand, COMMAND_TYPES, type Command, canApply } from "./commands";
import { ACHIEVEMENTS } from "./content/achievements";
import {
  ENDING_STEPS_MOST,
  FINAL_STATS,
  LAST_WORD_SECONDS,
  LEGACY_GAMES_KEPT,
  LET_GO_HEADLINES,
  SHIPPED_ACHIEVEMENT,
  SHIPPED_TWICE_ACHIEVEMENT,
  STATS_SECONDS,
  STRIP_FIRST_SECONDS,
  STRIP_ORDER,
  STRIP_QUICK_SECONDS,
  STRIP_SECONDS,
  STRIP_STEPS,
  TITLE,
} from "./content/endings";
import { FLAGS, STORY_FLAGS } from "./content/flags";
import { GATES } from "./content/gates";
import { LEGACY_RUNS_COUNTED, LEGACY_SPEED_PER_RUN } from "./content/legacy";
import {
  AUTO_CLICKER_AGAIN_ID,
  AUTO_CLICKER_ID,
  AUTO_CLICKS_PER_SECOND,
  AUTO_CLICKS_PER_SECOND_AGAIN,
  FINAL_DEPTH,
  MESSAGE_GAP_MOST,
} from "./content/recursion";
import { ABOVE_MESSAGES, OLD_GAME_LINE } from "./content/stack";
import { derive, legacySpeed } from "./derived";
import { finalStats, gameTitle } from "./endings";
import { advance, applyOffline, presenceWhen } from "./offline";
import { computeRate } from "./platform";
import { timePlayed, timePlayedInAll } from "./played";
import { attention, attentionProgress } from "./rates";
import {
  autoClickRate,
  canShipIt,
  engagementRate,
  finalChoiceOpen,
  isOver,
  layerViews,
} from "./recursion";
import { deserialize, serialize } from "./save";
import {
  createInitialState,
  ENDING_STAGES,
  type EndingStage,
  type GameState,
  hasFlag,
  ownedCount,
  reached,
} from "./state";
import { fill } from "./text";
import { STEP, tick } from "./tick";

const LET_GO: Command = { type: "letThemGo" };
const SHIP: Command = { type: "shipIt" };
const AGAIN: Command = { type: "startAgain" };

// A studio at the last two buttons, with some of the page that research built still on it.
function atChoice(): GameState {
  const state = finalChoiceState();
  Object.assign(state.flags, { numberFormatting: true, color: true, darkMode: true, tabs: true });
  Object.assign(state.owned, { numberFormatting: 1, colorMonitor: 1 });
  state.achievements.helloWorld = 12;
  state.stats.clicks = 4321;
  return state;
}

// Lets them go, and watches all of it.
function letGo(state = atChoice()): GameState {
  applyCommand(state, LET_GO);
  runFor(state, 600);
  return state;
}

// Lets them go, and watches until the shutdown is at this stage.
function watchUntil(stage: EndingStage, state = atChoice()): GameState {
  applyCommand(state, LET_GO);
  for (let i = 0; i < 6000 && state.ending?.stage !== stage; i++) {
    tick(state, STEP);
  }
  return state;
}

// One command of every type. A type that is added to the game and not to this list is a type
// error here, and a test below fails too.
const ONE_OF_EACH: { [T in Command["type"]]: Extract<Command, { type: T }> } = {
  writeCode: { type: "writeCode" },
  shipGame: { type: "shipGame" },
  updateGame: { type: "updateGame", id: 1 },
  setAutoUpdates: { type: "setAutoUpdates", on: false },
  buyOneOff: { type: "buyOneOff", id: "compression" },
  buyRepeatable: { type: "buyRepeatable", id: "autoCoder", count: 1 },
  postOnForum: { type: "postOnForum" },
  fixBug: { type: "fixBug" },
  setGreed: { type: "setGreed", value: 50 },
  setCrunch: { type: "setCrunch", on: true },
  fireStaff: { type: "fireStaff", id: "programmer" },
  claimDailyBonus: { type: "claimDailyBonus" },
  dismissAd: { type: "dismissAd" },
  clickAd: { type: "clickAd" },
  openCrate: { type: "openCrate" },
  buyCrate: { type: "buyCrate" },
  shipBatch: { type: "shipBatch" },
  setAllocation: {
    type: "setAllocation",
    shares: { newGames: 1, liveOps: 0, engine: 0, bugFixing: 0 },
  },
  setThemeTarget: { type: "setThemeTarget", id: "cats", on: false },
  setAutomation: { type: "setAutomation", id: "greed", on: false },
  setHiringFocus: { type: "setHiringFocus", focus: "designers" },
  cloneHit: { type: "cloneHit", id: 1 },
  buyRival: { type: "buyRival", id: 1 },
  answerEvent: { type: "answerEvent", choice: "wait" },
  answerPitch: { type: "answerPitch", index: 0 },
  redrawPitch: { type: "redrawPitch" },
  setPitchAuto: { type: "setPitchAuto", on: true },
  layOff: { type: "layOff", id: "designer" },
  openNotification: { type: "openNotification", id: 1 },
  dismissNotification: { type: "dismissNotification", id: 1 },
  buyGems: { type: "buyGems" },
  buyGemItem: { type: "buyGemItem", id: "goldenHat" },
  setSplit: { type: "setSplit", shares: { games: 1, players: 1, build: 1 } },
  reengageIdlers: { type: "reengageIdlers" },
  cullIdlers: { type: "cullIdlers" },
  setIdlePolicy: { type: "setIdlePolicy", policy: "cull" },
  goDeeper: { type: "goDeeper" },
  signCharter: { type: "signCharter", index: 0 },
  chooseKeepsake: { type: "chooseKeepsake", id: "team" },
  shipIt: { type: "shipIt" },
  letThemGo: { type: "letThemGo" },
  startAgain: { type: "startAgain" },
};

describe("the final choice", () => {
  it("is not there before the last message, and not without the bots", () => {
    for (const state of [createInitialState(1), recursionState()]) {
      for (const command of [SHIP, LET_GO, AGAIN]) {
        expect(canApply(state, command)).toBe(false);
      }
    }
  });

  it("offers both buttons to a studio with prestige, and stays until one is pressed", {
    timeout: BOT_TIMEOUT,
  }, () => {
    const state = atChoice();
    expect(finalChoiceOpen(state) && canShipIt(state)).toBe(true);
    expect(canApply(state, AGAIN)).toBe(false);
    runFor(state, 3600, 1);
    applyOffline(state, 8 * 3600);
    expect(canApply(state, SHIP) && canApply(state, LET_GO)).toBe(true);
    // The stack keeps running behind the buttons.
    expect(engagementRate(state)).toBeGreaterThan(0);
  });

  it("waits in a tab that nobody looks at, and the stack below it runs on", () => {
    const state = atChoice();
    const cycles = state.stats.cyclesCaptured;
    advance(state, 1800, Infinity, presenceWhen(false));
    expect(finalChoiceOpen(state)).toBe(true);
    expect(state.ending).toBeNull();
    expect(state.stats.cyclesCaptured).toBeGreaterThan(cycles);
    expect(canApply(state, SHIP) && canApply(state, LET_GO)).toBe(true);
  });

  it("is still there after a save and a load", () => {
    const { state } = deserialize(serialize(atChoice(), 0));
    expect(canApply(state, SHIP) && canApply(state, LET_GO)).toBe(true);
  });
});

describe("old saves", () => {
  it("loads a save from before there was a phase 3", () => {
    const raw = JSON.parse(serialize(recursionState(), 0));
    for (const field of ["recursion", "legacy", "ending"]) {
      delete raw.state[field];
    }
    delete raw.state.stats.cyclesCaptured;
    const fresh = createInitialState(1);
    const { state } = deserialize(JSON.stringify(raw));
    expect(state).toMatchObject({ recursion: fresh.recursion, legacy: fresh.legacy, ending: null });
    expect(state.stats.cyclesCaptured).toBe(0);
    expect(state.phase).toBe(3);
    runFor(state, 5);
    expect(legacySpeed(state)).toBe(1);
  });

  // What a save looked like before the steps of the strip had lengths, before the idle ones made
  // the rest wary, and before a shipped run left its games behind.
  function olderSave(state: GameState): string {
    const raw = JSON.parse(serialize(state, 0));
    delete raw.state.ending?.nextAt;
    for (const field of ["wary", "beyond", "unseenDescents"]) {
      delete raw.state.recursion[field];
    }
    for (const field of ["games", "lastSeconds", "lastConduct"]) {
      delete raw.state.legacy[field];
    }
    return JSON.stringify(raw);
  }

  it("loads an older save from the final choice, and both buttons still work", () => {
    const { state } = deserialize(olderSave(atChoice()));
    // The layer out of sight keeps what it has now, and an older save knows nothing of it.
    const wanted = atChoice();
    wanted.recursion.beyond = 0;
    expect(state).toEqual(wanted);
    expect(canApply(state, SHIP)).toBe(true);
    expect(applyCommand(state, LET_GO)).toBe(true);
    runFor(state, 600);
    expect(isOver(state)).toBe(true);
  });

  it.each(ENDING_STAGES)(
    "loads an older save from the %s stage, and goes on from there",
    (stage) => {
      const saved = watchUntil(stage);
      runFor(saved, 1);
      const { state } = deserialize(olderSave(saved));
      expect(state.ending).toMatchObject({ stage, stageAt: saved.ending?.stageAt });
      expect(state.flags).toEqual(saved.flags);
      // Time away changes nothing, and neither does a tab that nobody looks at.
      state.flags.offlineProgress = true;
      applyOffline(state, 8 * 3600);
      delete state.flags.offlineProgress;
      advance(state, 600, Infinity, presenceWhen(false));
      expect(state.time).toBe(saved.time);
      const stages: EndingStage[] = [];
      for (let i = 0; i < 6000 && !isOver(state); i++) {
        tick(state, STEP);
        if (stages.at(-1) !== state.ending?.stage && state.ending !== null) {
          stages.push(state.ending.stage);
        }
      }
      expect(isOver(state)).toBe(true);
      expect(stages).toEqual(
        ENDING_STAGES.slice(ENDING_STAGES.indexOf(stage) + (stage === "over" ? 1 : 0)),
      );
      expect(Object.keys(state.flags)).toEqual(["cashDead"]);
      expect(state.time - saved.time).toBeLessThan(300);
    },
  );

  it.each([
    ["nothing in it", {}],
    ["a stage that does not exist", { startedAt: 5, stage: "sideways", stageAt: 5, step: 0 }],
    ["a list", []],
    ["a word", "over"],
    ["a number", 7],
  ])("takes a shutdown with %s for no shutdown, and the game runs", (_, ending) => {
    const before = watchUntil("stats");
    expect(hasFlag(before, "numberFormatting")).toBe(false);
    const raw = JSON.parse(serialize(before, 0));
    raw.state.ending = ending;
    const { state } = deserialize(JSON.stringify(raw));
    expect(state.ending).toBeNull();
    // The page is whole again, the clock runs, and the last two buttons are where they were.
    expect(hasFlag(state, "numberFormatting")).toBe(true);
    const { time } = state;
    runFor(state, 20);
    expect(state.time).toBeCloseTo(time + 20);
    expect(state.recursion.processes).toBeGreaterThan(0);
    expect(finalChoiceOpen(state)).toBe(true);
    expect(applyCommand(state, LET_GO)).toBe(true);
    runFor(state, 600);
    expect(isOver(state)).toBe(true);
  });

  it("keeps a shutdown with a real stage, and mends its times so that it can not hang", () => {
    const before = watchUntil("people");
    const raw = JSON.parse(serialize(before, 0));
    raw.state.ending = { stage: "strip", startedAt: "soon", stageAt: 1e12, step: -3, nextAt: 1e12 };
    const { state } = deserialize(JSON.stringify(raw));
    expect(state.ending).toMatchObject({ stage: "strip", stageAt: before.time, step: 0 });
    expect(state.ending?.startedAt).toBe(before.time);
    expect(state.ending?.nextAt).toBeLessThanOrEqual(before.time + STRIP_SECONDS);
    runFor(state, 200);
    expect(isOver(state)).toBe(true);

    raw.state.ending = { stage: "over" };
    const { state: over } = deserialize(JSON.stringify(raw));
    expect(isOver(over)).toBe(true);
    runFor(over, 60);
    expect(over.time).toBe(before.time);
    expect(canApply(over, AGAIN)).toBe(true);
  });

  it.each(ENDING_STAGES)("ends a shutdown at the %s stage whatever its counter says", (stage) => {
    const before = watchUntil(stage);
    for (const step of [1e12, 1e300, 77.5]) {
      const raw = JSON.parse(serialize(before, 0));
      raw.state.ending.step = step;
      const { state } = deserialize(JSON.stringify(raw));
      expect(state.ending?.step).toBeLessThanOrEqual(ENDING_STEPS_MOST);
      runFor(state, 300);
      expect(isOver(state)).toBe(true);
      expect(state.recursion.layers).toEqual([]);
      expect(Object.keys(state.flags)).toEqual(["cashDead"]);
    }
  });

  it("does not let a save put the next message years away", () => {
    const before = recursionState();
    before.recursion.depth = FINAL_DEPTH;
    for (const far of [1e12, "1e999"]) {
      const text = serialize(before, 0).replace(/"nextMessageAt":[^,}]+/, `"nextMessageAt":${far}`);
      expect(text).toContain(`"nextMessageAt":${far}`);
      const { state } = deserialize(text);
      expect(state.recursion.nextMessageAt).toBeLessThanOrEqual(state.time + MESSAGE_GAP_MOST);
    }
    // One that is on its way is left alone.
    before.recursion.nextMessageAt = before.time + 7;
    expect(deserialize(serialize(before, 0)).state.recursion.nextMessageAt).toBe(before.time + 7);
  });

  it("gives a shipped game its clicking button back when a damaged shutdown is thrown away", () => {
    const state = atChoice();
    applyCommand(state, SHIP);
    expect(state.flags.autoClicker).toBe(true);
    expect(ownedCount(state, AUTO_CLICKER_AGAIN_ID)).toBe(0);
    // The shutdown had taken the flag, and then the save lost track of the shutdown.
    delete state.flags.autoClicker;
    const raw = JSON.parse(serialize(state, 0));
    raw.state.ending = { stage: "nowhere" };
    const { state: mended } = deserialize(JSON.stringify(raw));
    expect(mended.ending).toBeNull();
    expect(mended.flags.autoClicker).toBe(true);
    // A first run has no such button until it is bought.
    const first = deserialize(serialize(createInitialState(1), 0)).state;
    expect(first.flags.autoClicker).toBeUndefined();
  });
});

describe("ship it", () => {
  it("starts a new game one layer down, and keeps only what it says it keeps", () => {
    const state = atChoice();
    const played = state.time;
    const same = state;
    expect(applyCommand(state, SHIP)).toBe(true);
    // The object is the same one, since the UI and the bots hold on to it.
    expect(state).toBe(same);

    const fresh = createInitialState(1);
    expect(state.legacy).toMatchObject({ runs: 1, seconds: played, released: 0 });
    expect(state.legacy).toMatchObject({ lastSeconds: played, lastConduct: "plain" });
    expect(state.legacy.achievements.toSorted()).toEqual(
      ["helloWorld", SHIPPED_ACHIEVEMENT, ...Object.keys(atChoice().achievements)]
        .filter((id, index, all) => all.indexOf(id) === index)
        .toSorted(),
    );
    expect(Object.keys(state.achievements).toSorted()).toEqual(
      state.legacy.achievements.toSorted(),
    );
    expect(state).toMatchObject({
      time: 0,
      phase: 1,
      ending: null,
      resources: fresh.resources,
      owned: {},
      milestones: {},
      recursion: fresh.recursion,
      stats: fresh.stats,
      games: [],
    });
    expect(state.flags).toEqual({ autoClicker: true });
    expect(state.log.at(-1)?.text).toContain(`${TITLE}: The Idle Game`);
    // The next game is not the same game again.
    expect(state.rng).not.toEqual(createInitialState(1).rng);
  });

  it("makes the title longer each time", () => {
    const state = atChoice();
    expect(gameTitle(state)).toBe("Idle Game Maker: The Idle Game");
    applyCommand(state, SHIP);
    expect(gameTitle(state)).toBe("Idle Game Maker: The Idle Game: The Idle Game");
    expect(gameTitle(state, 3)).toBe(`Idle Game Maker${": The Idle Game".repeat(4)}`);
  });

  it("makes the next run faster, up to a limit", () => {
    const state = atChoice();
    const before = derive(createInitialState(1));
    applyCommand(state, SHIP);
    const speed = 1 + LEGACY_SPEED_PER_RUN;
    expect(legacySpeed(state)).toBeCloseTo(speed);
    const after = derive(state);
    for (const key of ["codeMult", "cashMult", "ideasMult", "dataMult", "computeMult"] as const) {
      expect(after[key] / before[key]).toBeCloseTo(speed);
    }
    expect(after.expansionMult).toBeCloseTo(speed);
    state.legacy.runs = 500;
    expect(legacySpeed(state)).toBeCloseTo(1 + LEGACY_SPEED_PER_RUN * LEGACY_RUNS_COUNTED);
  });

  it("starts the next run with a button that clicks itself, and says so", () => {
    const state = atChoice();
    applyCommand(state, SHIP);
    runFor(state, 10);
    expect(reached(state, "newGamePlus")).toBe(true);
    expect(state.stats.autoClicks).toBeGreaterThanOrEqual(AUTO_CLICKS_PER_SECOND * 10 - 1);
    expect(state.resources.code).toBeGreaterThan(0);
    expect(state.stats.clicks).toBe(0);
    // Old achievements are not announced a second time.
    expect(state.log.map(({ text }) => text).join(" ")).not.toContain("Hello, world");
    expect(state.achievements.helloWorld).toBe(0);
  });

  it("clicks no faster after the third run, like everything else that a run leaves", () => {
    const state = createInitialState(1);
    expect(autoClickRate(state)).toBe(0);
    state.flags.autoClicker = true;
    const rates = [0, 1, 2, 3, 4, 50].map((runs) => {
      state.legacy.runs = runs;
      return autoClickRate(state);
    });
    const most = AUTO_CLICKS_PER_SECOND * LEGACY_RUNS_COUNTED;
    expect(rates).toEqual([
      AUTO_CLICKS_PER_SECOND,
      AUTO_CLICKS_PER_SECOND,
      2 * AUTO_CLICKS_PER_SECOND,
      most,
      most,
      most,
    ]);
    runFor(state, 10);
    expect(state.stats.autoClicks).toBeLessThanOrEqual(most * 10 + 1);
    expect(state.stats.autoClicks).toBeGreaterThanOrEqual(most * 10 - 1);
  });

  it("does not sell a later run the auto clicker that it already has", () => {
    const [first, later] = [recursionState(), recursionState()];
    later.legacy.runs = 1;
    later.flags.autoClicker = true;
    for (const state of [first, later]) {
      applyCommand(state, { type: "buyOneOff", id: "emptyOffices" });
    }
    const once: Command = { type: "buyOneOff", id: AUTO_CLICKER_ID };
    const twice: Command = { type: "buyOneOff", id: AUTO_CLICKER_AGAIN_ID };
    expect([canApply(first, once), canApply(first, twice)]).toEqual([true, false]);
    expect([canApply(later, once), canApply(later, twice)]).toEqual([false, true]);

    const before = [autoClickRate(later), derive(later).boredomMult];
    applyCommand(later, twice);
    applyCommand(first, once);
    // It does the same to the bots, and something else to the player's own button.
    expect(derive(later).boredomMult).toBe(derive(first).boredomMult);
    expect(derive(later).boredomMult).toBeLessThan(before[1] ?? 0);
    expect(autoClickRate(later)).toBe((before[0] ?? 0) + AUTO_CLICKS_PER_SECOND_AGAIN);
    tick(later, STEP);
    expect(reached(later, "autoClickerOn")).toBe(true);

    // A save from before there were two of them may own the first one in a later run. It keeps
    // it, and is not offered the second on top.
    const old = recursionState();
    old.legacy.runs = 1;
    old.owned[AUTO_CLICKER_ID] = 1;
    old.owned.emptyOffices = 1;
    expect(canApply(old, twice)).toBe(false);
    expect(derive(old).boredomMult).toBe(derive(first).boredomMult);
  });

  it("hands the next run the names of its games, and the stack down there starts with them", () => {
    const state = atChoice();
    const small = { id: 1, shippedAt: 0, size: 1, quality: 1 };
    state.games = [
      { ...state.games[0], ...small, name: "Idle Slugs", peakPlayers: 10 },
      { ...state.games[0], ...small, id: 2, name: "Sleeping Frogs Redux", peakPlayers: 900 },
    ] as GameState["games"];
    state.portfolio.recent = [
      { id: 3, time: 1, name: "Cat Tycoon 4", theme: "cats" },
      { id: 4, time: 2, name: "Idle Slugs", theme: "swamps" },
      { id: 5, time: 3, name: "Swamp Clicker", theme: "swamps" },
    ];
    applyCommand(state, SHIP);
    expect(state.legacy.games).toEqual([
      "Sleeping Frogs Redux",
      "Idle Slugs",
      "Swamp Clicker",
      "Cat Tycoon 4",
    ]);
    expect(state.legacy.games.length).toBeLessThanOrEqual(LEGACY_GAMES_KEPT);

    // The same thing later, in phase 3 of the next run.
    const next = recursionState();
    next.legacy = structuredClone(state.legacy);
    next.recursion.progress = 1;
    tick(next, STEP);
    applyCommand(next, { type: "buyOneOff", id: "studioSimulator" });
    tick(next, STEP);
    expect(layerViews(next)[0]?.game).toBe("Sleeping Frogs Redux");
    const text = next.log.map((line) => line.text).join(" ");
    expect(text).toContain(fill(OLD_GAME_LINE, { game: "Sleeping Frogs Redux" }));
    expect(text).toContain("somebody has just opened yours");
    expect(text).not.toContain("The button is clicking itself");
    next.recursion.progress = 1;
    next.resources.compute = 1e15;
    applyCommand(next, { type: "goDeeper" });
    expect(layerViews(next)[1]?.game).toBe("Idle Slugs");

    // A first run makes up its own names, and says what it always said.
    const first = recursionState();
    first.recursion.progress = 1;
    tick(first, STEP);
    applyCommand(first, { type: "buyOneOff", id: "studioSimulator" });
    tick(first, STEP);
    expect(first.log.map((line) => line.text).join(" ")).toContain("The button is clicking itself");
  });

  it("has the ones above remember the last run", () => {
    const report = (legacy: Partial<GameState["legacy"]>) => {
      const state = atChoice();
      Object.assign(state.legacy, legacy);
      Object.assign(state.recursion, { above: 0, choice: false, nextMessageAt: 0, messages: [] });
      runFor(state, 400, 1);
      expect(state.recursion.choice).toBe(true);
      expect(state.recursion.above).toBe(ABOVE_MESSAGES.length);
      return state.recursion.messages.map(({ text }) => text).join(" ");
    };
    const first = report({});
    expect(first).not.toContain("Last run");
    expect(first).not.toContain("again");
    const changed = report({ runs: 1, lastSeconds: 7260, lastConduct: "greedy" });
    expect(changed).toContain("run 2");
    expect(changed).toContain("Last run: 2h 1m.");
    expect(changed).toContain("Last run the segment was ideal.");
    expect(changed).toContain("invented prestige again");
    expect(report({ runs: 2, lastSeconds: 60, lastConduct: "plain" })).toContain(
      "Same segment as last run.",
    );
    // A save from a run that was shipped before any of this was kept.
    const old = report({ runs: 1 });
    expect(old).toContain("run 2");
    expect(old).not.toContain("Last run");
  });

  it("gives the second achievement for the second time, and keeps both through a save", () => {
    const state = atChoice();
    applyCommand(state, SHIP);
    const again = atChoice();
    again.legacy = structuredClone(state.legacy);
    applyCommand(again, SHIP);
    expect(again.legacy.runs).toBe(2);
    expect(again.legacy.achievements).toContain(SHIPPED_TWICE_ACHIEVEMENT);
    const { state: loaded } = deserialize(serialize(again, 0));
    expect(loaded.legacy).toEqual(again.legacy);
    expect(hasFlag(loaded, "autoClicker")).toBe(true);
    for (const id of [SHIPPED_ACHIEVEMENT, SHIPPED_TWICE_ACHIEVEMENT]) {
      expect(ACHIEVEMENTS.some((achievement) => achievement.id === id)).toBe(true);
    }
  });

  it("needs prestige", () => {
    const state = atChoice();
    delete state.flags.prestige;
    expect(applyCommand(state, SHIP)).toBe(false);
    expect(state.legacy.runs).toBe(0);
    expect(canApply(state, LET_GO)).toBe(true);
  });
});

describe("let them go", () => {
  it("stops the bots at once, and makes nothing from then on", () => {
    const state = atChoice();
    expect(applyCommand(state, LET_GO)).toBe(true);
    expect(state.ending).toMatchObject({ stage: "servers", startedAt: state.time });
    expect(engagementRate(state)).toBe(0);
    expect(computeRate(state)).toBe(0);
    for (const command of [SHIP, LET_GO, AGAIN, { type: "goDeeper" }, { type: "cullIdlers" }]) {
      expect(canApply(state, command as Command)).toBe(false);
    }
    const { compute } = state.resources;
    const cycles = state.stats.cyclesCaptured;
    runFor(state, 20);
    expect(state.resources.compute).toBe(compute);
    expect(state.stats.cyclesCaptured).toBe(cycles);
    expect(reached(state, "letGo")).toBe(true);
    expect(state.achievements.outside).toBeDefined();
  });

  it("has a command of every type to try", () => {
    expect(Object.keys(ONE_OF_EACH).toSorted()).toEqual([...COMMAND_TYPES].toSorted());
    for (const [type, command] of Object.entries(ONE_OF_EACH)) {
      expect(command.type).toBe(type);
    }
  });

  it.each(ENDING_STAGES)("refuses every command while the stage is %s", (stage) => {
    const state = watchUntil(stage);
    // Everything that could be bought, a game to update, staff to fire, and idlers to end.
    for (const id of ["code", "cash", "ideas", "data", "compute"] as const) {
      state.resources[id] = 1e30;
    }
    Object.assign(state.owned, { programmer: 5, designer: 5 });
    state.recursion.idlers = 1e6;
    state.loot.crates = 3;
    const before = structuredClone(state);
    for (const command of Object.values(ONE_OF_EACH)) {
      const allowed = stage === "over" && command.type === "startAgain";
      expect([command.type, canApply(state, command)]).toEqual([command.type, allowed]);
      if (!allowed) {
        expect(applyCommand(state, command)).toBe(false);
      }
    }
    expect(state).toEqual(before);
  });

  it("refuses what worked a moment before, and does not put a part of the page back", () => {
    const state = atChoice();
    state.resources.compute = 1e30;
    state.resources.code = 1e30;
    state.resources.cash = 1e30;
    Object.assign(state.owned, { frameSkip: 1, programmer: 3 });
    const tried: Command[] = [
      { type: "writeCode" },
      { type: "postOnForum" },
      { type: "setGreed", value: 50 },
      { type: "buyOneOff", id: "compression" },
      { type: "buyRepeatable", id: "autoCoder", count: 1 },
      { type: "setSplit", shares: { games: 1, players: 1, build: 1 } },
    ];
    expect(tried.filter((command) => !canApply(state, command))).toEqual([]);
    watchUntil("stats", state);
    expect(hasFlag(state, "compression")).toBe(false);
    const numbers = JSON.stringify(finalStats(state));
    for (const command of tried) {
      expect(applyCommand(state, command)).toBe(false);
    }
    expect(hasFlag(state, "compression")).toBe(false);
    expect(JSON.stringify(finalStats(state))).toBe(numbers);
  });

  it("goes through every stage in order, in a few minutes", () => {
    const state = atChoice();
    applyCommand(state, LET_GO);
    const stages: EndingStage[] = [];
    const attentionAt: Partial<Record<EndingStage, number>> = {};
    for (let i = 0; i < 6000 && !isOver(state); i++) {
      tick(state, STEP);
      const stage = state.ending?.stage ?? "over";
      if (stages.at(-1) !== stage) {
        stages.push(stage);
        attentionAt[stage] = attention(state);
      }
    }
    expect(stages).toEqual(["servers", "people", "strip", "stats", "over"]);
    const seconds = state.time - (state.ending?.startedAt ?? 0);
    expect(seconds).toBeGreaterThan(120);
    expect(seconds).toBeLessThan(300);
    expect(attentionAt.people).toBeGreaterThan(0.9);
    expect(attentionAt.strip).toBe(0);
    for (const id of ["letGo", "peopleOut", "stripStarted", "theEnd"] as const) {
      expect(reached(state, id)).toBe(true);
    }
  });

  it("turns the stack off from the bottom up, and then the processes", () => {
    const state = atChoice();
    applyCommand(state, LET_GO);
    const depths: number[] = [];
    while (state.ending?.stage === "servers") {
      tick(state, STEP);
      depths.push(state.recursion.layers.length);
    }
    expect(depths).toEqual(depths.toSorted((a, b) => b - a));
    expect(new Set(depths).size).toBe(9);
    expect(state.recursion).toMatchObject({ layers: [], processes: 0, idlers: 0, depth: 9 });
    const text = state.log.map((line) => line.text).join(" ");
    expect(text).toContain("stops, at depth 9");
    expect(text).toContain("stops, at depth 2");
    expect(text).toContain("The last process");
  });

  it("runs the attention meter back to zero while the headlines show people going outside", () => {
    const state = atChoice();
    applyCommand(state, LET_GO);
    while (state.ending?.stage === "servers") {
      tick(state, STEP);
    }
    const seen: number[] = [];
    while (state.ending?.stage === "people") {
      seen.push(attentionProgress(state));
      tick(state, STEP);
    }
    expect(seen[0]).toBeCloseTo(1, 1);
    expect(seen.at(-1)).toBeLessThan(0.02);
    expect(seen).toEqual(seen.toSorted((a, b) => b - a));
    expect(attentionProgress(state)).toBe(0);
    // The Generator has news of its own in between, about what it hands over.
    const shown = state.headlines
      .map(({ text }) => text)
      .filter((text) => !GATES.some((gate) => gate.handOverHeadline === text));
    expect(shown.slice(-6)).toEqual(LET_GO_HEADLINES.slice(-6));
  });

  it("reads the headlines out in the log for a studio that never built the ticker", () => {
    const state = atChoice();
    delete state.flags.newsTicker;
    letGo(state);
    const text = state.log.map((line) => line.text).join(" ");
    expect(text).toContain(LET_GO_HEADLINES[0]);
  });

  it("takes the page apart step by step, in order, and leaves only the story", () => {
    const state = watchUntil("strip");
    const had = STRIP_ORDER.filter((flag) => hasFlag(state, flag));
    expect(had.length).toBeGreaterThan(6);
    const gone: string[] = [];
    while (state.ending?.stage === "strip") {
      const before = STRIP_ORDER.filter((flag) => hasFlag(state, flag));
      tick(state, STEP);
      gone.push(...before.filter((flag) => !hasFlag(state, flag)));
    }
    expect(gone).toEqual(had);
    expect(Object.keys(state.flags)).toEqual(["cashDead"]);
  });

  it("gives a step that shows time to be seen, and hurries through the ones that do not", () => {
    const state = atChoice();
    for (const flag of STRIP_ORDER) {
      state.flags[flag] = true;
    }
    watchUntil("strip", state);
    const from = state.time;
    // When each step went, and whether the page looked different after it.
    const steps: { at: number; seen: boolean; flags: number }[] = [];
    while (state.ending?.stage === "strip") {
      const before = STRIP_ORDER.filter((flag) => hasFlag(state, flag));
      tick(state, STEP);
      const lost = before.filter((flag) => !hasFlag(state, flag));
      const step = STRIP_STEPS.find(({ flags }) => flags.includes(lost[0] ?? "cashDead"));
      if (step !== undefined) {
        // A step takes all of its flags at once, and no tick takes two steps.
        expect(lost).toEqual(step.flags);
        steps.push({ at: state.time, seen: step.seen, flags: lost.length });
      }
    }
    expect(steps).toHaveLength(STRIP_STEPS.length);
    expect(steps[0]?.at).toBeCloseTo(from + STRIP_FIRST_SECONDS, 0);
    for (const [index, step] of steps.entries()) {
      const next = steps[index + 1];
      if (next !== undefined) {
        const wait = step.seen ? STRIP_SECONDS : STRIP_QUICK_SECONDS;
        expect(next.at - step.at).toBeGreaterThan(wait - 0.15);
        expect(next.at - step.at).toBeLessThan(wait + 0.15);
      }
    }
    // With every flag there is, which no player can have, it is about a minute. It was 105 s.
    expect(state.time - from).toBeLessThan(70);
    // Never more than a few seconds in which no part of the page goes. The longest such stretch
    // has the tricks and the comforts in it, and each of those puts a line in the log.
    const shown = steps.filter(({ seen }) => seen).map(({ at }) => at);
    const gaps = shown.slice(1).map((at, index) => at - (shown[index] ?? 0));
    expect(Math.max(...gaps)).toBeLessThan(STRIP_SECONDS + 3 * STRIP_QUICK_SECONDS + 0.5);
    // The tricks go together, with one line in the log for all of them.
    expect(Math.max(...steps.map(({ flags }) => flags))).toBeGreaterThanOrEqual(8);
    const text = state.log.map((line) => line.text).join(" ");
    for (const { log } of STRIP_STEPS) {
      expect(text).toContain(log ?? "");
    }
  });

  it("takes no time over a step that the player has nothing of", () => {
    const state = atChoice();
    state.flags = { cashDead: true, color: true, numberFormatting: true };
    watchUntil("strip", state);
    const from = state.time;
    while (state.ending?.stage === "strip") {
      tick(state, STEP);
    }
    expect(state.time - from).toBeCloseTo(STRIP_FIRST_SECONDS + 2 * STRIP_SECONDS, 0);
    expect(state.log.map((line) => line.text).join(" ")).not.toContain("The tricks go first");
  });

  it("has every flag that research can set in the order to strip, once", () => {
    const story: readonly string[] = STORY_FLAGS;
    expect([...STRIP_ORDER].toSorted()).toEqual(
      FLAGS.filter((flag) => !story.includes(flag)).toSorted(),
    );
    expect(STRIP_ORDER.at(-1)).toBe("numberFormatting");
    expect(new Set(STRIP_ORDER).size).toBe(STRIP_ORDER.length);
    expect(STRIP_STEPS.every(({ flags }) => flags.length > 0)).toBe(true);
  });

  it("shows the final numbers, and they are the real ones", () => {
    const state = letGo();
    const stats = finalStats(state);
    // A first run has no row for all runs. It would say the same as the row for this one.
    expect(stats.map(({ id }) => id)).toEqual(
      FINAL_STATS.map(({ id }) => id).filter((id) => id !== "allTime"),
    );
    const byId = Object.fromEntries(stats.map(({ id, value }) => [id, value]));
    expect(byId).toMatchObject({ clicks: 4321, depth: 9, runs: 0, revenue: 0 });
    expect(stats.every(({ value }) => Number.isFinite(value) && value >= 0)).toBe(true);
    expect(stats.every(({ label }) => label !== "")).toBe(true);
  });

  it("stops the clock when the player lets them go, and not a second later", () => {
    const state = atChoice();
    state.stats.offlineSeconds = 5;
    const pressed = state.time;
    applyCommand(state, LET_GO);
    const numbers = () => JSON.stringify(finalStats(state));
    const first = numbers();
    for (const stage of ["people", "strip", "stats", "over"] as const) {
      while (state.ending?.stage !== stage) {
        tick(state, STEP);
      }
      runFor(state, 2);
      expect(numbers()).toBe(first);
    }
    expect(state.time).toBeGreaterThan(pressed + 100);
    expect(timePlayed(state)).toBe(pressed - 5);
    expect(finalStats(state)[0]).toMatchObject({ id: "time", value: pressed - 5 });
    // The ones above read the same clock.
    expect(state.recursion.messages.at(-1)?.text).toContain("Session length: 0m");
  });

  it("says which number is for all runs, and has it only when there was more than one", () => {
    const state = atChoice();
    Object.assign(state.legacy, { runs: 2, seconds: 7200 });
    letGo(state);
    const stats = finalStats(state);
    expect(stats.map(({ id }) => id)).toEqual(FINAL_STATS.map(({ id }) => id));
    const [time, all] = [stats.find(({ id }) => id === "time"), stats.at(-2)];
    expect(all).toMatchObject({ id: "allTime", label: "Time played, all runs", kind: "time" });
    expect(all?.value).toBe(7200 + (time?.value ?? Number.NaN));
    expect(all?.value).toBe(timePlayedInAll(state));
    expect(stats.at(-1)?.id).toBe("revenue");
  });

  it("gives the last screen time: the numbers, a pause, and the last word alone", () => {
    const state = watchUntil("stats");
    const from = state.time;
    const said = () => state.recursion.messages.at(-1)?.text.includes("has gone idle") === true;
    let wordAt = Number.NaN;
    while (state.ending?.stage === "stats") {
      tick(state, STEP);
      if (Number.isNaN(wordAt) && said()) {
        wordAt = state.time - from;
      }
    }
    expect(wordAt).toBeCloseTo(LAST_WORD_SECONDS, 0);
    expect(state.time - from).toBeCloseTo(STATS_SECONDS, 0);
    // The screen puts the last word at 60% of the stage, or here, whichever is later. They are
    // the same moment, so that the word is on the page as soon as it is in the log.
    expect(LAST_WORD_SECONDS).toBeCloseTo(STATS_SECONDS * 0.6);
    // About a second for each row, and about ten seconds for the last word by itself.
    const rows = finalStats(state).length;
    expect((LAST_WORD_SECONDS * 0.85) / rows).toBeGreaterThan(0.9);
    expect(STATS_SECONDS - LAST_WORD_SECONDS).toBeGreaterThanOrEqual(10);
  });

  it("hands out no achievement for what the shutdown takes away", () => {
    const state = atChoice();
    tick(state, STEP);
    const before = Object.keys(state.achievements);
    letGo(state);
    expect(Object.keys(state.achievements).filter((id) => !before.includes(id))).toEqual([
      "outside",
    ]);
  });

  it("ends with one more line from above, about what the player did with idlers", () => {
    const last = (change: (state: GameState) => void) => {
      const state = atChoice();
      change(state);
      letGo(state);
      const text = state.recursion.messages.at(-1)?.text ?? "";
      expect(state.recursion.messages.at(-1)?.from).toBe("above");
      expect(state.log.at(-2)?.text).toContain(text);
      expect(text).toContain("has gone idle. Session length:");
      return text;
    };
    const none = last(() => {});
    const ended = last((state) => {
      state.stats.timesCulled = 3;
    });
    const back = last((state) => {
      state.stats.timesReengaged = 3;
    });
    const both = last((state) => {
      state.stats.timesReengaged = 3;
      state.stats.timesCulled = 3;
    });
    expect(ended).toContain("We will leave them be");
    expect(back).toContain("one button out");
    expect(none).toContain("Neither have we");
    expect(both).toBe(none);
  });

  it("waits for the player at every step", () => {
    const state = atChoice();
    applyCommand(state, LET_GO);
    runFor(state, 10);
    const before = structuredClone(state);
    runFor(state, 3600, 1, "staff");
    runFor(state, 3600, 1, "nobody");
    state.flags.offlineProgress = true;
    before.flags.offlineProgress = true;
    applyOffline(state, 8 * 3600);
    expect(state).toEqual(before);
    tick(state, STEP);
    expect(state.time).toBeGreaterThan(before.time);
  });

  it("goes on after a save and a load in the middle, and does not put the page back", () => {
    const state = atChoice();
    applyCommand(state, LET_GO);
    while (state.ending?.stage !== "strip" || hasFlag(state, "darkMode")) {
      tick(state, STEP);
    }
    const { state: loaded } = deserialize(serialize(state, 0));
    expect(loaded).toEqual(state);
    // The research is still owned, but its flag is gone and stays gone.
    expect(loaded.owned.numberFormatting).toBe(1);
    expect(hasFlag(loaded, "darkMode")).toBe(false);
    runFor(loaded, 300);
    expect(isOver(loaded)).toBe(true);
    expect(Object.keys(loaded.flags)).toEqual(["cashDead"]);
  });
});

describe("after the end", () => {
  it("does not move again, whatever happens", () => {
    const state = letGo();
    expect(isOver(state)).toBe(true);
    expect(state.log.at(-1)?.text).toContain("one button left");
    const before = structuredClone(state);
    runFor(state, 3600, 1);
    runFor(state, 3600, 1, "staff");
    state.flags.offlineProgress = true;
    applyOffline(state, 8 * 3600);
    delete state.flags.offlineProgress;
    const commands: Command[] = [
      { type: "writeCode" },
      SHIP,
      LET_GO,
      { type: "goDeeper" },
      { type: "cullIdlers" },
      { type: "reengageIdlers" },
      { type: "setSplit", shares: { games: 1, players: 1, build: 1 } },
    ];
    for (const command of commands.slice(1)) {
      expect(applyCommand(state, command)).toBe(false);
    }
    expect(state).toEqual(before);
    expect(engagementRate(state)).toBe(0);
    expect(computeRate(state)).toBe(0);
  });

  it("stays over through a save, a load, and time away", () => {
    const state = letGo();
    const { state: loaded } = deserialize(serialize(state, 0));
    expect(loaded).toEqual(state);
    expect(isOver(loaded)).toBe(true);
    applyOffline(loaded, 8 * 3600);
    runFor(loaded, 600);
    expect(loaded).toEqual(state);
    expect(Object.keys(loaded.flags)).toEqual(["cashDead"]);
  });

  it("lets the player start again, with the achievements and nothing else", () => {
    const state = letGo();
    state.legacy.runs = 2;
    expect(applyCommand(state, AGAIN)).toBe(true);
    const fresh = createInitialState(1);
    expect(state.legacy).toMatchObject({ runs: 0, seconds: 0, released: 1 });
    expect(state.legacy.achievements).toContain("outside");
    expect(state.legacy.achievements).toContain("helloWorld");
    expect(state).toMatchObject({ time: 0, phase: 1, ending: null, flags: {}, stats: fresh.stats });
    expect(legacySpeed(state)).toBe(1);
    expect(gameTitle(state)).toBe("Idle Game Maker: The Idle Game");
    runFor(state, 1);
    expect(reached(state, "afterTheQuiet")).toBe(true);
    expect(reached(state, "newGamePlus")).toBe(false);
    expect(applyCommand(state, { type: "writeCode" })).toBe(true);
  });

  it("says that it is loud outside once, and not again in every run that is shipped after it", () => {
    const state = atChoice();
    state.legacy.released = 1;
    applyCommand(state, SHIP);
    expect(state.legacy).toMatchObject({ runs: 1, released: 1 });
    runFor(state, 1);
    expect(reached(state, "afterTheQuiet")).toBe(false);
    expect(reached(state, "newGamePlus")).toBe(true);
  });
});
