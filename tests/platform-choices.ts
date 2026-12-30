import { describe, expect, it } from "vitest";
import { minutesToPhase3 } from "../tools/experiments";
import { BALANCED } from "../tools/platformPlayer";
import { activePlayer, type PlayerOptions } from "../tools/policies";
import { BOT_TIMEOUT } from "./helpers";

// These are the slowest tests there are, so each check plays one seed and leaves a wide margin. A
// dark studio and a clean one have a test file each, since Vitest runs files at the same time but
// not the tests in them. `just autoplay --experiments --phase 2` prints the whole table.

const SEEDS = [1];

// How much longer it takes to play without something, at least and at most.
const COSTS: readonly [string, Partial<PlayerOptions>, number, number][] = [
  ["ignoring trends", { trends: "ignore" }, 1.04, 1.45],
  ["no live ops", { allocation: { ...BALANCED, liveOps: 0 } }, 1.04, 1.35],
  ["no bug fixing", { allocation: { ...BALANCED, bugFixing: 0 } }, 1.04, 1.35],
  ["buying no rivals", { buyRivals: false }, 1.02, 1.4],
  ["laying off nobody", { layOff: false }, 1.01, 1.3],
  ["ignoring events", { answerEvents: false }, 1.03, 1.3],
];

// More games or better ones. Too much of either costs time, and so neither is the answer. This is
// the same for a clean studio, so only one of the two files plays it.
const HIRING_COSTS: typeof COSTS = [
  ["hiring mostly programmers", { hiring: "programmers" }, 1.03, 1.3],
  ["hiring mostly designers", { hiring: "designers" }, 1.02, 1.3],
];

// Adds the tests, and gives back the minutes that good play takes.
export function choicesCostTime(darkPatterns: boolean): number {
  const minutes = (changes: Partial<PlayerOptions>) =>
    minutesToPhase3(() => activePlayer({ ...changes, darkPatterns }), SEEDS);
  const base = minutes({});

  describe(`choices in phase 2, dark patterns: ${darkPatterns}`, { timeout: BOT_TIMEOUT }, () => {
    const costs = darkPatterns ? [...COSTS, ...HIRING_COSTS] : COSTS;
    it.each(costs)("%s costs time, but does not end the game", (_, changes, low, high) => {
      const ratio = minutes(changes) / base;
      expect(ratio).toBeGreaterThan(low);
      expect(ratio).toBeLessThan(high);
    });
  });
  return base;
}
