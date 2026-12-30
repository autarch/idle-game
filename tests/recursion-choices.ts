import { describe, expect, it } from "vitest";
import { CHARTERS } from "../src/sim/content/charters";
import { CHARTER_IDS } from "../src/sim/content/ids";
import type { GameState } from "../src/sim/state";
import { MAX_STEP } from "../src/sim/tick";
import { dealsFrom, minutesFromPrestige, minutesToChoice, playOn } from "../tools/experiments";
import { activePlayer, type PlayerOptions } from "../tools/policies";
import { BOT_TIMEOUT } from "./helpers";

// The tests of the choices in phase 3. `just autoplay --experiments --phase 3` prints the whole
// table. The runs here use the largest step there is, which is several times faster and comes out
// within a few tenths of a minute of the usual step.

const split = (games: number, players: number, build: number): Partial<PlayerOptions> => ({
  split: { games, players, build },
});

// Adds the tests, for a player who goes on from `start`, which is the first moment of phase 3.
export function choicesCostTime(start: GameState, darkPatterns: boolean): void {
  const minutes = (changes: Partial<PlayerOptions>, limit: number) =>
    minutesToChoice(
      playOn(start, activePlayer({ ...changes, darkPatterns }), limit, "finalChoice", MAX_STEP),
    );
  // Minutes of phase 3 for a player who makes good choices.
  const base = minutes({}, 240);
  // The same for a player who does something else, as a multiple of that. Infinity for a player who
  // is not there after `limit` times as long.
  const cost = (changes: Partial<PlayerOptions>, limit = 2) =>
    minutes(changes, base * limit) / base;

  describe(`choices in phase 3, dark patterns: ${darkPatterns}`, { timeout: BOT_TIMEOUT }, () => {
    it.each([
      ["games", split(100, 0, 0)],
      ["players", split(0, 100, 0)],
      ["build", split(0, 0, 100)],
    ])("never gets there with all compute on %s", (_, corner) => {
      expect(cost(corner, 1.5)).toBe(Infinity);
    });

    it.each([
      ["games", split(80, 10, 10)],
      ["players", split(10, 80, 10)],
      ["build", split(10, 10, 80)],
    ])("takes much longer with most compute on %s", (_, lopsided) => {
      expect(cost(lopsided, 1.4)).toBe(Infinity);
    });

    it("works with a sensible split that is never touched, and better with one that is", () => {
      const fixed = cost(split(30, 30, 40));
      expect(fixed).toBeGreaterThan(1.04);
      expect(fixed).toBeLessThan(1.3);
    });

    it("costs real time to ignore idlers", () => {
      expect(cost({ idlers: "ignore" }, 1.2)).toBe(Infinity);
    });

    it("makes bringing idlers back and ending them a real trade", () => {
      const [back, ended] = [cost({ idlers: "reengage" }), cost({ idlers: "cull" })];
      // Each button has a cost of its own, so a player who only ever presses one of them is
      // clearly slower than one who looks at what each would cost right now. Neither is a
      // disaster, and neither is far from the other.
      for (const each of [back, ended]) {
        expect(each).toBeGreaterThan(1.04);
        expect(each).toBeLessThan(1.25);
      }
      expect(Math.abs(back - ended)).toBeLessThan(0.12);
    });

    it("does not reward a button that is held down", () => {
      // Ending every idle process on every tick used to be the fastest way through phase 3.
      for (const idlers of ["reengage at once", "cull at once"] as const) {
        const held = cost({ idlers });
        expect(held).toBeGreaterThan(1.04);
        expect(held).toBeLessThan(1.3);
      }
    });

    it("makes the research that cuts overhead matter, without ending the game", () => {
      const without = cost({ overhead: false });
      expect(without).toBeGreaterThan(1.08);
      expect(without).toBeLessThan(1.45);
    });

    it("can be played to the end without prestige, by hand, for much longer", () => {
      const without = cost({ prestige: false });
      expect(without).toBeGreaterThan(1.2);
      expect(without).toBeLessThan(1.8);
    });
  });
}

// How many ways down are played for each way to sign. Which drafts are on the table is luck, so
// one way down says little.
const DEALS = 8;

// Adds the tests of the charters, for a player who goes on from `start`, which is the first
// moment of phase 3. `just autoplay --experiments --phase 3 --charters` prints the whole table.
export function chartersAreAChoice(start: GameState, darkPatterns: boolean): void {
  describe(`charters, dark patterns: ${darkPatterns}`, { timeout: BOT_TIMEOUT }, () => {
    const starts = dealsFrom(start, darkPatterns, DEALS);
    // Minutes from prestige to the final choice.
    const minutes = (changes: Partial<PlayerOptions>) =>
      minutesFromPrestige(starts, changes, darkPatterns);
    const byTheStack = minutes({ charters: "state" });
    const first = minutes({ charters: "first" });

    it("pays to read the cards against the stack", () => {
      // The goal is 5 to 10% over a player who signs the first draft without a look.
      expect(byTheStack).toBeLessThan(first * 0.96);
      expect(byTheStack).toBeGreaterThan(first * 0.82);
    });

    it("has no kind that is the one to sign every time", () => {
      for (const kind of CHARTER_IDS) {
        const fixed = minutes({ charters: kind });
        expect(fixed, CHARTERS[kind].name).toBeGreaterThan(byTheStack * 1.02);
        // And none that ruins a game.
        expect(fixed, CHARTERS[kind].name).toBeLessThan(first * 1.15);
      }
    });

    it("is slowest for a player who never signs, and they still get there", () => {
      const never = minutes({ charters: "never" });
      expect(never).toBeGreaterThan(first * 1.1);
      expect(never).toBeLessThan(first * 1.45);
    });

    it("works with rules of thumb too", () => {
      const simple = minutes({ charters: "simple" });
      expect(simple).toBeLessThan(first);
      expect(simple).toBeGreaterThan(byTheStack * 0.98);
    });
  });
}
