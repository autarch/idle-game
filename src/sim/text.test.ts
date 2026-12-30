import { describe, expect, it } from "vitest";
import { createInitialState } from "./state";
import {
  chooseLine,
  fill,
  hashText,
  pickLine,
  RECENT_KEPT,
  remember,
  saidLately,
  usedLately,
} from "./text";

const LINES = Array.from({ length: 40 }, (_, index) => `Line ${index} about {game}.`);

describe("fill", () => {
  it("fills in the blanks it knows and leaves the rest", () => {
    expect(fill("{a} and {b}", { a: "One" })).toBe("One and {b}");
  });

  it("does not put two periods after a name that ends in one", () => {
    expect(fill("You shipped {game}. It is out.", { game: "Tea Inc." })).toBe(
      "You shipped Tea Inc. It is out.",
    );
    expect(fill("{game}, update 4.", { game: "Tea Inc." })).toBe("Tea Inc., update 4.");
    expect(fill("Wait... {game}.", { game: "What" })).toBe("Wait... What.");
  });
});

describe("lines that do not come back soon", () => {
  it("uses every line before it uses one again", () => {
    const state = createInitialState(1);
    const first = LINES.map(() => pickLine(state, "test", LINES, LINES.length));
    expect(new Set(first).size).toBe(LINES.length);
  });

  it("waits for as many other lines as it was told to keep", () => {
    const state = createInitialState(2);
    const picked = Array.from({ length: 500 }, () => pickLine(state, "test", LINES));
    picked.forEach((line, index) => {
      expect(picked.slice(Math.max(0, index - RECENT_KEPT), index)).not.toContain(line);
    });
    expect(state.text.recent.test).toHaveLength(RECENT_KEPT);
  });

  it("brings back the line from longest ago when the list is shorter than the memory", () => {
    const state = createInitialState(3);
    const few = LINES.slice(0, 5);
    const picked = Array.from({ length: 50 }, () => pickLine(state, "test", few));
    picked.forEach((line, index) => {
      // With five lines, the same one comes every fifth time and never sooner.
      expect(picked.slice(Math.max(0, index - 4), index)).not.toContain(line);
    });
    expect(pickLine(state, "one", ["Only."])).toBe("Only.");
    expect(pickLine(state, "one", ["Only."])).toBe("Only.");
    expect(() => pickLine(state, "none", [])).toThrow();
  });

  it("keeps a memory for each kind, and shares it between lists of one kind", () => {
    const state = createInitialState(4);
    const [a, b] = [LINES.slice(0, 20), LINES.slice(20)];
    for (let index = 0; index < 20; index++) {
      pickLine(state, "shared", a, 40);
    }
    // Every line of the first list was used, so the kind only has the second list left.
    expect(a.filter((line) => !usedLately(state, "shared", line))).toEqual([]);
    expect(b).toContain(pickLine(state, "shared", LINES, 40));
    expect(a.filter((line) => usedLately(state, "other", line))).toEqual([]);
  });

  it("can choose without remembering, and remember without choosing", () => {
    const state = createInitialState(5);
    const line = chooseLine(state, "test", LINES);
    expect(usedLately(state, "test", line)).toBe(false);
    remember(state, "test", line, 3);
    expect(usedLately(state, "test", line)).toBe(true);
    expect(usedLately(state, "test", line, 1)).toBe(true);
    for (const other of ["a", "b"]) {
      remember(state, "test", other, 3);
    }
    expect(usedLately(state, "test", line, 1)).toBe(false);
    expect(usedLately(state, "test", line)).toBe(true);
    remember(state, "test", "c", 3);
    expect(usedLately(state, "test", line)).toBe(false);
    expect(state.text.recent.test).toEqual(["a", "b", "c"].map(hashText));
  });

  it("draws from the stream for words, and never from the one for rules", () => {
    const state = createInitialState(6);
    const rules = state.rng;
    pickLine(state, "test", LINES);
    expect(state.rng).toBe(rules);
  });

  it("tells texts apart by a small number", () => {
    expect(hashText("a")).not.toBe(hashText("b"));
    expect(hashText("abc")).toBe(hashText("abc"));
    expect(Number.isInteger(hashText("abc"))).toBe(true);
    expect(new Set(LINES.map(hashText)).size).toBe(LINES.length);
  });

  it("knows if a kind of line was said a moment ago", () => {
    const state = createInitialState(7);
    expect(saidLately(state, "test", 10)).toBe(false);
    expect(saidLately(state, "test", 10)).toBe(true);
    state.time = 9;
    expect(saidLately(state, "test", 10)).toBe(true);
    state.time = 10;
    expect(saidLately(state, "test", 10)).toBe(false);
    // After "Ship it" the clock starts again, and the old time must not block the line for good.
    state.time = 0;
    expect(saidLately(state, "test", 10)).toBe(false);
  });
});
