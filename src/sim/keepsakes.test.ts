import { describe, expect, it } from "vitest";
import { BOT_TIMEOUT, finalChoiceState, runFor } from "../../tests/helpers";
import { applyCommand, type Command, canApply } from "./commands";
import { KEEPSAKE_IDS, type KeepsakeId, PLEDGE_ID, PRICE_TAGS_ID } from "./content/ids";
import {
  KEEPSAKE_NONE_LINE,
  KEEPSAKE_OPTIONS,
  KEEPSAKES,
  TEAM_BILL_LINE,
  TEAM_GRUDGE,
  TEAM_PAID_SECONDS,
  TEAM_SIZE,
} from "./content/keepsakes";
import { MILESTONES } from "./content/milestones";
import { GHOST_ID, RESEARCH, researchCount } from "./content/research";
import { ABOVE_MESSAGES } from "./content/stack";
import { STAFF_BY_ID } from "./content/staff";
import { derive } from "./derived";
import { ghostInfo } from "./ghost";
import { coveredSalary, keepsakeInfo, keepsakesAfter } from "./keepsakes";
import { applyOffline } from "./offline";
import { timePlayed } from "./played";
import { canBuyOneOff } from "./purchases";
import { codeRate, payrollInfo } from "./rates";
import { deserialize, serialize } from "./save";
import { createInitialState, type GameState, hasFlag, reached } from "./state";
import { STEP, tick } from "./tick";

const SHIP: Command = { type: "shipIt" };
const keep = (id: KeepsakeId): Command => ({ type: "chooseKeepsake", id });

// The first moment of the run after a shipped game. `kept` is what the player had in runs before.
function shipped(before: KeepsakeId[] = []): GameState {
  const state = finalChoiceState();
  state.legacy.kept = before;
  if (!applyCommand(state, SHIP)) {
    throw new Error("could not ship it");
  }
  return state;
}

// The same, with this keepsake picked.
function kept(id: KeepsakeId): GameState {
  const state = shipped();
  if (!applyCommand(state, keep(id))) {
    throw new Error(`could not keep ${id}`);
  }
  return state;
}

const SALARY = STAFF_BY_ID.get("programmer")?.salaryPerSecond ?? 0;

