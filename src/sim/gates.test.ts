import { describe, expect, it } from "vitest";
import {
  buildGates,
  finalChoiceState,
  phase2State,
  phase3State,
  runFor,
} from "../../tests/helpers";
import { applyCommand, canApply } from "./commands";
import { HUMANS } from "./content/factory";
import { GATE_IDS, GATES, gateDef } from "./content/gates";
import { THEME_IDS } from "./content/ids";
import { MILESTONES } from "./content/milestones";
import { finalStats } from "./endings";
import { gateInfo, gatesBuilt, holdAtGate } from "./gates";
import { LOG_LINE_MAX } from "./lines";
import { settledPlayers } from "./platform";
import { attention, gateReach, nextGate, playersAt, totalPlayers } from "./rates";
import { deserialize, serialize } from "./save";
import { type GameState, ownedCount, reached } from "./state";
import { MAX_STEP, STEP, tick } from "./tick";

const [FOOD, UPKEEP, MEDICINE] = GATE_IDS as [string, string, string];
const buy = (id: string) => ({ type: "buyOneOff", id }) as const;

// A studio in phase 2 whose games could hold everyone alive, with the Generator and no gate.
function studio(players = 1000): GameState {
  const state = phase2State();
  Object.assign(state.owned, { buildServer: 1, analytics: 1, generator: 1 });
  for (const id of THEME_IDS) {
    Object.assign(state.portfolio.themes[id], { stock: 1e15, players, flood: 1 / 6 });
  }
  return state;
}

// The same studio after it has stood at the first gate for a while.
function atTheGate(): GameState {
  const state = studio(playersAt(0.09) / THEME_IDS.length);
  runFor(state, 240, MAX_STEP);
  return state;
}

function pay(state: GameState, id: string): void {
  const { cost } = gateDef(id);
  for (const [resource, amount] of Object.entries(cost)) {
    state.resources[resource as keyof GameState["resources"]] += amount ?? 0;
  }
}

describe("the numbers of a gate", () => {
  it("turns a share of attention into players and back", () => {
    for (const level of [0.001, 0.1, 0.25, 0.5, 0.9, 1]) {
      const state = studio(playersAt(level) / THEME_IDS.length);
      expect(attention(state), String(level)).toBeCloseTo(level, 9);
    }
    expect(playersAt(1)).toBe(HUMANS);
    expect(playersAt(0)).toBe(0);
  });

  it("has the gates in the order of the meter, each with a price and its words", () => {
    expect(GATES.map(({ level }) => level)).toEqual([0.1, 0.25, 0.5]);
    for (const gate of GATES) {
      expect(Object.keys(gate.cost).length, gate.id).toBeGreaterThan(0);
      for (const text of [gate.why, gate.held, gate.built, gate.again, gate.handOver]) {
        expect(text.length, gate.id).toBeGreaterThan(10);
      }
      expect(gate.heldNews.length, gate.id).toBeGreaterThanOrEqual(5);
      expect(gate.builtNews.length, gate.id).toBeGreaterThanOrEqual(5);
    }
  });
});

