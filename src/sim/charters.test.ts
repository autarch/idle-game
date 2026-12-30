import { describe, expect, it } from "vitest";
import { recursionState, runFor } from "../../tests/helpers";
import {
  atCharterWall,
  type CharterEffect,
  charterEffects,
  charterInfo,
  drawCharters,
} from "./charters";
import { applyCommand, type Command, canApply } from "./commands";
import {
  CHARTER_OPTIONS,
  CHARTER_UNSIGNED_LINES,
  CHARTER_WAIT_SECONDS,
  CHARTERS,
} from "./content/charters";
import { CHARTER_IDS, type CharterId } from "./content/ids";
import { FINAL_DEPTH, IDLE_DETECTION_ID, WARY_MAX } from "./content/recursion";
import {
  ABOVE_MESSAGES,
  BELOW_MESSAGES,
  CHARTER_NOTES,
  CHARTER_NOTES_FROM,
  charterNote,
} from "./content/stack";
import { LAYER_KINDS } from "./content/stackShape";
import { LOG_LINE_MAX } from "./lines";
import { advance, presenceWhen } from "./offline";
import {
  boredomRate,
  canGoDeeper,
  cyclesPerProcess,
  layerKind,
  layerView,
  layerWork,
  novelty,
  processCost,
  skillMult,
  wallWork,
  waryMult,
} from "./recursion";
import { deserialize, serialize } from "./save";
import { descend } from "./stack";
import { type GameState, reached } from "./state";
import { fill } from "./text";
import { STEP, tick } from "./tick";

// A stack that ships itself, at this depth, with a crowd that has seen a bit and learned a bit.
function stack(depth = 4): GameState {
  const state = recursionState();
  state.owned.studioPrestige = 1;
  state.flags.prestige = true;
  state.recursion.nextMessageAt = Infinity;
  while (state.recursion.depth < depth) {
    descend(state, true);
  }
  runFor(state, 30);
  state.recursion.wary = 0.3;
  state.recursion.skill = 0.5;
  state.recursion.idlers = state.recursion.processes * 0.25;
  state.recursion.processes *= 0.75;
  return state;
}

// The same, at its wall, with these drafts on the table.
function table(kinds: readonly CharterId[] = CHARTER_IDS, depth = 4): GameState {
  const state = stack(depth);
  state.recursion.progress = 1;
  state.recursion.charter = {
    offer: {
      options: kinds.map((kind) => ({ kind, text: "A" })),
      at: state.time,
      wary: state.recursion.wary,
    },
    waited: 0,
    owed: 0,
  };
  return state;
}

const sign = (index: number): Command => ({ type: "signCharter", index });

function signed(kind: CharterId, depth = 4): GameState {
  const state = table([kind], depth);
  if (!applyCommand(state, sign(0))) {
    throw new Error(`could not sign ${kind}`);
  }
  return state;
}

const effectOf = (effects: CharterEffect[], what: CharterEffect["what"]) =>
  effects.find((effect) => effect.what === what);

