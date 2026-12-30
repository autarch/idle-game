import { expect, it } from "vitest";
import {
  BOT_TIMEOUT,
  finalChoiceState,
  phase2State,
  phase3State,
  revealedState,
} from "../../tests/helpers";
import { applyCommand, type Command } from "./commands";
import { EVENTS_BY_ID } from "./content/events";
import type { GameState } from "./state";
import { STEP, tick } from "./tick";

const TICKS = 6000;

// Add new commands to this list as they are made, so that this keeps covering the whole sim. Each
// one is tried every `every` ticks.
const SCRIPT: { every: number; command: Command }[] = [
  { every: 1, command: { type: "writeCode" } },
  { every: 250, command: { type: "chooseKeepsake", id: "trick" } },
  { every: 300, command: { type: "shipGame" } },
  { every: 70, command: { type: "fixBug" } },
  { every: 200, command: { type: "postOnForum" } },
  { every: 500, command: { type: "buyRepeatable", id: "autoCoder", count: 1 } },
  { every: 400, command: { type: "buyRepeatable", id: "programmer", count: 2 } },
  { every: 900, command: { type: "buyRepeatable", id: "designer", count: 1 } },
  { every: 2500, command: { type: "fireStaff", id: "designer" } },
  { every: 2000, command: { type: "setCrunch", on: true } },
  { every: 3100, command: { type: "setCrunch", on: false } },
  { every: 1700, command: { type: "setGreed", value: 60 } },
  { every: 1000, command: { type: "buyOneOff", id: "numberFormatting" } },
  { every: 100, command: { type: "claimDailyBonus" } },
  { every: 250, command: { type: "dismissAd" } },
  { every: 170, command: { type: "clickAd" } },
  { every: 130, command: { type: "openCrate" } },
  { every: 700, command: { type: "buyCrate" } },
  { every: 2700, command: { type: "setAutoUpdates", on: true, share: 40 } },
  { every: 5300, command: { type: "setAutoUpdates", on: false } },
];

// The same for phase 2.
const PLATFORM_SCRIPT: typeof SCRIPT = [
  { every: 40, command: { type: "writeCode" } },
  { every: 50, command: { type: "shipBatch" } },
  { every: 1000, command: { type: "buyOneOff", id: "buildServer" } },
  { every: 300, command: { type: "buyRepeatable", id: "gpu", count: 1 } },
  { every: 450, command: { type: "buyRepeatable", id: "trainingRun", count: 1 } },
  {
    every: 1100,
    command: {
      type: "setAllocation",
      shares: { newGames: 5, liveOps: 2, engine: 2, bugFixing: 1 },
    },
  },
  { every: 1300, command: { type: "setThemeTarget", id: "swamps", on: false } },
  { every: 1700, command: { type: "setThemeTarget", id: "swamps", on: true } },
  { every: 1900, command: { type: "setAutomation", id: "hiring", on: false } },
  { every: 2300, command: { type: "setAutomation", id: "hiring", on: true } },
  { every: 900, command: { type: "buyGems" } },
  { every: 800, command: { type: "buyGemItem", id: "skipTheWait" } },
  { every: 4000, command: { type: "layOff", id: "designer" } },
  { every: 1500, command: { type: "setHiringFocus", focus: "designers" } },
  { every: 3700, command: { type: "setHiringFocus", focus: "programmers" } },
  { every: 600, command: { type: "setPitchAuto", on: false } },
  { every: 3100, command: { type: "setPitchAuto", on: true } },
];

// And for phase 3. The research is tried often, since most of it has to wait for something.
const RECURSION_SCRIPT: typeof SCRIPT = [
  { every: 30, command: { type: "writeCode" } },
  { every: 50, command: { type: "buyOneOff", id: "syntheticPlayers" } },
  { every: 60, command: { type: "buyOneOff", id: "emptyOffices" } },
  { every: 70, command: { type: "buyOneOff", id: "idleDetection" } },
  { every: 80, command: { type: "buyOneOff", id: "studioSimulator" } },
  { every: 90, command: { type: "buyOneOff", id: "studioPrestige" } },
  { every: 1100, command: { type: "setSplit", shares: { games: 3, players: 3, build: 1 } } },
  { every: 1700, command: { type: "setSplit", shares: { games: 2, players: 2, build: 1 } } },
  { every: 470, command: { type: "reengageIdlers" } },
  { every: 330, command: { type: "cullIdlers" } },
  { every: 2100, command: { type: "setIdlePolicy", policy: "cull" } },
  { every: 2900, command: { type: "setIdlePolicy", policy: "reengage" } },
  { every: 40, command: { type: "goDeeper" } },
  { every: 110, command: { type: "signCharter", index: 1 } },
  { every: 1300, command: { type: "signCharter", index: 0 } },
];

