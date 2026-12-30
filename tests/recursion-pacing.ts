import { expect } from "vitest";
import type { MilestoneId } from "../src/sim/content/milestones";
import { phase3Start, playOn } from "../tools/experiments";
import { POLICIES, type PolicyId } from "../tools/policies";
import { longestRevealGap } from "../tools/runner";

// For the bot tests of phase 3. Each player plays phases 1 and 2 once, and everything goes on from
// the moment that phase 3 starts.

const LIMIT_MINUTES = 240;

export function play(id: PolicyId, seed: number) {
  const start = phase3Start(id, seed);
  const state = playOn(start, POLICIES[id].create(), LIMIT_MINUTES);
  const phase3 = state.milestones.phase3 ?? 0;
  // Minutes since the start of the game, and since the start of phase 3.
  const minute = (id: MilestoneId) => (state.milestones[id] ?? Infinity) / 60;
  const sincePhase3 = (id: MilestoneId) => minute(id) - phase3 / 60;
  const gap = longestRevealGap(state, phase3, state.milestones.finalChoice);
  return { start, state, minute, sincePhase3, gap };
}

export function expectBetween(value: number, low: number, high: number): void {
  expect(value).toBeGreaterThanOrEqual(low);
  expect(value).toBeLessThanOrEqual(high);
}
