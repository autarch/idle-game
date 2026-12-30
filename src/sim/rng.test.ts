import { describe, expect, it } from "vitest";
import { GAME_MIDDLES, GAME_PREFIXES, GAME_SUFFIXES } from "./content/names";
import { newGameName, newPersonName } from "./names";
import {
  happened,
  nextRandom,
  nextTextRandom,
  pickOne,
  pickText,
  randomInt,
  textChance,
  textInt,
  textSeed,
} from "./rng";
import { createInitialState } from "./state";

function take<T>(count: number, make: () => T): T[] {
  return Array.from({ length: count }, make);
}

describe("rng", () => {
  it("gives the same numbers for the same seed and others for another seed", () => {
    const [a, b, c] = [1, 1, 2].map((seed) => {
      const state = createInitialState(seed);
      return take(20, () => nextRandom(state));
    });
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it("stays from 0 up to 1 and is spread out evenly", () => {
    const state = createInitialState(3);
    const values = take(10_000, () => nextRandom(state));
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...values)).toBeLessThan(1);
    expect(values.reduce((sum, value) => sum + value, 0) / values.length).toBeCloseTo(0.5, 1);
  });

  it("can pick every item, the last one included", () => {
    const state = createInitialState(4);
    expect(new Set(take(200, () => pickOne(state, ["a", "b", "c"])))).toEqual(
      new Set(["a", "b", "c"]),
    );
    expect(new Set(take(200, () => randomInt(state, 1, 3)))).toEqual(new Set([1, 2, 3]));
  });

  it("makes events about as often with small steps as with large ones", () => {
    const state = createInitialState(5);
    const countIn = (steps: number, dt: number) =>
      take(steps, () => happened(state, 0.05, dt)).filter(Boolean).length;
    expect(countIn(100_000, 0.1) / 500).toBeCloseTo(1, 0);
    expect(countIn(10_000, 1) / 500).toBeCloseTo(1, 0);
  });
});

describe("the stream for words", () => {
  it("is another stream, and neither one moves the other", () => {
    const state = createInitialState(7);
    expect(state.text.rng).toBe(textSeed(7));
    expect(state.text.rng).not.toBe(state.rng);
    const rules = state.rng;
    const words = take(50, () => nextTextRandom(state));
    expect(state.rng).toBe(rules);
    const before = state.text.rng;
    const numbers = take(50, () => nextRandom(state));
    expect(state.text.rng).toBe(before);
    expect(words).not.toEqual(numbers);
    // The same seed gives the same words, and the next seed gives others.
    const again = createInitialState(7);
    expect(take(50, () => nextTextRandom(again))).toEqual(words);
    const next = createInitialState(8);
    expect(take(50, () => nextTextRandom(next))).not.toEqual(words);
  });

  it("is spread out evenly, and its helpers can pick every item", () => {
    const state = createInitialState(8);
    const values = take(10_000, () => nextTextRandom(state));
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...values)).toBeLessThan(1);
    expect(values.reduce((sum, value) => sum + value, 0) / values.length).toBeCloseTo(0.5, 1);
    expect(new Set(take(200, () => pickText(state, ["a", "b", "c"])))).toEqual(
      new Set(["a", "b", "c"]),
    );
    expect(new Set(take(200, () => textInt(state, 1, 3)))).toEqual(new Set([1, 2, 3]));
    expect(take(2000, () => textChance(state, 0.25)).filter(Boolean).length).toBeGreaterThan(400);
    expect(textChance(state, 0)).toBe(false);
    expect(textChance(state, 1)).toBe(true);
    expect(() => pickText(state, [])).toThrow();
    // Seeds that are close together do not start close together.
    const starts = [1, 2, 3, 4, 5].map((seed) => nextTextRandom(createInitialState(seed)));
    expect(new Set(starts.map((value) => Math.floor(value * 10))).size).toBeGreaterThan(2);
  });
});

describe("names", () => {
  // This makes 40,000 names, which is slow when every other test is running too.
  it("never repeats a name, even after using up every combination", { timeout: 60_000 }, () => {
    const state = createInitialState(6);
    const count = GAME_PREFIXES.length * GAME_MIDDLES.length * GAME_SUFFIXES.length * 2;
    expect(new Set(take(count, () => newGameName(state))).size).toBe(count);
    expect(new Set(take(500, () => newPersonName(state))).size).toBe(500);
  });
});
