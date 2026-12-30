import { describe, expect, it } from "vitest";
import { breakdown, combine, topLine, topLineAbout } from "../src/sim/breakdown";
import { applyCommand } from "../src/sim/commands";
import {
  BUGS_ROOM_TEXT,
  FACTOR_LABELS,
  TOP_LINE_IDS,
  TOP_LINE_TEXT,
  type TopLineId,
} from "../src/sim/content/topLine";
import { FORUM_COOLDOWN_SECONDS } from "../src/sim/content/work";
import { derive } from "../src/sim/derived";
import { codeIsWork, computeRate, dataRate } from "../src/sim/platform";
import { bugMoveRate, economyMult, goodwillTarget, studioRates } from "../src/sim/rates";
import { computeKeptRate, engagementRate, splitCompute, waryMult } from "../src/sim/recursion";
import type { GameState } from "../src/sim/state";
import { MAX_STEP, STEP, tick } from "../src/sim/tick";
import { autoUpdateShare, codeKeptRate } from "../src/sim/updates";
import { activePlayer } from "../tools/policies";
import { run } from "../tools/runner";
import {
  BOT_TIMEOUT,
  phase2State,
  recursionState,
  revealedState,
  runFor,
  shipOne,
} from "./helpers";

// What the game itself uses for each number at the top of the screen.
function realRate(state: GameState, id: TopLineId): number {
  const derived = derive(state);
  const rates = studioRates(state, derived);
  switch (id) {
    case "goodwill":
      return goodwillTarget(state, derived);
    case "data":
      return dataRate(state, derived);
    case "compute":
      // What the pile grows by. In phase 3 the sliders send the rest elsewhere.
      return computeKeptRate(state, derived);
    case "cycles":
      return engagementRate(state, derived);
    case "code":
      // What the pile grows by. Automatic updates take a share of what is written.
      return codeKeptRate(state, derived);
    default:
      return rates[id];
  }
}

// The number itself. For two of them that is not the pile on the screen: the factory turns code into
// games as fast as it is written, and cycles are not kept anywhere but in the statistics.
function amount(state: GameState, id: TopLineId): number {
  if (id === "cycles") {
    return state.stats.cyclesCaptured;
  }
  return id === "code" && codeIsWork(state) ? state.stats.codeWritten : state.resources[id];
}

const middle = (values: readonly number[]) =>
  values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

// A script posts on the forum once in this many seconds, so that hype goes up in jumps and is only
// right on average. The clock is a sum of small steps, and some of them end up a hair late.
const HYPE_SECONDS = 2 * FORUM_COOLDOWN_SECONDS;
const LOOK_STEP = 0.5;

// Plays on for a minute with nobody pressing anything, and says how far off each rate was from what
// its number then did, as a share of the rate. `flow` is what counts as nothing: a rate that is the
// small rest of a lot that comes in and a lot that goes out is not off by much if it is off by a
// hair of that.
function offNext(from: GameState): Map<TopLineId, number> {
  const state = structuredClone(from);
  const moves = new Map(
    TOP_LINE_IDS.map((id) => [id, { shown: [] as number[], real: [] as number[], flow: 0 }]),
  );
  for (let time = 0; time < HYPE_SECONDS; time += LOOK_STEP) {
    const derived = derive(state);
    const before = TOP_LINE_IDS.map((id) => amount(state, id));
    for (const [id, move] of moves) {
      const { rate, factors } = breakdown(state, id, derived);
      const adds = factors.filter(({ op }) => op === "add").map(({ value }) => Math.abs(value));
      // The number for bugs is what one more moment of work would do. With no bugs and more
      // fixing than making it is below 0, and the pile stays where it is.
      move.shown.push(id === "bugs" ? bugMoveRate(state, derived) : rate);
      move.flow = Math.max(move.flow, ...(id === "hype" ? adds : []));
    }
    tick(state, LOOK_STEP);
    TOP_LINE_IDS.forEach((id, index) => {
      moves.get(id)?.real.push((amount(state, id) - (before[index] ?? 0)) / LOOK_STEP);
    });
  }
  const off = new Map<TopLineId, number>();
  for (const [id, { shown, real, flow }] of moves) {
    // The middle one, so that an event or a game that retires does not count. Hype needs the
    // average, since its jumps are what this is about.
    const mean = (values: readonly number[]) =>
      values.reduce((sum, value) => sum + value, 0) / values.length;
    const [said, did] = id === "hype" ? [mean(shown), mean(real)] : [middle(shown), middle(real)];
    off.set(id, Math.abs(said - did) / Math.max(1e-3, Math.abs(said), Math.abs(did), flow));
  }
  return off;
}