function playPhase3(seed: number) {
  const state = phase3State(seed);
  state.resources.data = 1e9;
  // Short walls, so that the script gets to the bottom of the stack and the messages in its time.
  return play(state, RECURSION_SCRIPT, (now, i) => {
    if (now.recursion.open && i % 300 === 0 && i > 1500) {
      now.resources.compute += 1e12;
      now.recursion.progress = 1;
    }
    if (i === 4000) {
      now.recursion.nextMessageAt = 0;
      now.recursion.below = 5;
      now.recursion.above = 5;
    }
    return i === 5990 ? [{ type: "letThemGo" }] : [];
  });
}

// The numbers of a game, without any of its words: no names, no log, no reviews, no headlines.
function rulesOf(state: GameState) {
  const {
    text: _text,
    usedNames: _names,
    log: _log,
    reviews,
    headlines,
    games,
    ad,
    ...rest
  } = state;
  return JSON.stringify({
    ...rest,
    games: games.map((game) => ({ ...game, name: "" })),
    reviews: reviews.map(({ id, time, stars }) => ({ id, time, stars })),
    headlines: headlines.map(({ id, time }) => ({ id, time })),
    ad: ad === null ? null : { ...ad, text: "", gameName: "", gameId: 0 },
    rivals: state.rivals.map((rival) => ({
      ...rival,
      name: "",
      boss: "",
      hit: rival.hit === null ? null : { ...rival.hit, name: "" },
    })),
    notifications: state.notifications.map((each) => ({ ...each, text: "" })),
    portfolio: { ...state.portfolio, recent: state.portfolio.recent.map(({ id }) => id) },
    loot: { ...state.loot, lastDrop: null },
    pitch: {
      ...state.pitch,
      offer:
        state.pitch.offer === null
          ? null
          : {
              ...state.pitch.offer,
              options: state.pitch.offer.options.map(({ kind, theme }) => ({ kind, theme })),
            },
    },
  });
}

function playPhase1(seed: number, words?: number) {
  const state = revealedState(seed);
  state.text.rng = words ?? state.text.rng;
  Object.assign(state.resources, { cash: 20_000, ideas: 100 });
  Object.assign(state.flags, { dailyBonus: true, interstitialAds: true, lootBoxes: true });
  state.loot.gems = 20;
  // The research for automatic updates is done, and the switch is still off.
  state.owned.autoUpdates = 1;
  // The card of a run after a shipped game is on the page.
  state.legacy.runs = 1;
  state.legacy.keepsakeOffer = ["team", "trick"];
  return play(state, SCRIPT, (now, i) => {
    const oldest = now.games.find((game) => !game.retired);
    return oldest !== undefined && i % 600 === 0 ? [{ type: "updateGame", id: oldest.id }] : [];
  });
}

function playPhase2(seed: number, words?: number) {
  const state = phase2State(seed);
  state.text.rng = words ?? state.text.rng;
  Object.assign(state.resources, { code: 5000, cash: 1e11, ideas: 100, data: 1e6, compute: 1e4 });
  Object.assign(state.flags, {
    newsTicker: true,
    pushNotifications: true,
    energy: true,
    gemShop: true,
  });
  for (const id of ["analytics", "productionBoard", "bugTracker", "liveOpsTeam", "hrDepartment"]) {
    state.owned[id] = 1;
  }
  for (const id of ["abTesting", "procurement", "dataCenter", "generator", "generatorDesign"]) {
    state.owned[id] = 1;
  }
  state.owned.designer = 3;
  Object.assign(state.milestones, { rivalsRevealed: 0, rivalSalesRevealed: 0, eventsBegin: 0 });
  return play(state, PLATFORM_SCRIPT, (now, i) => {
    const commands: Command[] = [];
    const hit = now.rivals.find((rival) => rival.hit !== null);
    if (hit !== undefined) {
      commands.push({ type: "cloneHit", id: hit.id });
    }
    const open = now.rivals.find(({ status }) => status === "open");
    // Early, because a studio this rich outgrows them all before the end.
    if (open !== undefined && i === 100) {
      commands.push({ type: "buyRival", id: open.id });
    }
    const def = now.event === null ? undefined : EVENTS_BY_ID.get(now.event.event);
    const choice = def?.choices.at(-1);
    if (choice !== undefined) {
      commands.push({ type: "answerEvent", choice: choice.id });
    }
    const { offer } = now.pitch;
    if (offer !== null) {
      // Other ideas for every second pitch, and then the last idea on the table.
      const redraw = !offer.redrawn && now.stats.pitchesTaken % 2 === 1;
      commands.push(
        redraw ? { type: "redrawPitch" } : { type: "answerPitch", index: offer.options.length - 1 },
      );
    }
    const [notification] = now.notifications;
    if (notification !== undefined && i % 300 === 0) {
      const type = i % 600 === 0 ? "openNotification" : "dismissNotification";
      commands.push({ type, id: notification.id });
    }
    return commands;
  });
}