describe("the meter at a gate", () => {
  it("stops at the first gate, however much the games could hold", () => {
    const state = atTheGate();
    expect(attention(state)).toBeLessThan(0.1);
    expect(attention(state)).toBeGreaterThan(0.099);
    expect(state.phase).toBe(2);
    const info = gateInfo(state);
    expect(info).toMatchObject({ level: 0.1, pushing: true, held: true });
    expect(info.next?.def.id).toBe(FOOD);
    // It is on the table by now, and the studio can't pay for it.
    expect(info.next).toMatchObject({ built: false, offered: true, ready: false });
  });

  it("is the same studio as before, far below the gate", () => {
    const state = studio();
    for (const id of THEME_IDS) {
      state.portfolio.themes[id].stock = 1000;
    }
    const held = settledPlayers(state);
    expect(gateInfo(state)).toMatchObject({ pushing: false, held: false });
    buildGates(state);
    // Not close to: the very same numbers, or every bot run would shift.
    expect(settledPlayers(state)).toEqual(held);
  });

  it("goes on to the next gate once one is built, and to the end after the last", () => {
    const state = atTheGate();
    const levels = [0.25, 0.5];
    for (const [index, id] of [FOOD, UPKEEP].entries()) {
      pay(state, id);
      expect(applyCommand(state, buy(id)), id).toBe(true);
      runFor(state, 300, MAX_STEP);
      const level = levels[index] ?? 1;
      expect(attention(state), id).toBeLessThan(level);
      expect(attention(state), id).toBeGreaterThan(level * 0.99);
      expect(state.phase).toBe(2);
    }
    pay(state, MEDICINE);
    expect(applyCommand(state, buy(MEDICINE))).toBe(true);
    expect(gateInfo(state)).toMatchObject({ next: null, level: 1, held: false });
    expect(gateReach(state)).toBe(Number.POSITIVE_INFINITY);
    runFor(state, 600, MAX_STEP);
    expect(state.phase).toBe(3);
    expect(gatesBuilt(state)).toBe(3);
    for (const id of ["foodAutomated", "upkeepAutomated", "medicineAutomated"] as const) {
      expect(reached(state, id), id).toBe(true);
    }
  });

  it("offers each gate before the meter gets there, and one at a time", () => {
    const state = studio();
    // The made-up studio has every milestone of phase 2. This one has not seen 5% yet.
    delete state.milestones.attention5;
    expect(gateInfo(state).next).toMatchObject({ offered: false });
    for (const id of GATE_IDS) {
      pay(state, id);
    }
    expect(canApply(state, buy(FOOD))).toBe(false);
    const there = atTheGate();
    for (const id of GATE_IDS) {
      pay(there, id);
    }
    expect(canApply(there, buy(FOOD))).toBe(true);
    // The second waits for the first, even with the money on the table.
    expect(canApply(there, buy(UPKEEP))).toBe(false);
    expect(canApply(there, buy(MEDICINE))).toBe(false);
    applyCommand(there, buy(FOOD));
    expect(nextGate(there)?.id).toBe(UPKEEP);
  });

  it("needs the Generator, and says so", () => {
    const state = atTheGate();
    pay(state, FOOD);
    state.owned.generator = 0;
    expect(canApply(state, buy(FOOD))).toBe(false);
    expect(gateDef(FOOD).canBuy?.(state)).toBe(false);
    expect(gateDef(FOOD).blockedText).toContain("Generator");
    state.owned.generator = 1;
    expect(canApply(state, buy(FOOD))).toBe(true);
  });

  it("is not built by anyone but the player", () => {
    const state = atTheGate();
    Object.assign(state.owned, { procurement: 1, hrDepartment: 1 });
    pay(state, FOOD);
    runFor(state, 120, MAX_STEP, "staff");
    runFor(state, 120, MAX_STEP, "nobody");
    expect(ownedCount(state, FOOD)).toBe(0);
    expect(attention(state)).toBeLessThan(0.1);
  });

  it("lets no lump of players past, and does not end the phase with a gate in the way", () => {
    const state = atTheGate();
    for (const id of THEME_IDS) {
      state.portfolio.themes[id].players = HUMANS / THEME_IDS.length;
    }
    holdAtGate(state);
    expect(totalPlayers(state)).toBeCloseTo(playersAt(0.1), -1);
    // A state that was put together with everyone in it is pulled back by the next tick too.
    for (const id of THEME_IDS) {
      state.portfolio.themes[id].players = HUMANS / THEME_IDS.length;
    }
    tick(state, STEP);
    expect(state.phase).toBe(2);
    expect(attention(state)).toBeLessThanOrEqual(0.1 + 1e-9);
  });

  it("keeps the players of a bought studio for after the gate", () => {
    const state = atTheGate();
    state.milestones.rivalsRevealed = state.time;
    state.milestones.rivalSalesRevealed = state.time;
    tick(state, STEP);
    const [rival] = state.rivals;
    if (rival === undefined) {
      throw new Error("there is no rival");
    }
    rival.players = HUMANS * 0.2;
    state.resources.cash = 1e30;
    expect(applyCommand(state, { type: "buyRival", id: rival.id })).toBe(true);
    expect(attention(state)).toBeLessThanOrEqual(0.1 + 1e-9);
    expect(rival.held).toBeGreaterThan(HUMANS * 0.05);
    // With the gate built and no games of its own to speak of, the studio still heads for the
    // players that came with the one it bought.
    for (const id of THEME_IDS) {
      state.portfolio.themes[id].stock = 0;
    }
    pay(state, FOOD);
    applyCommand(state, buy(FOOD));
    const heading = Object.values(settledPlayers(state)).reduce((sum, each) => sum + each, 0);
    // How many of them stay goes by the health of the studio, so it is not all of them.
    expect(heading).toBeGreaterThan(rival.held * 0.5);
  });

  it("says the words of a later run only to a player whose last run had the gate", () => {
    const said = (state: GameState) => {
      pay(state, FOOD);
      applyCommand(state, buy(FOOD));
      tick(state, STEP);
      return state.log.map(({ text }) => text);
    };
    const { built, again, milestone } = gateDef(FOOD);
    const fresh = () => {
      const state = atTheGate();
      delete state.milestones[milestone as keyof GameState["milestones"]];
      return state;
    };
    expect(said(fresh())).toContain(built);
    // A second run, after a game that was shipped before there were gates.
    const second = fresh();
    second.legacy.runs = 1;
    expect(said(second)).toContain(built);
    const third = fresh();
    third.legacy.runs = 1;
    third.legacy.lastMilestones[milestone] = 100;
    const text = said(third);
    expect(text).toContain(again);
    expect(text).not.toContain(built);
  });

  it("has a milestone for each gate, with its words", () => {
    for (const gate of GATES) {
      const milestone = MILESTONES.find(({ id }) => id === gate.milestone);
      expect(milestone, gate.id).toMatchObject({ log: gate.built, again: gate.again });
      for (const line of [gate.built, gate.again, gate.handOver]) {
        expect(line.length, line).toBeLessThanOrEqual(LOG_LINE_MAX);
      }
    }
  });

  it("is gone again in the next run", () => {
    const state = finalChoiceState();
    expect(gatesBuilt(state)).toBe(3);
    applyCommand(state, { type: "shipIt" });
    expect(gatesBuilt(state)).toBe(0);
    expect(GATES.some(({ milestone }) => state.milestones[milestone] !== undefined)).toBe(false);
  });
});

