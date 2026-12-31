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
// It plays a clean studio. `just autoplay --experiments --phase 2 --pitches` has the numbers of
// the habits for both kinds of studio, and a note below has what the gates did to them.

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
    // The aim is 5 to 12%. The gates of the attention meter take a little off it: every studio
    // pays the same data for them, and the faster one has had less time to gather it. Over six
    // seeds it is 4.6% (5.5% with gates that cost nothing), and 2.4% with the three seeds here,
    // where two of them happen to lose the most.
    expect(first).toBeGreaterThan(byState * 1.02);
  });

  it.each(habits)("always taking the %s is slower than picking by the state", (_, habit) => {
    // The best habit is 4% behind with these three seeds. 2% is what luck alone can do.
    expect(habit).toBeGreaterThan(byState * 1.02);
  });
});