function play(
  state: GameState,
  script: typeof SCRIPT,
  more: (state: GameState, i: number) => Command[],
) {
  const applied = new Set<Command["type"]>();
  for (let i = 0; i < TICKS; i++) {
    const due = script.filter(({ every }) => i % every === 0).map(({ command }) => command);
    for (const command of [...due, ...more(state, i)]) {
      if (applyCommand(state, command)) {
        applied.add(command.type);
      }
    }
    tick(state, STEP);
  }
  return { state, applied };
}

it("ends in the same state for the same seed and commands", { timeout: BOT_TIMEOUT }, () => {
  const { state, applied } = playPhase1(42);
  expect(JSON.stringify(playPhase1(42).state)).toBe(JSON.stringify(state));
  // Without this, the test could pass because every command was refused.
  const scripted = new Set<string>([...SCRIPT.map(({ command }) => command.type), "updateGame"]);
  expect([...applied].toSorted()).toEqual([...scripted].toSorted());
  expect(playPhase1(43).state.games).not.toEqual(state.games);
});

it("plays by the same numbers whatever the words are", { timeout: BOT_TIMEOUT }, () => {
  // The names, the reviews, and the lines of the log have a random stream of their own. A game
  // with other words in it has the same numbers, tick for tick.
  for (const play of [playPhase1, playPhase2]) {
    const [one, other] = [play(42).state, play(42, 987_654_321).state];
    expect(rulesOf(other)).toBe(rulesOf(one));
    expect(other.rng).toBe(one.rng);
    expect(other.text.rng).not.toBe(one.text.rng);
    expect(other.log.map(({ text }) => text)).not.toEqual(one.log.map(({ text }) => text));
  }
  const [one, other] = [playPhase1(42).state, playPhase1(42, 987_654_321).state];
  expect(other.games.map(({ name }) => name)).not.toEqual(one.games.map(({ name }) => name));
  expect(other.reviews.map(({ text }) => text)).not.toEqual(one.reviews.map(({ text }) => text));
  // The memory of the words stays small, however long the game goes on.
  for (const state of [one, playPhase2(42).state]) {
    for (const recent of Object.values(state.text.recent)) {
      expect(recent.length).toBeLessThanOrEqual(600);
    }
    expect(JSON.stringify(state.text).length).toBeLessThan(20_000);
  }
});

it("does the same in phase 3, and after it", { timeout: BOT_TIMEOUT }, () => {
  const { state, applied } = playPhase3(42);
  expect(JSON.stringify(playPhase3(42).state)).toBe(JSON.stringify(state));
  const scripted = new Set<string>([
    ...RECURSION_SCRIPT.map(({ command }) => command.type),
    "letThemGo",
  ]);
  expect([...applied].toSorted()).toEqual([...scripted].toSorted());
  expect(state.recursion.depth).toBeGreaterThan(4);
  expect(state.ending?.stage).toBe("servers");
  expect(playPhase3(43).state.recursion.layers).not.toEqual(state.recursion.layers);

  // Shipping the game gives the same new game for the same old one.
  const [one, two] = [finalChoiceState(42), finalChoiceState(42)];
  for (const each of [one, two]) {
    applyCommand(each, { type: "shipIt" });
    for (let i = 0; i < 600; i++) {
      applyCommand(each, { type: "writeCode" });
      tick(each, STEP);
    }
  }
  expect(JSON.stringify(two)).toBe(JSON.stringify(one));
  expect(one.legacy.runs).toBe(1);
});

it("does the same in phase 2", { timeout: BOT_TIMEOUT }, () => {
  const { state, applied } = playPhase2(42);
  expect(JSON.stringify(playPhase2(42).state)).toBe(JSON.stringify(state));
  const scripted = new Set<string>([
    ...PLATFORM_SCRIPT.map(({ command }) => command.type),
    "cloneHit",
    "buyRival",
    "answerEvent",
    "answerPitch",
    "redrawPitch",
    "openNotification",
    "dismissNotification",
  ]);
  expect([...applied].toSorted()).toEqual([...scripted].toSorted());
  expect(playPhase2(43).state.portfolio).not.toEqual(state.portfolio);
});