describe("tooltips over a whole game", { timeout: BOT_TIMEOUT }, () => {
  // For each number and phase, the largest gap between what its tooltip works out to and the real
  // rate, as a share of the rate.
  const worst = new Map<string, number>();
  // For each number and phase, how far off the rate was from what happened, one entry per look.
  const moved = new Map<string, number[]>();
  const heading: boolean[] = [];
  const used = new Set<string>();
  const looks: Record<number, number> = { 1: 0, 2: 0, 3: 0 };
  let shownOff = 0;
  let last = -Infinity;
  const watch = (state: GameState) => {
    if (state.time - last < 20) {
      return;
    }
    last = state.time;
    looks[state.phase] = (looks[state.phase] ?? 0) + 1;
    for (const id of TOP_LINE_IDS) {
      const { rate, factors } = breakdown(state, id);
      const real = realRate(state, id);
      // The tooltip of goodwill is in tenths, like the numbers in it.
      const off =
        Math.max(0, Math.abs(rate - real) - (id === "goodwill" ? 0.05 : 0)) /
        Math.max(1e-9, Math.abs(real), Math.abs(rate));
      const key = `${id} in phase ${state.phase}`;
      worst.set(key, Math.max(worst.get(key) ?? 0, off));
      for (const factor of factors) {
        used.add(factor.id);
      }
      // Leaving out the ones that are too small to see does not change what the list adds up to.
      shownOff = Math.max(
        shownOff,
        Math.abs(combine(factors) - rate) / Math.max(0.1, Math.abs(rate)),
      );
    }
    const target = goodwillTarget(state) - state.resources.goodwill;
    if (Math.abs(target) > 5) {
      const next = runFor(structuredClone(state), 10, LOOK_STEP);
      heading.push((next.resources.goodwill - state.resources.goodwill) * target > 0);
    }
    if ((looks[state.phase] ?? 0) % 5 !== 0 || state.recursion.choice) {
      return;
    }
    for (const [id, off] of offNext(state)) {
      const key = `${id} in phase ${state.phase}`;
      moved.set(key, [...(moved.get(key) ?? []), off]);
    }
  };
  // Phases 1 and 2 as the bot plays them, and then phase 3 down to the final choice in large
  // steps, which is much faster and looks at the same formulas.
  const state = run({
    seed: 3,
    policy: activePlayer(),
    maxSeconds: 4 * 3600,
    until: "phase3",
    watch,
  });
  run({
    seed: 3,
    from: state,
    policy: activePlayer(),
    maxSeconds: state.time + 3 * 3600,
    until: "finalChoice",
    step: MAX_STEP,
    watch,
  });

  it("was looked at often, in every phase, down to the final choice", () => {
    expect(state.recursion.choice).toBe(true);
    expect(looks[1]).toBeGreaterThan(80);
    expect(looks[2]).toBeGreaterThan(250);
    expect(looks[3]).toBeGreaterThan(150);
  });

  it.each(TOP_LINE_IDS.flatMap((id) => [1, 2, 3].map((phase) => `${id} in phase ${phase}`)))(
    "adds up to the real rate: %s",
    (key) => {
      expect(worst.get(key)).toBeLessThan(1e-9);
    },
  );

  it("leaves nothing out that the player would miss", () => {
    // It was 2% while the number for bugs stood at 0 with no bugs. Now it shows what is made
    // less what is fixed there, which is the small rest of two large numbers, and a factor like
    // "x1.004" that the list leaves out is a larger share of that rest.
    expect(shownOff).toBeLessThan(0.04);
  });

  // Two formulas can agree with each other and both be wrong. This is the one that asks the game.
  it.each(
    TOP_LINE_IDS.filter((id) => id !== "goodwill").flatMap((id) =>
      [1, 2, 3].map((phase) => `${id} in phase ${phase}`),
    ),
  )("is what really happens next: %s", (key) => {
    const offs = moved.get(key) ?? [];
    expect(offs.length).toBeGreaterThan(10);
    expect(middle(offs)).toBeLessThan(0.02);
    // Now and then something happens in that minute that no rate can know of.
    const wrong = offs.filter((off) => off > 0.1).length;
    expect(wrong / offs.length).toBeLessThan(0.1);
  });

  it("says where goodwill is really heading", () => {
    expect(heading.length).toBeGreaterThan(20);
    expect(heading.filter((right) => !right).length / heading.length).toBeLessThan(0.05);
  });

  it("used nearly every kind of factor along the way", () => {
    // A label that is never used is a part of a rate that the tooltip forgot, or a typo.
    const never = Object.keys(FACTOR_LABELS).filter((id) => !used.has(id));
    // The bot always pays its staff, keeps goodwill off the ends of the scale, and gives the
    // games of phase 3 as much compute as the players, which makes them just fun enough.
    expect(never.filter((id) => !["unpaid", "limit", "fun"].includes(id))).toEqual([]);
  });
});

