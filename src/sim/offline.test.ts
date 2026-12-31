import { describe, expect, it } from "vitest";
import { BOT_TIMEOUT, revealedState, shipOne } from "../../tests/helpers";
import { OFFLINE_MAX_SECONDS, OFFLINE_WORK_SECONDS } from "./content/offline";
import { advance, applyOffline } from "./offline";
import { createInitialState, type GameState, staffCount } from "./state";

describe("advance", () => {
  it("runs whole steps and hands back the rest", () => {
    const state = createInitialState(1);
    expect(advance(state, 0.25)).toBeCloseTo(0.05);
    expect(state.time).toBeCloseTo(0.2);
  });

  it("does not lose time when called with many small amounts", () => {
    const state = createInitialState(1);
    let left = 0;
    for (let i = 0; i < 6000; i++) {
      left = advance(state, left + 0.016);
    }
    expect(state.time + left).toBeCloseTo(96);
  });

  it("does all of a long gap over several calls", { timeout: BOT_TIMEOUT }, () => {
    const state = createInitialState(1);
    let left = 8 * 3600;
    let calls = 0;
    while (left >= 0.1) {
      left = advance(state, left, 2000);
      calls += 1;
    }
    expect(state.time).toBeCloseTo(8 * 3600);
    expect(calls).toBeLessThan(20);
  });
});

describe("applyOffline", () => {
  // A studio in the middle of phase 1.
  function studio(): GameState {
    const state = shipOne(shipOne(revealedState()));
    state.flags.offlineProgress = true;
    Object.assign(state.owned, { autoCoder: 10, programmer: 5, designer: 2 });
    state.resources.cash = 500;
    return state;
  }

  it("does nothing without the research", () => {
    const state = shipOne(createInitialState(1));
    applyOffline(state, 3600);
    expect(state.time).toBe(0);
  });

  it("pays out and says so with the research", () => {
    const state = shipOne(createInitialState(1));
    state.flags.offlineProgress = true;
    applyOffline(state, 3600);
    expect(state.resources.cash).toBeGreaterThan(1);
    expect(state.stats.offlineSeconds).toBe(3600);
    expect(state.log.at(-1)?.text).toContain("while you were away");
  });

  it("has a limit, and ignores a clock that went backwards", { timeout: BOT_TIMEOUT }, () => {
    const state = shipOne(createInitialState(1));
    state.flags.offlineProgress = true;
    applyOffline(state, -100);
    applyOffline(state, Number.NaN);
    expect(state.time).toBe(0);
    applyOffline(state, OFFLINE_MAX_SECONDS * 10);
    expect(state.time).toBeCloseTo(OFFLINE_MAX_SECONDS);
  });

  // A night of time away is many ticks, and takes seconds when the whole suite runs.
  it("stops the staff after a while, so a night away does not skip the phase", {
    timeout: BOT_TIMEOUT,
  }, () => {
    const [short, long] = [studio(), studio()];
    applyOffline(short, OFFLINE_WORK_SECONDS);
    applyOffline(long, OFFLINE_MAX_SECONDS);
    expect(short.resources.code).toBeGreaterThan(1000);
    expect(long.resources.code).toBeCloseTo(short.resources.code, 0);
    expect(long.resources.ideas).toBeCloseTo(short.resources.ideas, 1);
  });

  it("never costs cash or staff, and shows no ads", () => {
    const state = studio();
    state.crunch = true;
    state.tiredness = 1;
    state.flags.interstitialAds = true;
    state.flags.lootBoxes = true;
    const staff = staffCount(state);
    applyOffline(state, OFFLINE_MAX_SECONDS);
    expect(state.resources.cash).toBeGreaterThanOrEqual(500);
    expect(staffCount(state)).toBe(staff);
    expect(state).toMatchObject({ crunch: false, ad: null, loot: { crates: 0 } });
  });
});