describe("the card", () => {
  it("is on the new page after a shipped game, and nowhere else", () => {
    const fresh = createInitialState(1);
    expect(keepsakeInfo(fresh)).toMatchObject({ open: false, options: [], taken: null });
    expect(canApply(fresh, keep("team"))).toBe(false);
    expect(keepsakeInfo(finalChoiceState()).open).toBe(false);

    const state = shipped();
    const info = keepsakeInfo(state);
    expect(info.open).toBe(true);
    expect(info.options.map(({ id }) => id)).toEqual(KEEPSAKE_IDS.slice(0, KEEPSAKE_OPTIONS));
    expect(info.taken).toBeNull();
    expect(info.title.length).toBeGreaterThan(0);
    expect(info.prompt.length).toBeGreaterThan(0);
    for (const { id, name, description, effects } of info.options) {
      expect(name).toBe(KEEPSAKES[id].name);
      expect(description.length).toBeGreaterThan(20);
      expect(effects.length).toBeGreaterThanOrEqual(3);
    }
    // The page is as plain as it was the first time. Nothing is handed out before the pick.
    expect(state.owned).toEqual({});
    expect(state.flags).toEqual({ autoClicker: true });
  });

  it("is not there after the quiet ending", () => {
    const state = finalChoiceState();
    state.legacy.kept = ["team"];
    state.legacy.keepsake = "team";
    applyCommand(state, { type: "letThemGo" });
    runFor(state, 600);
    expect(applyCommand(state, { type: "startAgain" })).toBe(true);
    expect(state.legacy).toMatchObject({ keepsake: "", keepsakeOffer: [], kept: [] });
    expect(state.legacy.lastMilestones).toEqual({});
    expect(keepsakeInfo(state).open).toBe(false);
    expect(canApply(state, keep("prices"))).toBe(false);
  });

  it("takes one pick, and only of what is on it", () => {
    const state = shipped(["team"]);
    expect(state.legacy.keepsakeOffer).toEqual(["prices", "trick"]);
    expect(canApply(state, keep("team"))).toBe(false);
    for (const id of ["nothing", "", null, 5, undefined, {}]) {
      expect(canApply(state, { type: "chooseKeepsake", id } as unknown as Command)).toBe(false);
    }
    expect(applyCommand(state, keep("prices"))).toBe(true);
    expect(state.legacy).toMatchObject({ keepsake: "prices", keepsakeOffer: [] });
    expect(state.legacy.kept).toEqual(["team", "prices"]);
    for (const id of KEEPSAKE_IDS) {
      expect(applyCommand(state, keep(id))).toBe(false);
    }
    expect(keepsakeInfo(state)).toMatchObject({ open: false, options: [] });
    expect(keepsakeInfo(state).taken).toMatchObject({ id: "prices" });
  });

  it("offers what the player has not had yet, and starts over when no choice is left", () => {
    expect(keepsakesAfter([])).toEqual({ keepsakeOffer: ["team", "prices", "trick"], kept: [] });
    expect(keepsakesAfter(["prices"])).toEqual({
      keepsakeOffer: ["team", "trick"],
      kept: ["prices"],
    });
    // One left is no choice.
    expect(keepsakesAfter(["prices", "team"])).toEqual({
      keepsakeOffer: ["team", "prices", "trick"],
      kept: [],
    });
    // Through real runs: the second run has three, the third has two.
    const state = shipped();
    expect(state.legacy.keepsakeOffer).toHaveLength(3);
    applyCommand(state, keep("trick"));
    const { legacy } = state;
    const again = finalChoiceState();
    again.legacy = structuredClone(legacy);
    applyCommand(again, SHIP);
    expect(again.legacy).toMatchObject({ runs: 2, keepsake: "", kept: ["trick"] });
    expect(again.legacy.keepsakeOffer).toEqual(["team", "prices"]);
    // A player who kept nothing is offered the same ones again.
    const light = finalChoiceState();
    light.legacy = { ...structuredClone(legacy), keepsake: "", kept: [] };
    applyCommand(light, SHIP);
    expect(light.legacy.keepsakeOffer).toHaveLength(3);
  });

  it("goes away when the first game ships, and says so once", () => {
    const state = shipped();
    runFor(state, 5);
    expect(keepsakeInfo(state).open).toBe(true);
    state.resources.code = 1e6;
    expect(applyCommand(state, { type: "shipGame" })).toBe(true);
    tick(state, STEP);
    expect(keepsakeInfo(state)).toMatchObject({ open: false, taken: null });
    expect(state.legacy).toMatchObject({ keepsake: "", keepsakeOffer: [], kept: [] });
    expect(state.log.filter(({ text }) => text === KEEPSAKE_NONE_LINE)).toHaveLength(1);
    expect(applyCommand(state, keep("team"))).toBe(false);
    runFor(state, 5);
    expect(state.log.filter(({ text }) => text === KEEPSAKE_NONE_LINE)).toHaveLength(1);
    expect(state.owned.programmer ?? 0).toBe(0);
  });

  it("gives a late pick what an early one got, only later", () => {
    const reading = 60;
    for (const id of KEEPSAKE_IDS) {
      const [early, late] = [shipped(), shipped()];
      applyCommand(early, keep(id));
      runFor(late, reading, 1);
      applyCommand(late, keep(id));
      expect(late.legacy.keptAt).toBeCloseTo(reading, 6);
      expect(late.owned).toEqual(early.owned);
      expect(late.flags).toEqual(early.flags);
      expect(late.grudge).toBe(early.grudge);
      expect(coveredSalary(late)).toBe(coveredSalary(early));
      // The same span of time after each pick.
      const written = late.stats.codeWritten;
      runFor(early, TEAM_PAID_SECONDS - 5, 1);
      runFor(late, TEAM_PAID_SECONDS - 5, 1);
      expect(late.stats.codeWritten - written).toBeCloseTo(early.stats.codeWritten, 3);
      expect(coveredSalary(late)).toBe(coveredSalary(early));
      expect(reached(late, "teamBill")).toBe(false);
      runFor(early, 10, 1);
      runFor(late, 10, 1);
      expect(coveredSalary(late)).toBe(0);
      expect(reached(late, "teamBill")).toBe(id === "team");
      expect(reached(early, "teamBill")).toBe(id === "team");
      expect(late.grudge).toBeCloseTo(early.grudge, 6);
    }
    // The team is paid for from the pick on, not from the start of the run.
    const late = shipped();
    runFor(late, TEAM_PAID_SECONDS + 30, 1);
    applyCommand(late, keep("team"));
    tick(late, STEP);
    expect(coveredSalary(late)).toBeGreaterThan(0);
    expect(reached(late, "teamBill")).toBe(false);
    expect(late.log.some(({ text }) => text === TEAM_BILL_LINE)).toBe(false);
  });

  it("is not there in a first run, whatever a damaged save says", () => {
    const state = createInitialState(1);
    state.legacy.keepsakeOffer = ["team"];
    expect(canApply(state, keep("team"))).toBe(false);
    expect(keepsakeInfo(state).open).toBe(false);
  });

  it("can't be picked from in the moment after the first game shipped", () => {
    const state = shipped();
    state.resources.code = 1e6;
    expect(applyCommand(state, { type: "shipGame" })).toBe(true);
    // No tick yet, so the card is still there. It takes no pick.
    expect(state.legacy.keepsakeOffer).toHaveLength(3);
    for (const id of KEEPSAKE_IDS) {
      expect(canApply(state, keep(id))).toBe(false);
    }
  });

  // Eight hours of ticks. That is under a second alone, and over the usual limit when the whole
  // suite runs and the bots have every core.
  it("stays through a save, a load, and time away", { timeout: BOT_TIMEOUT }, () => {
    const open = shipped(["prices"]);
    const loaded = deserialize(serialize(open, 0)).state;
    expect(loaded.legacy).toEqual(open.legacy);
    loaded.flags.offlineProgress = true;
    applyOffline(loaded, 8 * 3600);
    expect(keepsakeInfo(loaded).options.map(({ id }) => id)).toEqual(["team", "trick"]);
    expect(applyCommand(loaded, keep("trick"))).toBe(true);
  });
});

