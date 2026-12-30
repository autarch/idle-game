import { describe, expect, it } from "vitest";
import { phase2State } from "../../tests/helpers";
import { derive } from "../sim/derived";
import { studioRates } from "../sim/rates";
import { createGame, createInitialState } from "../sim/state";
import { EngineHistory, PlayerHistory, RECENT_SECONDS, StudioHistory } from "./history";
import { logScale } from "./shared/logScale";
import { changeText, trendText } from "./trend";

const stateWithGame = () => {
  const state = createInitialState(1);
  state.games.push(createGame({ id: 7, name: "Slugs", shippedAt: 0, size: 1, quality: 1 }));
  return state;
};

describe("PlayerHistory", () => {
  it("keeps the whole life of a game in a limited number of points", () => {
    const state = stateWithGame();
    const history = new PlayerHistory();
    for (let time = 0; time < 2000; time++) {
      state.time = time;
      for (const game of state.games) {
        game.players = time;
      }
      history.sample(state);
    }
    const points = history.of(7);
    expect(points.length).toBeLessThanOrEqual(60);
    expect(points[0]).toEqual({ time: 0, value: 0 });
    expect(points.at(-1)?.time).toBeGreaterThan(1800);
  });

  it("starts again when another save is loaded", () => {
    const history = new PlayerHistory();
    history.sample(stateWithGame());
    history.sample(createInitialState(2));
    expect(history.of(7)).toEqual([]);
  });
});

describe("EngineHistory", () => {
  it("says how fast the engine got better, once it has seen enough", () => {
    const state = createInitialState(1);
    const history = new EngineHistory();
    history.sample(state);
    state.time = 5;
    expect(history.growthPerMinute(state)).toBeNull();
    state.time = 30;
    expect(history.growthPerMinute(state)).toBe(0);
    state.portfolio.engine += 1e9;
    expect(history.growthPerMinute(state)).toBeGreaterThan(0);
  });
});

describe("StudioHistory", () => {
  const sampler = () => {
    const state = phase2State();
    const history = new StudioHistory();
    const sample = () => history.sample(state, studioRates(state, derive(state)));
    return { state, history, sample };
  };

  it("keeps the last few minutes and the whole session in a limited number of points", () => {
    const { state, history, sample } = sampler();
    const start = state.time;
    for (let second = 0; second <= 5000; second++) {
      state.time = start + second;
      state.resources.cash = second;
      state.portfolio.themes.cats.players = second;
      sample();
    }
    for (const id of ["cash", "theme-cats"] as const) {
      const recent = history.recent(id);
      expect(recent.length).toBeGreaterThan(30);
      expect(recent.length).toBeLessThanOrEqual(62);
      expect(recent[0]?.value).toBeGreaterThanOrEqual(5000 - RECENT_SECONDS - 10);
      expect(recent.at(-1)?.value).toBeGreaterThan(4990);
    }
    const whole = history.whole("cash");
    expect(whole.length).toBeLessThanOrEqual(121);
    expect(whole[0]).toEqual({ time: start, value: 0 });
    expect(whole.at(-1)?.value).toBe(5000);
  });

  it("goes by sim time and not by how often the page is drawn", () => {
    const { state, history, sample } = sampler();
    for (let draw = 0; draw < 100; draw++) {
      sample();
    }
    expect(history.recent("cash")).toHaveLength(1);
    expect(history.whole("cash")).toHaveLength(1);
    state.time += 10;
    sample();
    expect(history.recent("cash")).toHaveLength(2);
  });

  it("keeps the climb and the cash as they were when phase 3 starts", () => {
    const { state, history, sample } = sampler();
    for (const theme of Object.values(state.portfolio.themes)) {
      theme.players = 1e8;
    }
    sample();
    const { attention, cash } = {
      attention: history.whole("attention"),
      cash: history.whole("cash"),
    };
    expect(attention).toHaveLength(1);
    state.phase = 3;
    state.resources.cash = 0;
    state.time += 100;
    sample();
    expect(history.whole("attention")).toEqual(attention);
    expect(history.whole("cash")).toEqual(cash);
    expect(history.whole("players")).toHaveLength(2);
  });

  it("starts again when another save is loaded", () => {
    const { history, sample } = sampler();
    sample();
    const other = createInitialState(2);
    history.sample(other, studioRates(other, derive(other)));
    expect(history.recent("theme-cats")).toEqual([]);
    expect(history.recent("cash")).toHaveLength(1);
  });
});

describe("logScale", () => {
  it("has whole powers of ten on both edges and never goes below the floor", () => {
    const { ticks, place } = logScale([0, 5, 80_000], 1, 4);
    expect(ticks).toEqual([1, 100, 10_000, 1_000_000]);
    expect(place(0)).toBe(0);
    expect(place(1000)).toBeCloseTo(0.5);
  });
});

describe("trends in words", () => {
  const line = (...values: number[]) => values.map((value, i) => ({ time: i * 60, value }));

  it("says where the line ends up and what it does now", () => {
    expect(trendText("Cash", line(1, 5, 2), String)).toBe(
      "Cash: from 1 to 2 in the last 2:00, now going down",
    );
    expect(trendText("Cash", line(1, 5, 5), String)).toContain("now steady");
  });

  it("says how much changed, unless there is nothing to compare with", () => {
    expect(changeText(line(100, 112))).toBe("+12%");
    expect(changeText(line(100, 50))).toBe("-50%");
    expect(changeText(line(100, 320))).toBe("x3.2");
    expect(changeText(line(0, 5))).toBeNull();
  });
});
