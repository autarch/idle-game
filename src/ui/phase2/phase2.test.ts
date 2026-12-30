import { describe, expect, it } from "vitest";
import { JOB_IDS } from "../../sim/state";
import { moveSlider, type Shares, SliderHand, wholeShares } from "./allocation";
import { decades } from "./decades";
import { endlessProject } from "./endlessResearch";
import { outlook, withoutPeak } from "./forecast";

const sum = (shares: Shares) => JOB_IDS.reduce((total, id) => total + shares[id], 0);

describe("the sliders", () => {
  const shares: Shares = { newGames: 60, liveOps: 20, engine: 20, bugFixing: 0 };

  it("takes from the others in proportion, and always adds up to 100", () => {
    const moved = moveSlider(shares, "newGames", 20, () => true);
    expect(moved).toEqual({ newGames: 20, liveOps: 40, engine: 40, bugFixing: 0 });
  });

  it("shares evenly when the others have nothing", () => {
    const all: Shares = { newGames: 100, liveOps: 0, engine: 0, bugFixing: 0 };
    const moved = moveSlider(all, "newGames", 40, (job) => job !== "bugFixing");
    expect(moved).toEqual({ newGames: 40, liveOps: 30, engine: 30, bugFixing: 0 });
  });

  it("gives nothing to a locked job, and all to the only one there is", () => {
    expect(moveSlider(shares, "newGames", 10, (job) => job === "newGames").newGames).toBe(100);
  });

  it("gives the others their balance back when a drag goes to the end and returns", () => {
    const hand = new SliderHand();
    const start: Shares = { newGames: 60, liveOps: 30, engine: 10, bugFixing: 0 };
    let now = start;
    for (const value of [80, 100, 100, 60]) {
      now = hand.move(now, "newGames", value, () => true);
    }
    expect(now).toEqual(start);
  });

  it("starts from what is there now for another slider, or after a change from outside", () => {
    const hand = new SliderHand();
    const all = hand.move(shares, "newGames", 100, () => true);
    expect(hand.move(all, "engine", 40, () => true).newGames).toBe(60);
    hand.move(shares, "newGames", 100, () => true);
    const other: Shares = { newGames: 50, liveOps: 0, engine: 50, bugFixing: 0 };
    expect(hand.move(other, "newGames", 20, () => true).engine).toBe(80);
  });

  it("shows whole numbers that add up to 100", () => {
    const thirds: Shares = { newGames: 100 / 3, liveOps: 100 / 3, engine: 100 / 3, bugFixing: 0 };
    expect(sum(wholeShares(thirds))).toBe(100);
    expect(wholeShares(thirds).bugFixing).toBe(0);
    expect(wholeShares(shares)).toEqual(shares);
  });
});

describe("the attention meter", () => {
  it("fills one box for each power of ten", () => {
    const fills = (progress: number) => decades(progress).map(({ fill }) => +fill.toFixed(2));
    expect(fills(0)).toEqual([0, 0, 0, 0, 0]);
    expect(fills(0.0001)).toEqual([1, 0, 0, 0, 0]);
    expect(fills(0.00316)).toEqual([1, 1, 0.5, 0, 0]);
    expect(fills(1)).toEqual([1, 1, 1, 1, 1]);
  });
});

describe("the forecast", () => {
  it("says where demand goes and when it is best", () => {
    const points = [0, 60, 120, 180].map((at) => ({ in: at, demand: 1 + Math.min(at, 120) / 100 }));
    expect(outlook(points)).toEqual({ trend: "up", peak: { in: 120, demand: 2.2 } });
    expect(outlook(points.map((point) => ({ ...point, demand: 1 })))).toEqual({
      trend: "flat",
      peak: null,
    });
    expect(outlook([])).toEqual({ trend: "flat", peak: null });
  });
});

describe("a theme with no better moment ahead", () => {
  const says = (...demand: number[]) =>
    withoutPeak(demand.map((value, index) => ({ in: index * 60, demand: value })));

  it("is only at its peak if it goes down later, and falling if it goes down now", () => {
    expect(says(1, 0.8, 0.5)).toBe("falling");
    expect(says(1.3, 1.29, 0.9)).toBe("at its peak now");
    expect(says(1.3, 1.37, 0.9)).toBe("almost at its peak");
    expect(says(1, 1, 1)).toBe("steady");
  });
});

describe("the research with no end", () => {
  it("has something for every place in the list, the same each time", () => {
    for (let index = 0; index < 200; index++) {
      expect(endlessProject(index).name).not.toBe("");
      expect(endlessProject(index)).toEqual(endlessProject(index));
    }
  });
});