describe("a keepsake", () => {
  it.each(KEEPSAKE_IDS)("%s: does what it does once, and a save keeps it", (id) => {
    const state = kept(id);
    const def = KEEPSAKES[id];
    for (const research of def.research) {
      expect(state.owned[research]).toBe(1);
    }
    expect(researchCount(state)).toBe(def.research.length);
    expect(state.grudge).toBe(def.grudge);
    expect(state.log.at(-1)?.text).toBe(def.log);
    tick(state, STEP);
    // It is not research of this run, so the things that wait for the first research still wait.
    expect(reached(state, "firstResearch")).toBe(false);
    expect(reached(state, "researchRevealed")).toBe(false);
    expect(state.achievements.carryOn).toBeDefined();

    const loaded = deserialize(serialize(state, 0)).state;
    expect(loaded.legacy).toEqual(state.legacy);
    expect(loaded.owned).toEqual(state.owned);
    expect(loaded.flags).toEqual(state.flags);
    expect(derive(loaded)).toEqual(derive(state));
    // Loading does not hand it out again.
    expect(loaded.log.filter(({ text }) => text === def.log)).toHaveLength(1);
    expect(applyCommand(loaded, keep(id))).toBe(false);

    // The first research that is bought in this run is the first research.
    loaded.milestones.researchRevealed = loaded.time;
    loaded.resources.ideas = 1e6;
    expect(applyCommand(loaded, { type: "buyOneOff", id: "numberFormatting" })).toBe(true);
    tick(loaded, STEP);
    expect(reached(loaded, "firstResearch")).toBe(true);
  });

  it("team: two programmers who are paid from above for a while, and then are not", () => {
    const state = kept("team");
    expect(state.owned).toEqual({ jobListing: 1, programmer: TEAM_SIZE });
    expect(state.stats.staffHired).toBe(0);
    tick(state, STEP);
    expect(reached(state, "programmersRevealed")).toBe(true);
    expect(reached(state, "designersRevealed")).toBe(false);
    expect(coveredSalary(state)).toBeCloseTo(TEAM_SIZE * SALARY, 6);
    expect(payrollInfo(state).due).toBe(0);
    expect(state.staffUnpaid).toBe(false);
    expect(codeRate(state)).toBeGreaterThan(10);
    // One more hire is on the player's bill from the start.
    state.owned.programmer = TEAM_SIZE + 1;
    expect(payrollInfo(state).due).toBeCloseTo(SALARY, 6);
    // And letting one of the two go does not leave a pay that nobody draws.
    state.owned.programmer = 1;
    expect(coveredSalary(state)).toBeCloseTo(SALARY, 6);
    expect(payrollInfo(state).due).toBe(0);
    expect(applyCommand(state, { type: "fireStaff", id: "programmer" })).toBe(true);
    expect(coveredSalary(state)).toBe(0);

    const later = kept("team");
    runFor(later, TEAM_PAID_SECONDS - 5, 1);
    expect(reached(later, "teamBill")).toBe(false);
    const code = later.stats.codeWritten;
    expect(code).toBeGreaterThan(TEAM_PAID_SECONDS * 10);
    runFor(later, 10, 1);
    expect(reached(later, "teamBill")).toBe(true);
    expect(later.log.some(({ text }) => text === TEAM_BILL_LINE)).toBe(true);
    expect(payrollInfo(later).due).toBeCloseTo(TEAM_SIZE * SALARY, 6);
    // Nobody earned anything in this test, so now they sit there.
    expect(later.staffUnpaid).toBe(true);
    expect(later.grudge).toBeLessThan(TEAM_GRUDGE);
    expect(later.grudge).toBeGreaterThan(0);
  });

  it("team: a run without it has no bill", () => {
    const state = kept("prices");
    runFor(state, TEAM_PAID_SECONDS + 5, 1);
    expect(reached(state, "teamBill")).toBe(false);
  });

  it("prices: the greed slider from the first second", () => {
    const state = kept("prices");
    expect(state.owned).toEqual({ [PRICE_TAGS_ID]: 1, pricePsychology: 1 });
    tick(state, STEP);
    expect(reached(state, "greedRevealed")).toBe(true);
    expect(applyCommand(state, { type: "setGreed", value: 60 })).toBe(true);
    expect(derive(state).greedToleranceMult).toBeCloseTo(1.2, 6);
  });

  it("trick: a bonus to claim at once, and no pledge in this run", () => {
    const state = kept("trick");
    expect(hasFlag(state, "dailyBonus")).toBe(true);
    const { cash } = state.resources;
    expect(applyCommand(state, { type: "claimDailyBonus" })).toBe(true);
    expect(state.resources.cash).toBeGreaterThan(cash);
    expect(applyCommand(state, { type: "claimDailyBonus" })).toBe(false);
    const pledge = RESEARCH.find((def) => def.id === PLEDGE_ID);
    if (pledge === undefined) {
      throw new Error("no pledge");
    }
    state.milestones.researchRevealed = 0;
    state.resources.ideas = 1e9;
    for (const def of RESEARCH) {
      if (def.id !== PLEDGE_ID && !def.id.startsWith("game")) {
        state.owned[def.id] = 1;
      }
    }
    expect(pledge.visibleWhen(state)).toBe(true);
    expect(canBuyOneOff(state, pledge)).toBe(false);
  });

  it("is in the file that the ones above read out", () => {
    const state = finalChoiceState();
    Object.assign(state.legacy, { runs: 1, keepsake: "team", lastSeconds: 3600 });
    Object.assign(state.recursion, { above: 0, choice: false, nextMessageAt: 0, messages: [] });
    runFor(state, 400, 1);
    expect(state.recursion.above).toBe(ABOVE_MESSAGES.length);
    const said = state.recursion.messages.map(({ text }) => text).join(" ");
    expect(said).toContain(KEEPSAKES.team.file);
  });
});