describe("the drafts", () => {
  it("are on the table when a stack that ships itself hits a wall, and not before", () => {
    const state = stack(3);
    expect(charterInfo(state)).toMatchObject({ open: true, options: [], unsignedIn: null });
    expect(reached(state, "chartersRevealed")).toBe(false);
    state.recursion.progress = 1;
    expect(atCharterWall(state)).toBe(true);
    tick(state, STEP);
    const { offer } = state.recursion.charter;
    expect(offer?.options).toHaveLength(CHARTER_OPTIONS);
    expect(new Set(offer?.options.map(({ kind }) => kind)).size).toBe(CHARTER_OPTIONS);
    for (const { kind, text } of offer?.options ?? []) {
      expect(CHARTERS[kind].texts).toContain(text);
    }
    expect(state.recursion.depth).toBe(3);
    expect(reached(state, "chartersRevealed")).toBe(true);
    const info = charterInfo(state);
    expect(info.forDepth).toBe(4);
    expect(info.options.map(({ index }) => index)).toEqual([0, 1, 2]);
    expect(info.unsignedIn).toBeCloseTo(CHARTER_WAIT_SECONDS - STEP, 6);
  });

  it("are not there for a stack that waits for the player's hand, or at the last wall", () => {
    const byHand = stack(3);
    delete byHand.flags.prestige;
    byHand.recursion.progress = 1;
    runFor(byHand, 5);
    expect(byHand.recursion.charter.offer).toBeNull();
    expect(canGoDeeper(byHand)).toBe(true);
    expect(charterInfo(byHand).open).toBe(false);
    expect(canApply(byHand, sign(0))).toBe(false);

    const last = stack(FINAL_DEPTH);
    last.recursion.progress = 1;
    runFor(last, CHARTER_WAIT_SECONDS + 5);
    expect(last.recursion.charter.offer).toBeNull();
    expect(last.recursion.depth).toBe(FINAL_DEPTH);
  });

  it("take the place of the button that goes deeper for compute", () => {
    const state = table();
    state.resources.compute = 1e18;
    expect(canGoDeeper(state)).toBe(false);
    expect(applyCommand(state, { type: "goDeeper" })).toBe(false);
  });

  it("come from the stream for rules, and their jokes from the stream for words", () => {
    const [one, other] = [stack(), stack()];
    other.text.rng = 12345;
    const [a, b] = [drawCharters(one), drawCharters(other)];
    expect(a.options.map(({ kind }) => kind)).toEqual(b.options.map(({ kind }) => kind));
    expect(one.rng).toBe(other.rng);
    // Every kind turns up, and none of them much more than the others.
    const counts: Record<string, number> = {};
    for (let i = 0; i < 500; i++) {
      for (const { kind } of drawCharters(one).options) {
        counts[kind] = (counts[kind] ?? 0) + 1;
      }
    }
    for (const kind of CHARTER_IDS) {
      expect(counts[kind]).toBeGreaterThan(240);
      expect(counts[kind]).toBeLessThan(360);
    }
  });

  it("refuse a place in the list that is not there", () => {
    const state = table(["crunch", "tiny"]);
    for (const index of [-1, 2, 0.5, Number.NaN, Infinity]) {
      expect(canApply(state, sign(index))).toBe(false);
    }
    expect(canApply(state, sign(1))).toBe(true);
  });

  it("have words that fit the log", () => {
    for (const kind of CHARTER_IDS) {
      const { name, description, texts, signed: lines } = CHARTERS[kind];
      expect(name.length).toBeGreaterThan(0);
      expect(description.length).toBeGreaterThan(20);
      expect(texts.length).toBeGreaterThanOrEqual(5);
      expect(new Set(texts).size).toBe(texts.length);
      for (const line of lines) {
        expect(line).toContain("{studio}");
        const filled = fill(line, { studio: "Extremely Long Studio Name Ltd" });
        expect(filled.length).toBeLessThanOrEqual(LOG_LINE_MAX);
      }
    }
    for (const line of CHARTER_UNSIGNED_LINES) {
      expect(fill(line, { depth: "9" }).length).toBeLessThanOrEqual(LOG_LINE_MAX);
    }
  });
});

