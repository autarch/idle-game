import { describe, expect, it } from "vitest";
import { phase2State, runFor } from "../../tests/helpers";
import { endsWell, problemsIn } from "../../tests/text-checks";
import {
  ATTENTION_HEADLINES,
  type HeadlineGroup,
  OTHER_HEADLINES,
  RECURSION_HEADLINES,
} from "./content/headlines";
import type { GameState } from "./state";
import { fill } from "./text";

const GROUPS: readonly HeadlineGroup[] = [
  ...ATTENTION_HEADLINES,
  ...OTHER_HEADLINES,
  ...RECURSION_HEADLINES,
];

// Names of the usual length. A headline has two lines of small type.
const WORDS = {
  rival: "Meridian Fun Group",
  boss: "Alex Vandermeer",
  game: "Slug Tycoon 4",
  process: "123,456,789",
  depth: "7",
  studio: "Tiny Lantern Games",
};
// Names with a vowel in front, for "a" and "an".
const VOWELS = {
  rival: "Orbit Fun",
  boss: "Ola Imani",
  game: "Idle Owls",
  process: "8",
  depth: "8",
  studio: "Old Ink",
};
const HEADLINE_MAX = 135;

function headlinesOf({ lines, shapes }: HeadlineGroup, words = WORDS): string[] {
  const built = shapes.flatMap((shape) =>
    shape.reduce<string[]>(
      (starts, parts) => starts.flatMap((start) => parts.map((part) => `${start} ${part}`.trim())),
      [""],
    ),
  );
  return [...lines, ...built].map((text) => fill(text, words));
}

describe("headlines", () => {
  it("read right with every part next to every other", () => {
    const all = [WORDS, VOWELS].flatMap((words) =>
      GROUPS.flatMap((group) => headlinesOf(group, words)),
    );
    expect(all.flatMap(problemsIn)).toEqual([]);
    expect(all.filter((text) => !endsWell(text))).toEqual([]);
    expect(all.filter((text) => text.length > HEADLINE_MAX)).toEqual([]);
  });

  it("have no part twice in a list, and enough of them in every group", () => {
    for (const group of GROUPS) {
      for (const list of group.shapes.flat()) {
        expect(new Set(list).size).toBe(list.length);
      }
      expect(new Set(headlinesOf(group)).size).toBeGreaterThan(200);
    }
  });

  it("do not come back in a long stay in the same place", () => {
    const state: GameState = phase2State();
    state.flags.newsTicker = true;
    const seen = new Map<number, string>();
    for (let i = 0; i < 400; i++) {
      runFor(state, 15, 1);
      for (const { id, text } of state.headlines) {
        seen.set(id, text);
      }
    }
    expect(seen.size).toBeGreaterThan(300);
    expect(new Set(seen.values()).size).toBe(seen.size);
  });
});