describe("a save from the middle of a second run, from before there were keepsakes", () => {
  it("loads with no card and nothing kept, and plays on", () => {
    const state = shipped();
    runFor(state, 30);
    const old = JSON.parse(serialize(state, 0));
    for (const field of ["keepsake", "keepsakeOffer", "kept", "lastMilestones"]) {
      delete old.state.legacy[field];
    }
    const loaded = deserialize(JSON.stringify(old)).state;
    expect(loaded.legacy).toMatchObject({
      runs: 1,
      keepsake: "",
      keepsakeOffer: [],
      kept: [],
      lastMilestones: {},
    });
    expect(keepsakeInfo(loaded)).toMatchObject({ open: false, options: [], taken: null });
    expect(ghostInfo(loaded).on).toBe(false);
    expect(canApply(loaded, keep("team"))).toBe(false);
    const { codeWritten } = loaded.stats;
    runFor(loaded, 30);
    expect(loaded.stats.codeWritten).toBeGreaterThan(codeWritten);
    expect(coveredSalary(loaded)).toBe(0);
    // The research for the ghost has nothing to show, so it is not on the list.
    loaded.milestones.researchRevealed = 0;
    loaded.owned.numberFormatting = 1;
    const ghost = RESEARCH.find((def) => def.id === GHOST_ID);
    expect(ghost?.visibleWhen(loaded)).toBe(false);
  });

  it("mends a save with keepsakes that do not exist", () => {
    const state = shipped();
    const damaged = JSON.parse(serialize(state, 0));
    Object.assign(damaged.state.legacy, {
      keepsake: "a pony",
      keepsakeOffer: ["team", "a pony", 5, null, "team"],
      kept: "all of them",
      lastMilestones: { firstGame: 30, phase2: "soon", started: -5, bad: null },
    });
    const { legacy } = deserialize(JSON.stringify(damaged)).state;
    expect(legacy.keepsake).toBe("");
    expect(legacy.keepsakeOffer).toEqual(["team"]);
    expect(legacy.kept).toEqual([]);
    expect(legacy.lastMilestones).toEqual({ firstGame: 30 });
  });
});