describe("a signed charter", () => {
  it.each(CHARTER_IDS)("%s: starts the next layer as the card said it would", (kind) => {
    const state = table([kind]);
    const def = CHARTERS[kind];
    const before = structuredClone(state);
    const effects = charterEffects(state, kind);
    expect(effects.length).toBeGreaterThanOrEqual(2);
    // Every card has something good on it and something bad.
    expect(effects.some(({ good }) => good)).toBe(true);
    expect(effects.some(({ good }) => !good)).toBe(true);

    expect(applyCommand(state, sign(0))).toBe(true);
    const { recursion } = state;
    expect(recursion).toMatchObject({ depth: 5, depthAt: state.time, jaded: 0 });
    expect(recursion.charter).toEqual({ offer: null, waited: 0, owed: 0 });
    expect(recursion.layers.at(-1)).toMatchObject({ depth: 5, charter: kind });
    expect(state.stats).toMatchObject({ chartersSigned: 1, chartersUnsigned: 0 });
    expect(charterInfo(state).current).toMatchObject({ kind, name: def.name });
    const studio = recursion.layers.at(-1)?.studio ?? "?";
    expect(state.log.some(({ text }) => text.includes(studio))).toBe(true);

    expect(recursion.progress).toBeCloseTo(effectOf(effects, "progress")?.value ?? 0, 6);
    const compute = effectOf(effects, "compute")?.value ?? 0;
    expect(state.resources.compute - before.resources.compute).toBeCloseTo(compute, 0);
    const wary = effectOf(effects, "wary");
    expect(waryMult(recursion.wary)).toBeCloseTo(wary?.value ?? waryMult(before.recursion.wary), 6);
    expect(wary?.now ?? null).toBe(wary ? waryMult(before.recursion.wary) : null);
    const woken = effectOf(effects, "idlers")?.value ?? 0;
    expect(recursion.idlers).toBeCloseTo(before.recursion.idlers - woken, 6);
    expect(recursion.processes).toBeCloseTo(before.recursion.processes + woken, 6);
    if (effectOf(effects, "skill")) {
      expect(skillMult(state)).toBeCloseTo(effectOf(effects, "skill")?.value ?? 0, 6);
      expect(recursion.skill).toBeGreaterThan(before.recursion.skill);
    }

    // For as long as the layer lasts, next to a plain one at the same depth.
    const plain = structuredClone(state);
    (plain.recursion.layers.at(-1) ?? { charter: "" }).charter = "";
    expect(cyclesPerProcess(state) / cyclesPerProcess(plain)).toBeCloseTo(def.engagementMult, 6);
    expect(processCost(state) / processCost(plain)).toBeCloseTo(def.costMult, 6);
    expect(wallWork(state) / layerWork(5)).toBeCloseTo(def.workMult, 6);
    expect(effectOf(effects, "engagement")?.value ?? 1).toBe(def.engagementMult);
    expect(effectOf(effects, "cost")?.value ?? 1).toBe(def.costMult);
    expect(effectOf(effects, "work")?.value ?? 1).toBe(def.workMult);
    // Boredom, some time into the layer, when it is no longer new to a plain one either.
    for (const each of [state, plain]) {
      each.recursion.depthAt = each.time - 100_000;
    }
    expect(boredomRate(state) / boredomRate(plain)).toBeCloseTo(def.boredomMult, 6);
    expect(effectOf(effects, "boredom")?.value ?? 1).toBe(def.boredomMult);
  });

  it("crunch: they are tired from the first second", () => {
    const state = signed("crunch");
    const plain = signed("tiny");
    expect(novelty(plain)).toBeCloseTo(1, 6);
    expect(novelty(state)).toBe(0);
    expect(boredomRate(state)).toBeGreaterThan(boredomRate(plain) * 5);
    const [card] = charterInfo(table(["crunch"])).options;
    expect(card?.tiredFromStart).toBe(true);
  });

  it("clean hands: nobody goes idle, and the crowd trusts the player again", () => {
    const state = signed("clean");
    expect(state.recursion.wary).toBe(0);
    const { idlers } = state.recursion;
    runFor(state, 120);
    expect(state.recursion.idlers).toBeLessThanOrEqual(idlers);
    expect(boredomRate(state)).toBe(0);
  });

  it("greedy: costs more trust each time it is signed soon after the last", () => {
    const state = table(["greedy"]);
    state.recursion.wary = 0;
    const first = effectOf(charterEffects(state, "greedy"), "wary");
    state.recursion.wary = CHARTERS.greedy.waryAdd;
    const second = effectOf(charterEffects(state, "greedy"), "wary");
    const lost = (effect: CharterEffect | undefined) => (effect?.now ?? 0) - (effect?.value ?? 0);
    expect(lost(first)).toBeGreaterThan(0.05);
    expect(lost(second)).toBeGreaterThan(lost(first) * 1.5);
    // And never past the most wary that a crowd can be.
    state.recursion.wary = WARY_MAX;
    applyCommand(state, sign(0));
    expect(state.recursion.wary).toBeLessThanOrEqual(WARY_MAX);
  });

  it("is for one layer, and the next one is run by its own", () => {
    const state = signed("crunch");
    expect(cyclesPerProcess(state)).toBeGreaterThan(0);
    const cost = processCost(state, undefined, 6);
    state.recursion.progress = 1;
    state.recursion.charter.offer = {
      options: [{ kind: "tiny", text: "A" }],
      at: state.time,
      wary: state.recursion.wary,
    };
    applyCommand(state, sign(0));
    expect(state.recursion.depth).toBe(6);
    expect(processCost(state)).toBeCloseTo(cost * CHARTERS.tiny.costMult, 6);
    expect(novelty(state)).toBeCloseTo(1, 6);
    expect(state.recursion.layers.map(({ charter }) => charter).slice(-2)).toEqual([
      "crunch",
      "tiny",
    ]);
  });

  it("makes the small studio of its layer that kind", () => {
    for (const kind of CHARTER_IDS) {
      const state = signed(kind);
      const layer = state.recursion.layers.at(-1);
      if (layer === undefined) {
        throw new Error("no layer");
      }
      expect(LAYER_KINDS.map(({ id }) => id)).toContain(kind);
      expect(layerKind(state, layer).id).toBe(kind);
      expect(layerView(state, layer)).toMatchObject({ kind, charter: kind });
    }
    // A layer without a charter still gets a kind of its own, as before.
    const plain = stack(5);
    const views = plain.recursion.layers.map((layer) => layerView(plain, layer));
    expect(views.every(({ charter }) => charter === "")).toBe(true);
    expect(views.at(-1)?.kind).not.toBe(views.at(-2)?.kind);
  });

  it.each(CHARTER_IDS)("%s: gives back the time that the player took to read", (kind) => {
    const [quick, slow] = [table([kind]), table([kind])];
    const reading = 30;
    applyCommand(quick, sign(0));
    expect(quick.recursion.charter.owed).toBe(0);
    runFor(quick, reading);
    runFor(slow, reading);
    expect(slow.recursion.depth).toBe(4);
    expect(charterInfo(slow).unsignedIn).toBeCloseTo(CHARTER_WAIT_SECONDS - reading, 3);
    applyCommand(slow, sign(0));
    // Nothing is handed over in the moment of signing. The layer works twice for a while.
    expect(slow.recursion.progress).toBe(CHARTERS[kind].startProgress);
    expect(slow.recursion.charter.owed).toBeCloseTo(reading, 3);
    const work = (state: GameState) =>
      (state.recursion.progress - CHARTERS[kind].startProgress) * wallWork(state);
    const before = work(slow);
    runFor(slow, 1);
    const twice = work(slow) - before;
    runFor(slow, reading - 1);
    expect(slow.recursion.charter.owed).toBeCloseTo(0, 3);
    runFor(quick, reading);
    // A minute after the drafts came, the two are close to each other. The slow one is a little
    // ahead here, most of all under Crunch: its crowd is half a minute less tired. In a real game
    // the layer above was an old one, and the idle ones that it made in that half minute eat
    // this up. The bots check that: `just autoplay --experiments --phase 3 --charters`.
    expect(work(slow) / work(quick)).toBeGreaterThan(0.9);
    expect(work(slow) / work(quick)).toBeLessThan(kind === "crunch" ? 1.12 : 1.04);
    // And from then on the layer works once.
    const mid = work(slow);
    runFor(slow, 1);
    expect((work(slow) - mid) / twice).toBeGreaterThan(0.4);
    expect((work(slow) - mid) / twice).toBeLessThan(0.55);
  });

  it("takes no signature for drafts that lie on the table of a stack at no wall", () => {
    // Only a damaged save has this, and only until the next tick clears the table.
    for (const change of [{ progress: 0.2 }, { depth: FINAL_DEPTH }]) {
      const state = table(["tiny"]);
      Object.assign(state.recursion, change);
      expect(canApply(state, sign(0))).toBe(false);
      tick(state, STEP);
      expect(state.recursion.charter.offer).toBeNull();
    }
  });

  it("gives nothing back to a layer that nobody signed for, or to the layer after", () => {
    const state = table(["tiny"]);
    runFor(state, 20);
    applyCommand(state, sign(0));
    expect(state.recursion.charter.owed).toBeCloseTo(20, 3);
    expect(charterInfo(state).catchingUp).toBeCloseTo(20, 3);
    // The next wall comes before the time is used up. What is left is gone.
    state.recursion.progress = 1;
    runFor(state, CHARTER_WAIT_SECONDS + 1);
    expect(state.recursion.depth).toBe(6);
    expect(state.recursion.charter.owed).toBe(0);
  });

  it("clean hands forgives what was there when it was drafted, and nothing newer", () => {
    const [plain, culled] = [table(["clean"]), table(["clean"])];
    expect(applyCommand(culled, { type: "cullIdlers" })).toBe(true);
    const added = culled.recursion.wary - plain.recursion.wary;
    expect(added).toBeGreaterThan(0.05);
    // The card says so before the signature.
    const shown = (state: GameState) => effectOf(charterEffects(state, "clean"), "wary")?.value;
    expect(shown(plain)).toBe(1);
    expect(shown(culled)).toBeCloseTo(waryMult(added), 6);
    applyCommand(plain, sign(0));
    applyCommand(culled, sign(0));
    expect(plain.recursion.wary).toBe(0);
    expect(culled.recursion.wary).toBeCloseTo(added, 6);
  });
});

