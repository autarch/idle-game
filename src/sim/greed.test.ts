import { describe, expect, it } from "vitest";
import { phase2State, revealedState, runFor, shipOne } from "../../tests/helpers";
import { GOODWILL_MAX } from "./content/goodwill";
import { GREED_MAX } from "./content/greed";
import { derive } from "./derived";
import { bestGreed, greedValue } from "./greed";
import {
  goodwillPlayersMult,
  goodwillTarget,
  greedEffects,
  greedTolerance,
  ratingParts,
  ratingPlayersMult,
} from "./rates";
import type { GameState } from "./state";

const STATES: readonly [string, () => GameState][] = [
  ["a garage with one game", () => shipOne(revealedState())],
  ["a studio with a factory", () => phase2State()],
];

describe("what a greed setting is worth", () => {
  // A studio that has settled at a setting has the goodwill, the rating, and the tolerance that the
  // guess works out from nothing. If the guess had its own formulas, they would drift apart.
  it.each(STATES)("agrees with the real formulas once %s has settled", (_, create) => {
    for (const greed of [0, 25, 50, 75, GREED_MAX]) {
      const state = create();
      runFor(state, 5);
      state.greed = greed;
      const derived = derive(state);
      for (let round = 0; round < 50; round++) {
        const target = goodwillTarget(state, derived);
        state.resources.goodwill = Math.max(0, Math.min(GOODWILL_MAX, target));
      }
      const { goodwill } = state.resources;
      const effects = greedEffects(greed, greedTolerance(state, derived, goodwill));
      const { base, research, greed: annoyed, bugs, goodwill: liked } = ratingParts(state, derived);
      const settled =
        (ratingPlayersMult(base + research + annoyed + bugs + liked) *
          goodwillPlayersMult(state, goodwill) *
          effects.cashMult) /
        effects.churnMult;
      expect(greedValue(state, derived, greed) / settled).toBeCloseTo(1, 2);
    }
  });

  it("does not change the state, and has its best on the slider", () => {
    const state = shipOne(revealedState());
    const before = JSON.stringify(state);
    const best = bestGreed(state, derive(state));
    expect(JSON.stringify(state)).toBe(before);
    expect(best).toBeGreaterThanOrEqual(0);
    expect(best).toBeLessThanOrEqual(GREED_MAX);
  });
});