describe("ghost data", () => {
  const ghost = RESEARCH.find((def) => def.id === GHOST_ID);

  it("is research that only a run after a shipped game has", () => {
    if (ghost === undefined) {
      throw new Error("no ghost data");
    }
    const first = createInitialState(1);
    first.milestones.researchRevealed = 0;
    first.owned.numberFormatting = 1;
    first.resources.ideas = 1e6;
    expect(ghost.visibleWhen(first)).toBe(false);
    expect(applyCommand(first, { type: "buyOneOff", id: GHOST_ID })).toBe(false);

    const state = shipped();
    expect(Object.keys(state.legacy.lastMilestones).length).toBeGreaterThan(5);
    expect(state.legacy.lastMilestones.finalChoice).toBeGreaterThan(0);
    expect(state.legacy.keptAt).toBe(0);
    expect(ghost.visibleWhen(state)).toBe(false);
    state.milestones.researchRevealed = 0;
    state.owned.numberFormatting = 1;
    state.resources.ideas = 1e6;
    expect(ghostInfo(state).on).toBe(false);
    expect(applyCommand(state, { type: "buyOneOff", id: GHOST_ID })).toBe(true);
    expect(hasFlag(state, "ghost")).toBe(true);
    expect(ghostInfo(state).on).toBe(true);
  });

  it("shows this run next to the last one", () => {
    const state = shipped();
    state.flags.ghost = true;
    state.legacy.lastMilestones = {
      started: 0,
      firstLine: 2,
      firstGame: 40,
      firstReview: 100,
      forumRevealed: 80,
      phase2: 2000,
    };
    state.time = 60;
    state.milestones = { started: 0, firstLine: 1, firstGame: 25 };
    state.playedAt = { ...state.milestones };
    const info = ghostInfo(state);
    // Only the steps that put something new on the screen, in the order of the last run.
    expect(info.steps.map(({ id }) => id)).toEqual([
      "firstGame",
      "forumRevealed",
      "firstReview",
      "phase2",
    ]);
    expect(info.at).toMatchObject({ id: "firstGame", last: 40, now: 25 });
    expect(info.ahead).toBe(15);
    expect(info.next).toMatchObject({ id: "forumRevealed", last: 80, now: null });
    expect(info.nextIn).toBe(20);
    const names = new Map<string, string>(MILESTONES.map(({ id, name }) => [id, name]));
    expect(info.at?.name).toBe(names.get("firstGame"));

    // Behind: this run got to the forum after the last one did.
    state.time = 130;
    state.playedAt.forumRevealed = 120;
    const behind = ghostInfo(state);
    expect(behind.at?.id).toBe("forumRevealed");
    expect(behind.ahead).toBe(-40);
    expect(behind.nextIn).toBe(-30);

    // A step that this run went past without taking is not "next" for the rest of the run.
    state.playedAt.firstReview = 125;
    delete state.playedAt.forumRevealed;
    expect(ghostInfo(state).next?.id).toBe("phase2");
    state.playedAt.forumRevealed = 120;

    // Past everything that the last run did.
    state.playedAt = { ...state.playedAt, firstReview: 125, phase2: 128 };
    const past = ghostInfo(state);
    expect(past.next).toBeNull();
    expect(past.nextIn).toBeNull();
    expect(past.at?.id).toBe("phase2");
  });
});