describe("drafts that nobody signs", () => {
  it("go down as a blank page after a while, with the player there", () => {
    const state = table();
    const before = structuredClone(state);
    runFor(state, CHARTER_WAIT_SECONDS - 1);
    expect(state.recursion.depth).toBe(4);
    runFor(state, 1.5);
    expect(state.recursion.depth).toBe(5);
    expect(state.recursion.layers.at(-1)).toMatchObject({ depth: 5, charter: "" });
    expect(state.recursion.charter).toEqual({ offer: null, waited: 0, owed: 0 });
    expect(state.stats).toMatchObject({ chartersSigned: 0, chartersUnsigned: 1 });
    expect(charterInfo(state).current).toBeNull();
    const lines = CHARTER_UNSIGNED_LINES.map((line) => fill(line, { depth: "5" }));
    expect(state.log.some(({ text }) => lines.includes(text))).toBe(true);
    // The layer is a plain one, and nothing was handed out.
    expect(state.recursion.progress).toBeLessThan(0.05);
    expect(state.recursion.skill).toBeLessThan(0.6);
    expect(state.resources.compute).toBeLessThan(before.resources.compute * 1.5 + 1e12);
  });

  it("are worth less than a signature at once: the wait is lost", () => {
    for (const kind of CHARTER_IDS) {
      const [signedAtOnce, unsigned] = [table([kind]), table([kind])];
      applyCommand(signedAtOnce, sign(0));
      runFor(signedAtOnce, CHARTER_WAIT_SECONDS + 1);
      runFor(unsigned, CHARTER_WAIT_SECONDS + 1);
      expect(unsigned.recursion.depth).toBe(5);
      const done = (state: GameState) => state.recursion.progress * wallWork(state);
      expect(done(signedAtOnce)).toBeGreaterThan(done(unsigned) * 3);
    }
  });

  it("go down once in a hidden tab, and then wait for the player with the clock stopped", () => {
    const state = table();
    advance(state, CHARTER_WAIT_SECONDS - 5, Infinity, presenceWhen(false));
    expect(state.recursion.depth).toBe(4);
    advance(state, 10, Infinity, presenceWhen(false));
    expect(state.recursion).toMatchObject({ depth: 5, unseenDescents: 1 });
    expect(state.recursion.layers.at(-1)?.charter).toBe("");
    state.recursion.progress = 1;
    advance(state, 3600, Infinity, presenceWhen(false));
    expect(state.recursion.depth).toBe(5);
    expect(state.recursion.charter.offer).not.toBeNull();
    expect(state.recursion.charter.waited).toBe(0);
    // Back at the screen, the player has all the time there is to read.
    tick(state, STEP);
    expect(charterInfo(state).unsignedIn).toBeCloseTo(CHARTER_WAIT_SECONDS - STEP, 6);
    expect(applyCommand(state, sign(0))).toBe(true);
    expect(state.recursion.depth).toBe(6);
  });

  it("are never worth more to a player who looks away for a moment", () => {
    // Half of the wait at the screen, and then away: the clock goes on, and it is the same blank
    // page at the same moment as for a player who sat there.
    const [there, away] = [table(), table()];
    runFor(there, 20);
    runFor(away, 20);
    runFor(there, CHARTER_WAIT_SECONDS);
    advance(away, CHARTER_WAIT_SECONDS, Infinity, presenceWhen(false));
    expect(there.recursion.depth).toBe(5);
    expect(away.recursion.depth).toBe(5);
    expect(away.recursion.layers.at(-1)?.startedAt).toBeCloseTo(
      there.recursion.layers.at(-1)?.startedAt ?? 0,
      0,
    );
    expect(away.recursion.progress).toBeLessThanOrEqual(there.recursion.progress * 1.001);
  });
});

