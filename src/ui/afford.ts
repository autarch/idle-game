import type { Derived } from "../sim/derived";
import { codeIsWork, dataRate } from "../sim/platform";
import type { StudioRates } from "../sim/rates";
import { computeKeptRate } from "../sim/recursion";
import type { Cost } from "../sim/resources";
import type { AnyResourceId, GameState } from "../sim/state";
import { codeKeptRate } from "../sim/updates";

const entries = (cost: Cost) => Object.entries(cost) as [AnyResourceId, number][];

// How close the player is to paying this, from 0 to 1. The part they are furthest from counts.
export function costProgress(state: GameState, cost: Cost): number {
  return Math.min(1, ...entries(cost).map(([id, amount]) => state.resources[id] / amount));
}

// Seconds until the studio can pay this by itself, or null if it is not on the way there.
export function secondsUntil(
  state: GameState,
  cost: Cost,
  rates: StudioRates,
  derived: Derived,
): number | null {
  // Not every resource has a rate. One without does not come by itself.
  const perSecond: Partial<Record<string, number>> = {
    ...rates,
    // The factory uses up all code as it is written, so there is never more of it to come.
    code: codeIsWork(state) ? 0 : codeKeptRate(state, derived),
    data: dataRate(state, derived),
    // Once the bots run, only the share that is kept to spend reaches the pile.
    compute: computeKeptRate(state, derived),
  };
  let longest = 0;
  for (const [id, amount] of entries(cost)) {
    const missing = amount - state.resources[id];
    const rate = perSecond[id] ?? 0;
    if (missing > 0) {
      if (rate <= 0) {
        return null;
      }
      longest = Math.max(longest, missing / rate);
    }
  }
  return longest;
}