describe("the clock of the ghost", () => {
  it("is the clock of the player, in both runs, whatever time they were away", {
    timeout: BOT_TIMEOUT,
  }, () => {
    // The run before: a minute of play, an hour away, and a minute more.
    const first = createInitialState(1);
    first.flags.offlineProgress = true;
    runFor(first, 60, 1);
    first.resources.code = 1e6;
    applyCommand(first, { type: "shipGame" });
    tick(first, STEP);
    expect(first.playedAt.firstGame).toBeCloseTo(first.milestones.firstGame ?? -1, 6);
    const left = timePlayed(first);
    applyOffline(first, 3600);
    expect(timePlayed(first)).toBeCloseTo(left, 6);
    const reachedAway = Object.keys(first.milestones).filter(
      (id) => (first.milestones[id] ?? 0) > left + 1,
    );
    expect(reachedAway.length).toBeGreaterThan(0);
    for (const id of reachedAway) {
      // Reached while away: on the clock of the player that was the moment they left.
      expect(first.playedAt[id]).toBeCloseTo(left, 6);
    }
    runFor(first, 60, 1);
    for (const [id, at] of Object.entries(first.playedAt)) {
      expect(at, id).toBeLessThanOrEqual(timePlayed(first));
    }
    expect(timePlayed(first)).toBeLessThan(200);
    expect(first.time).toBeGreaterThan(3600);

    // It ships, and the next run reads those times.
    const state = finalChoiceState();
    Object.assign(state, { milestones: first.milestones, playedAt: first.playedAt });
    applyCommand(state, SHIP);
    expect(state.legacy.lastMilestones.firstGame).toBeCloseTo(first.playedAt.firstGame ?? -1, 6);
    for (const at of Object.values(state.legacy.lastMilestones)) {
      expect(at).toBeLessThan(200);
    }
    // And an hour away in this run does not put it hours behind.
    Object.assign(state.flags, { ghost: true, offlineProgress: true });
    runFor(state, 10, 1);
    applyOffline(state, 3600);
    const info = ghostInfo(state);
    expect(info.on).toBe(true);
    expect(Math.abs(info.nextIn ?? 1e9)).toBeLessThan(200);
    for (const { now } of info.steps) {
      expect(now ?? 0).toBeLessThan(200);
    }
  });

  it("goes by the times of the sim for a save from before it kept the other clock", () => {
    const state = finalChoiceState();
    const { finalChoice } = state.milestones;
    state.playedAt = { started: 0 };
    applyCommand(state, SHIP);
    expect(state.legacy.lastMilestones.finalChoice).toBe(finalChoice);
    expect(state.playedAt).toEqual({});
    const damaged = JSON.parse(serialize(state, 0));
    damaged.state.playedAt = { started: 0, firstGame: "soon", code20: null };
    expect(deserialize(JSON.stringify(damaged)).state.playedAt).toEqual({ started: 0 });
    delete damaged.state.playedAt;
    expect(deserialize(JSON.stringify(damaged)).state.playedAt).toEqual({});
  });
});

describe("a run after a shipped game", () => {
  it("has its own words for the first steps", () => {
    const early = [
      "started",
      "code20",
      "shipRevealed",
      "firstPlayer",
      "firstCash",
      "firstReview",
      "forumRevealed",
      "coderRevealed",
      "firstCoder",
      "ideasRevealed",
      "researchRevealed",
    ];
    for (const id of early) {
      const def = MILESTONES.find((milestone) => milestone.id === id) as
        | { log?: string; again?: string }
        | undefined;
      expect(def?.again, id).toBeDefined();
      expect(def?.again, id).not.toBe(def?.log);
    }
    const state = shipped();
    runFor(state, 1);
    const said = state.log.map(({ text }) => text).join(" ");
    expect(said).toContain("It is the same idea.");
    const first = createInitialState(1);
    runFor(first, 1);
    expect(first.log.map(({ text }) => text).join(" ")).not.toContain("It is the same idea.");
  });
});