describe("what a card says", () => {
  const flicks: [string, Command[]][] = [
    [
      "the sliders, all to the bank",
      [{ type: "setSplit", shares: { games: 0, players: 0, build: 1 } }],
    ],
    [
      "the sliders, all to players",
      [{ type: "setSplit", shares: { games: 0, players: 1, build: 0 } }],
    ],
    [
      "the sliders, all to games",
      [{ type: "setSplit", shares: { games: 1, players: 0, build: 0 } }],
    ],
    ["the idle policy", [{ type: "setIdlePolicy", policy: "cull" }]],
  ];

  it.each(flicks)("does not move with a flick of %s", (_name, commands) => {
    const state = table();
    state.owned[IDLE_DETECTION_ID] = 1;
    // The policy would act on the idle ones in the next tick. The flick is what is tested here.
    const seen = () => charterInfo(state).options.map(({ kind, effects }) => ({ kind, effects }));
    const before = seen();
    expect(before).toHaveLength(CHARTER_IDS.length);
    const moved = commands.filter((command) => applyCommand(state, command));
    expect(moved.length).toBeGreaterThan(0);
    expect(seen()).toEqual(before);
  });

  it.each(flicks)("gives the same layer after a flick of %s and back", (_name, commands) => {
    for (const waited of [0, 30]) {
      for (const [index] of CHARTER_IDS.entries()) {
        const [plain, flicked] = [table(), table()];
        for (const state of [plain, flicked]) {
          state.owned[IDLE_DETECTION_ID] = 1;
          state.recursion.charter.waited = waited;
        }
        const { split, idlePolicy } = structuredClone(plain.recursion);
        for (const command of commands) {
          applyCommand(flicked, command);
        }
        applyCommand(plain, sign(index));
        applyCommand(flicked, sign(index));
        // And back, before anything can happen.
        Object.assign(flicked.recursion, { split, idlePolicy });
        expect(flicked.recursion).toEqual(plain.recursion);
        expect(flicked.resources).toEqual(plain.resources);
      }
    }
  });

  it("pays the compute that it shows, whatever the sliders say in that moment", () => {
    const [plain, flicked] = [table(["hit"]), table(["hit"])];
    applyCommand(flicked, { type: "setSplit", shares: { games: 0, players: 0, build: 1 } });
    const shown = effectOf(charterEffects(plain, "hit"), "compute")?.value ?? 0;
    expect(shown).toBeGreaterThan(0);
    for (const state of [plain, flicked]) {
      const { compute } = state.resources;
      applyCommand(state, sign(0));
      expect(state.resources.compute - compute).toBe(shown);
    }
  });

  it("has what the cards are read against", () => {
    const state = table();
    state.recursion.depthAt = state.time - 200;
    const info = charterInfo(state);
    expect(info.lastLayerSeconds).toBeCloseTo(200, 6);
    expect(info.idleShare).toBeCloseTo(0.25, 2);
    expect(info.play).toBeCloseTo(waryMult(0.3), 6);
    expect(info.trained).toBeCloseTo(skillMult(state), 6);
    expect(info.backCost).toBeGreaterThan(0);
    expect(info.waitSeconds).toBe(CHARTER_WAIT_SECONDS);
    // The time of the last layer stands still while the drafts wait.
    runFor(state, 10);
    expect(charterInfo(state).lastLayerSeconds).toBeCloseTo(200, 6);
  });
});