describe("the gates in the quiet ending", () => {
  const handed = (state: GameState) =>
    state.log
      .map(({ text }) => text)
      .filter((text) => GATES.some((gate) => gate.handOver === text));

  for (const step of [STEP, MAX_STEP]) {
    it(`hands the machines over once each, the last one built first, in steps of ${step}`, () => {
      const state = finalChoiceState();
      expect(gatesBuilt(state)).toBe(3);
      applyCommand(state, { type: "letThemGo" });
      runFor(state, 600, step);
      expect(state.ending?.stage).toBe("over");
      expect(handed(state)).toEqual([MEDICINE, UPKEEP, FOOD].map((id) => gateDef(id).handOver));
      expect(finalStats(state).find(({ id }) => id === "handedOver")?.value).toBe(3);
    });
  }

  it("hands over nothing before people put the phone down, and only what was built", () => {
    const state = finalChoiceState();
    state.owned[UPKEEP] = 0;
    applyCommand(state, { type: "letThemGo" });
    while (state.ending?.stage === "servers") {
      tick(state, STEP);
    }
    expect(handed(state)).toEqual([]);
    runFor(state, 600);
    expect(handed(state)).toEqual([MEDICINE, FOOD].map((id) => gateDef(id).handOver));
    const news = state.log.map(({ text }) => text).join(" ");
    expect(news).not.toContain(gateDef(UPKEEP).handOver);
  });
});

describe("gates and saves", () => {
  // The same save as it was before there were gates.
  function old(state: GameState): string {
    const file = JSON.parse(serialize(state, 0));
    file.state.version = 1;
    for (const { id, milestone } of GATES) {
      delete file.state.owned[id];
      delete file.state.milestones[milestone];
      delete file.state.playedAt[milestone];
    }
    return JSON.stringify(file);
  }

  it("builds every gate for an old save in phase 3, and says nothing new about it", () => {
    const before = phase3State();
    const { state } = deserialize(old(before));
    expect(gatesBuilt(state)).toBe(3);
    const lines = state.log.length;
    runFor(state, 2);
    const said = state.log.slice(lines).map(({ text }) => text);
    expect(said.filter((text) => GATES.some(({ built }) => built === text))).toEqual([]);
    for (const { milestone } of GATES) {
      expect(state.milestones[milestone], milestone).toBe(before.milestones.phase3);
    }
  });

  it("leaves a game alone that was over before there were gates", () => {
    const done = finalChoiceState();
    applyCommand(done, { type: "letThemGo" });
    runFor(done, 600);
    expect(done.ending?.stage).toBe("over");
    const loaded = deserialize(old(done)).state;
    expect(gatesBuilt(loaded)).toBe(0);
    expect(finalStats(loaded).some(({ id }) => id === "handedOver")).toBe(false);
    // One that had only just begun still gets its machines, and hands them over.
    const begun = finalChoiceState();
    applyCommand(begun, { type: "letThemGo" });
    tick(begun, STEP);
    expect(begun.ending?.stage).toBe("servers");
    const going = deserialize(old(begun)).state;
    expect(gatesBuilt(going)).toBe(3);
    runFor(going, 600);
    expect(finalStats(going).find(({ id }) => id === "handedOver")?.value).toBe(3);
  });

  it("builds the gates that an old save in phase 2 was past", () => {
    const state = studio();
    state.stats.mostAttention = 0.3;
    const loaded = deserialize(old(state)).state;
    expect(GATE_IDS.map((id) => ownedCount(loaded, id))).toEqual([1, 1, 0]);
    state.stats.mostAttention = 0.0999;
    expect(gatesBuilt(deserialize(old(state)).state)).toBe(0);
  });

  it("leaves a save of today alone", () => {
    const state = studio();
    state.stats.mostAttention = 0.3;
    expect(gatesBuilt(deserialize(serialize(state, 0)).state)).toBe(0);
    state.owned[FOOD] = 1;
    expect(gatesBuilt(deserialize(serialize(state, 0)).state)).toBe(1);
  });
});
