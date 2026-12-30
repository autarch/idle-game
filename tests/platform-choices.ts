import { describe, expect, it } from "vitest";
import { minutesToPhase3 } from "../tools/experiments";
import { BALANCED } from "../tools/platformPlayer";
import { activePlayer, type PlayerOptions } from "../tools/policies";
import { BOT_TIMEOUT } from "./helpers";

// These are the slowest tests there are, so each check plays two seeds and leaves a wide margin.
// One seed was not enough: ignoring the trends costs a dark studio 5.5% over three seeds, and 1.7%
// with seed 1 alone. A dark studio and a clean one have a test file each, since Vitest runs files
// at the same time but not the tests in them. `just autoplay --experiments --phase 2` prints the
// whole table.

const SEEDS = [1, 2];

// One run moves by about 2% from luck alone. A bound below that says only that the choice is not
// the faster way.
const NOT_FASTER = 0.98;

// How much longer it takes to play without something, at least and at most. A fifth number is the
// least for a clean studio, where that is another one.
const COSTS: readonly [string, Partial<PlayerOptions>, number, number, number?][] = [
  // A dark studio that leaves the theme switches alone loses about 6% over six seeds. A clean
  // studio loses 3% over six seeds, which two seeds can't tell from luck. So for a clean studio
  // this checks only that ignoring the trends is not the faster way. The cost is small there since pitches, and that is fine: a sequel goes where the
  // players are, and a new genre is taken when its theme is in fashion, so a player who reads the
  // pitches follows the trends that way. The table from `just autoplay --experiments --phase 2`
  // has the numbers over three seeds.
  ["ignoring trends", { trends: "ignore" }, 1.02, 1.45, NOT_FASTER],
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
  // More designers also means more pitches, which makes up for some of the games that are not
  // made. It still costs 3% over six seeds.
  ["hiring mostly designers", { hiring: "designers" }, 1.02, 1.3],
];

// Adds the tests, and gives back the minutes that good play takes.
export function choicesCostTime(darkPatterns: boolean): number {
  const minutes = (changes: Partial<PlayerOptions>) =>
    minutesToPhase3(() => activePlayer({ ...changes, darkPatterns }), SEEDS);
  const base = minutes({});

  describe(`choices in phase 2, dark patterns: ${darkPatterns}`, { timeout: BOT_TIMEOUT }, () => {
    const costs = darkPatterns ? [...COSTS, ...HIRING_COSTS] : COSTS;
    it.each(costs)("%s costs time, but does not end the game", (_, changes, low, high, clean) => {
      const ratio = minutes(changes) / base;
      expect(ratio).toBeGreaterThan(darkPatterns ? low : (clean ?? low));
      expect(ratio).toBeLessThan(high);
    });
  });
  return base;
}