describe("the studios below", () => {
  // The stack at this depth, with this charter on its deepest layer, and the next message due.
  function heard(depth: number, charter: CharterId | "", below: number): string {
    const state = stack(depth);
    (state.recursion.layers.at(-1) ?? { charter: "" }).charter = charter;
    Object.assign(state.recursion, { below, nextMessageAt: 0, messages: [] });
    runFor(state, 2);
    return state.recursion.messages.at(-1)?.text ?? "";
  }

  it("say something about the charter that the player signed for them", () => {
    const at = (depth: number) => BELOW_MESSAGES.findIndex((message) => message.depth === depth);
    for (const kind of CHARTER_IDS) {
      for (const depth of [6, 7, 8]) {
        const note = CHARTER_NOTES[kind][depth - CHARTER_NOTES_FROM] ?? "?";
        const text = heard(depth, kind, at(depth));
        expect(text.endsWith(note), text).toBe(true);
        expect(text.length).toBeGreaterThan(note.length + 20);
      }
    }
    // A plain layer says what it always said.
    expect(heard(7, "", at(7))).toBe(BELOW_MESSAGES[at(7)]?.text);
    // The first contact stands alone, whatever was signed.
    expect(heard(5, "greedy", at(5))).toBe(BELOW_MESSAGES[at(5)]?.text);
    expect(charterNote(9, "crunch", true)).toBe("");
    expect(charterNote(9, "crunch", false)).toBe("");
  });

  it("are counted by the ones above", () => {
    const state = stack(8);
    const kinds: (CharterId | "")[] = ["", "", "greedy", "crunch", "greedy", "", "tiny"];
    for (const [index, layer] of state.recursion.layers.entries()) {
      layer.charter = kinds[index] ?? "";
    }
    const said = (signed: number, blank: number) => {
      Object.assign(state.stats, { chartersSigned: signed, chartersUnsigned: blank });
      const line = ABOVE_MESSAGES.map((message) => message(state)).find((text) =>
        text.startsWith("Has built"),
      );
      return line ?? "";
    };
    expect(said(0, 0)).toBe(
      "Has built 7 layers of studios below them. Has not asked how many are above.",
    );
    expect(said(4, 0)).toContain("Signed for 4 of them. Mostly greedy ones. Has not asked");
    expect(said(4, 2)).toContain("Mostly greedy ones. Left 2 blank.");
    expect(said(0, 5)).toContain("Was asked to sign for 5 of them. Signed nothing.");
    // One signature is no taste yet.
    expect(said(1, 5)).toContain("Signed for 1 of them. Left 5 blank.");
    state.recursion.layers.forEach((layer, index) => {
      layer.charter = CHARTER_IDS[index] ?? "";
    });
    expect(said(5, 0)).toContain("No two alike.");
  });
});

