import { describe, expect, it } from "vitest";
import { PITCH_KIND_IDS } from "../src/sim/content/ids";
import { minutesInPhase2, phase2Start } from "../tools/experiments";
import { BOT_TIMEOUT } from "./helpers";

// Pitches have to be a real choice: looking at the studio before picking must beat every habit.
// The garage is played once for each seed, and every kind of player goes on from there, so the
// numbers are minutes in phase 2. `just autoplay --experiments --phase 2 --pitches` prints the
// table from the very start, for a dark studio as well.
//
// One run moves by two minutes or more from luck alone, so this takes three seeds and leaves room.
// It plays a clean studio. Over six seeds the numbers there are: 6.5% faster than the first idea,
// the best habit (the sequel) 4% behind, and never answering 17% slower. In a dark studio it is
// 4.5%, 1.6% (the survey), and 16%, which is too close to the luck of three seeds to test.

const DARK = false;
const starts = [1, 2, 3].map((seed) => phase2Start(seed, DARK));
const minutes = (pitches: Parameters<typeof minutesInPhase2>[1]["pitches"]) =>
  minutesInPhase2(starts, { pitches }, DARK);

// Played while the tests are collected, like the other files of choices, since all of it together
// takes longer than one test may.
const byState = minutes("state");
const first = minutes("first");
const never = minutes("never");
const habits = PITCH_KIND_IDS.map((kind) => [kind, minutes(kind)] as const);

describe("pitches in phase 2", { timeout: BOT_TIMEOUT }, () => {
  it("never answering is the slowest way, and still gets there", () => {
    expect(never).toBeLessThan(240);
    expect(never).toBeGreaterThan(byState * 1.1);
    expect(never).toBeGreaterThan(first * 1.04);
  });

  it("picking by the state of the studio beats taking the first idea", () => {
    // 5% with these three seeds. The aim is 5 to 12.
    expect(first).toBeGreaterThan(byState * 1.03);
  });

  it.each(habits)("always taking the %s is slower than picking by the state", (_, habit) => {
    // The best habit is 4% behind with these three seeds. 2% is what luck alone can do.
    expect(habit).toBeGreaterThan(byState * 1.02);
  });
});
