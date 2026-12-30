import { GOODWILL_MAX } from "./content/goodwill";
import { GREED_MAX } from "./content/greed";
import type { Derived } from "./derived";
import {
  goodwillPlayersMult,
  goodwillTarget,
  greedEffects,
  greedNow,
  greedTolerance,
  ratingParts,
  ratingPlayersMult,
} from "./rates";
import type { GameState } from "./state";

// Goodwill sets how much greed the players put up with, and greed sets goodwill. A few rounds are
// enough for the two to agree.
const ROUNDS = 4;

// About what income would settle at for each greed setting, next to the others. A person finds this
// by moving the slider and watching the numbers. A/B testing finds it by asking this.
export function greedValue(state: GameState, derived: Derived, greed: number): number {
  const parts = ratingParts(state, derived);
  const goodwillWithout = goodwillTarget(state, derived) - greedNow(state, derived).goodwill;
  const clampGoodwill = (value: number) => Math.max(0, Math.min(GOODWILL_MAX, value));
  let goodwill = clampGoodwill(goodwillWithout);
  let effects = greedEffects(greed, greedTolerance(state, derived, goodwill));
  for (let round = 0; round < ROUNDS; round++) {
    goodwill = clampGoodwill(goodwillWithout + effects.goodwill);
    effects = greedEffects(greed, greedTolerance(state, derived, goodwill));
  }
  const stars = parts.base + parts.research + parts.bugs + parts.goodwill + effects.stars;
  const players =
    (ratingPlayersMult(stars) * goodwillPlayersMult(state, goodwill)) / effects.churnMult;
  return players * effects.cashMult;
}

export function bestGreed(state: GameState, derived: Derived): number {
  let best = { greed: 0, value: 0 };
  for (let greed = 0; greed <= GREED_MAX; greed += 5) {
    const value = greedValue(state, derived, greed);
    if (value > best.value) {
      best = { greed, value };
    }
  }
  return best.greed;
}