describe("charters and saves", () => {
  it("survive a save, and a damaged one is mended", () => {
    const state = signed("clean");
    state.recursion.progress = 1;
    tick(state, STEP);
    tick(state, STEP);
    expect(state.recursion.charter.offer).not.toBeNull();
    const loaded = deserialize(serialize(state, 0)).state;
    expect(loaded.recursion.charter).toEqual(state.recursion.charter);
    expect(loaded.recursion.layers).toEqual(state.recursion.layers);

    const damaged = JSON.parse(serialize(state, 0));
    damaged.state.recursion.charter.offer.options = [
      null,
      { kind: "no such kind", text: "A" },
      { kind: "tiny", text: 5 },
      { kind: "hit", text: "B" },
    ];
    damaged.state.recursion.charter.offer.at = null;
    damaged.state.recursion.charter.offer.wary = "very";
    damaged.state.recursion.wary = 0.4;
    damaged.state.recursion.charter.waited = 1e9;
    damaged.state.recursion.charter.owed = -5;
    damaged.state.recursion.layers.at(-1).charter = "no such charter";
    const mended = deserialize(JSON.stringify(damaged)).state;
    expect(mended.recursion.charter.offer).toEqual({
      options: [{ kind: "hit", text: "B" }],
      at: mended.time,
      // What there is to forgive now is the best guess at what there was.
      wary: 0.4,
    });
    expect(mended.recursion.charter.waited).toBe(CHARTER_WAIT_SECONDS);
    expect(mended.recursion.charter.owed).toBe(0);
    expect(mended.recursion.layers.at(-1)?.charter).toBe("");

    for (const offer of [5, "A", [], { options: 5 }, { options: [{ kind: "nope" }] }]) {
      damaged.state.recursion.charter.offer = offer;
      damaged.state.recursion.charter.waited = 20;
      const { recursion } = deserialize(JSON.stringify(damaged)).state;
      expect(recursion.charter).toEqual({ offer: null, waited: 0, owed: 0 });
    }
    damaged.state.recursion.charter = null;
    expect(deserialize(JSON.stringify(damaged)).state.recursion.charter).toEqual({
      offer: null,
      waited: 0,
      owed: 0,
    });
  });

  it("load a save from before there were charters, in the middle of the way down", () => {
    const state = stack(5);
    state.recursion.progress = 1;
    const old = JSON.parse(serialize(state, 0));
    delete old.state.recursion.charter;
    delete old.state.stats.chartersSigned;
    delete old.state.stats.chartersUnsigned;
    for (const layer of old.state.recursion.layers) {
      delete layer.charter;
    }
    const loaded = deserialize(JSON.stringify(old)).state;
    expect(loaded.recursion.charter).toEqual({ offer: null, waited: 0, owed: 0 });
    expect(loaded.recursion.layers.every(({ charter }) => charter === "")).toBe(true);
    expect(loaded.stats).toMatchObject({ chartersSigned: 0, chartersUnsigned: 0 });
    // The studios that were already there are of the kinds that their seeds give them, as
    // before there were charters: no two neighbours alike.
    const kinds = loaded.recursion.layers.map((layer) => layerKind(loaded, layer).id);
    expect(kinds.every((kind, index) => kind !== kinds[index - 1])).toBe(true);
    // It was at a wall, and it asks at that wall.
    tick(loaded, STEP);
    expect(loaded.recursion.depth).toBe(5);
    expect(loaded.recursion.charter.offer?.options).toHaveLength(CHARTER_OPTIONS);
    expect(applyCommand(loaded, sign(2))).toBe(true);
    expect(loaded.recursion.depth).toBe(6);
  });

  it("are gone once the player lets them go", () => {
    const state = table();
    // Not at the last two buttons yet, so the ending is put there by hand.
    state.ending = {
      startedAt: state.time,
      stage: "over",
      stageAt: state.time,
      step: 0,
      nextAt: 0,
    };
    expect(canApply(state, sign(0))).toBe(false);
    expect(charterInfo(state)).toMatchObject({ open: false, options: [], unsignedIn: null });
  });
});