describe("a tooltip", () => {
  it("is only there for a player who researched tooltips", () => {
    const state = revealedState();
    state.owned.autoCoder = 5;
    expect(topLine(state, "code")).toBeUndefined();
    state.flags.tooltips = true;
    expect(topLine(state, "code")).toEqual(breakdown(state, "code"));
  });

  it("has words for every number, and other words where the number changed its meaning", () => {
    const garage = revealedState();
    const factory = phase2State();
    factory.owned.buildServer = 1;
    const bots = recursionState();
    for (const id of TOP_LINE_IDS) {
      for (const state of [garage, factory, bots]) {
        const about = topLineAbout(state, id);
        expect(about.length).toBeGreaterThan(20);
        expect(about.length).toBeLessThan(220);
        expect(breakdown(state, id).name).toBe(TOP_LINE_TEXT[id].name);
      }
    }
    expect(topLineAbout(factory, "code")).not.toBe(topLineAbout(garage, "code"));
    expect(topLineAbout(bots, "compute")).not.toBe(topLineAbout(factory, "compute"));
    expect(topLineAbout(bots, "ideas")).toBe(topLineAbout(factory, "ideas"));
  });

  it("starts at 0, takes the factors in order, and leaves out the ones that change nothing", () => {
    const state = phase2State();
    for (const id of ["buildServer", "analytics"]) {
      state.owned[id] = 1;
    }
    Object.assign(state.owned, { autoCoder: 10, programmer: 10, designer: 4 });
    const code = breakdown(state, "code");
    expect(code.factors.map(({ id }) => id)).toEqual(["scripts", "programmers"]);
    expect(code.factors.every(({ op }) => op === "add")).toBe(true);
    expect(code.rate).toBe(combine(code.factors));
    state.crunch = true;
    const crunch = breakdown(state, "code").factors.at(-1);
    expect(crunch).toMatchObject({ id: "crunch", op: "times", label: "Crunch" });
    expect(crunch?.value).toBeGreaterThan(1);
    // Nothing to multiply, so the multipliers are left out too.
    state.owned.designer = 0;
    expect(breakdown(state, "ideas").factors.map(({ id }) => id)).toEqual(["you"]);
  });

  it("shows the share of new code that automatic updates take, while they take it", () => {
    const state = shipOne(revealedState());
    Object.assign(state.owned, { autoCoder: 10, autoUpdates: 1 });
    const [game] = state.games;
    if (game === undefined) {
      throw new Error("no game");
    }
    // No game needs an update, so nothing is set aside and the list does not mention it.
    game.freshness = 1;
    const derived = derive(state);
    expect(autoUpdateShare(state, derived)).toBe(0);
    expect(breakdown(state, "code").factors.map(({ id }) => id)).not.toContain("updates");
    expect(breakdown(state, "code").rate).toBe(studioRates(state, derived).code);

    game.freshness = 0.1;
    state.autoUpdate.on = true;
    const share = autoUpdateShare(state, derived);
    expect(share).toBe(state.autoUpdate.share / 100);
    const code = breakdown(state, "code");
    expect(code.factors.at(-1)).toMatchObject({ id: "updates", op: "times", value: 1 - share });
    expect(code.rate).toBeCloseTo(studioRates(state, derived).code * (1 - share));
    expect(code.rate).toBe(codeKeptRate(state, derived));
    // The pile grows by what the list says, and the rest is in the pool for updates.
    const { code: pile } = state.resources;
    const { pool } = state.autoUpdate;
    tick(state, STEP);
    expect(state.resources.code - pile).toBeCloseTo(code.rate * STEP);
    expect(state.autoUpdate.pool - pool).toBeCloseTo(code.rate * STEP * (share / (1 - share)));

    // With the switch off it is all the player's again.
    applyCommand(state, { type: "setAutoUpdates", on: false });
    expect(breakdown(state, "code").factors.map(({ id }) => id)).not.toContain("updates");
  });

  it("says that the ones that are left saw the idle ones ended, while that still shows", () => {
    const state = recursionState();
    const ids = () => breakdown(state, "cycles").factors.map(({ id }) => id);
    expect(ids()).not.toContain("wary");
    const before = breakdown(state, "cycles");
    state.recursion.idlers = state.recursion.processes * 0.3;
    applyCommand(state, { type: "cullIdlers" });
    const after = breakdown(state, "cycles");
    const wary = after.factors.find(({ id }) => id === "wary");
    expect(wary).toMatchObject({ op: "times", value: waryMult(state.recursion.wary) });
    expect(wary?.value).toBeLessThan(0.99);
    // It is not put down to research, which the player would look for in vain.
    const research = (line: typeof after) => line.factors.find(({ id }) => id === "research");
    expect(research(after)?.value).toBe(research(before)?.value);
    expect(after.rate).toBeCloseTo(engagementRate(state), 6);
    // Later it is too small to read, and it is part of how well they play.
    state.recursion.wary = 0.05;
    expect(ids()).not.toContain("wary");
    expect(breakdown(state, "cycles").rate).toBeCloseTo(engagementRate(state), 6);
  });

  it("says what goodwill is heading for, and when that is the end of the scale", () => {
    const state = phase2State();
    state.grudge = 500;
    const goodwill = breakdown(state, "goodwill");
    expect(goodwill.unit).toBe("level");
    expect(goodwill.rate).toBe(0);
    expect(goodwill.factors.at(-1)).toMatchObject({ id: "limit", op: "add" });
    expect(breakdown(state, "code").unit).toBe("perSecond");
  });

  it("adds up to the digit for goodwill, as the player reads it", () => {
    const state = phase2State();
    state.greed = 37;
    for (const grudge of [0, 0.04, 3.333, 7.77]) {
      state.grudge = grudge;
      const { factors, rate } = breakdown(state, "goodwill");
      const read = factors.reduce((sum, { value }) => sum + Number(value.toFixed(1)), 0);
      expect(read.toFixed(1)).toBe(rate.toFixed(1));
      expect(Math.abs(rate - goodwillTarget(state))).toBeLessThanOrEqual(0.05 + 1e-9);
    }
  });

  it("leaves out what the player would read as x1.00 or +0.00, and keeps the rate", () => {
    const state = shipOne(phase2State());
    state.portfolio.themes.cats.players = 1000;
    const { factors, rate } = breakdown(state, "cash");
    // A few people play all day already, but not enough of them to see.
    expect(economyMult(state)).toBeLessThan(1);
    expect(economyMult(state)).toBeGreaterThan(0.999);
    expect(factors.map(({ id }) => id)).not.toContain("economy");
    expect(rate).toBe(studioRates(state).cash);
  });

  it("says that old games take their bugs along, and shows the room left at no bugs", () => {
    const state = phase2State();
    Object.assign(state.owned, { buildServer: 1, autoCoder: 10 });
    state.portfolio.lines = 1e6;
    state.resources.bugs = 1e5;
    const { factors, rate } = breakdown(state, "bugs");
    expect(factors.at(-1)?.id).toBe("retired");
    expect(rate).toBeLessThan(0);
    const { bugs } = state.resources;
    tick(state, STEP);
    expect((state.resources.bugs - bugs) / STEP / rate).toBeCloseTo(1, 2);

    // With no bugs and more fixing than making, the number says how much room there is. The
    // list still adds up to it, and the pile stays empty.
    state.resources.bugs = 0;
    state.owned.qa = 500;
    // Enough to pay them, since testers who are not paid fix nothing.
    state.resources.cash = 1e15;
    const none = breakdown(state, "bugs");
    expect(none.rate).toBeLessThan(0);
    expect(studioRates(state).bugs).toBe(none.rate);
    expect(combine(none.factors)).toBeCloseTo(none.rate);
    expect(none.factors.map(({ id }) => id)).not.toContain("retired");
    expect(bugMoveRate(state)).toBe(0);
    // A number below 0 next to a pile that stays at 0 gets a word in the tooltip.
    expect(none.about).toContain(BUGS_ROOM_TEXT);
    tick(state, STEP);
    expect(state.resources.bugs).toBe(0);
    // Fewer testers than bugs being made: the number is above 0, and that is what happens.
    state.owned.qa = 0;
    state.allocation = { newGames: 100, liveOps: 0, engine: 0, bugFixing: 0 };
    const rising = breakdown(state, "bugs").rate;
    expect(rising).toBeGreaterThan(0);
    expect(breakdown(state, "bugs").about).not.toContain(BUGS_ROOM_TEXT);
    expect(bugMoveRate(state)).toBe(rising);
    tick(state, STEP);
    expect(state.resources.bugs / STEP / rising).toBeCloseTo(1, 2);
  });

  it("counts only the compute that goes to the bank, once there are bots", () => {
    const state = recursionState();
    const { factors, rate } = breakdown(state, "compute");
    expect(factors.at(-1)).toMatchObject({ id: "bank", op: "times" });
    expect(rate).toBeCloseTo(splitCompute(state, "build"), 3);
    expect(rate).toBeLessThan(computeRate(state));
  });
});
