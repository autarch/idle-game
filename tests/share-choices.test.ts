import { describe, expect, it } from "vitest";
import { minutesToPhase2 } from "../tools/experiments";
import { activePlayer, type PlayerOptions } from "../tools/policies";
import { BOT_TIMEOUT } from "./helpers";

// The share of new code for automatic updates has to be a real choice: a share in the middle
// beats both ends, and a player who moves it with the line under the slider does at least as
// well as the best fixed share. `just autoplay --experiments` prints the table over six seeds.

const SEEDS = [1, 2, 3];
const minutes = (changes: Partial<PlayerOptions>) =>
  minutesToPhase2(() => activePlayer(changes), SEEDS);

describe("the share for automatic updates", { timeout: BOT_TIMEOUT }, () => {
  const best = Math.min(minutes({ autoUpdates: 30 }), minutes({ autoUpdates: 50 }));

  it("no updates at all is slow", () => {
    expect(minutes({ autoUpdates: "off", handUpdates: false })).toBeGreaterThan(best * 1.08);
  });

  it.each([5, 80])("a share of %i is clearly slower than one in the middle", (share) => {
    // 8 to 10% over six seeds. The aim is 4.
    expect(minutes({ autoUpdates: share })).toBeGreaterThan(best * 1.04);
  });

  it("moving the share is at least as good as the best fixed one", () => {
    expect(minutes({ autoUpdates: "state" })).toBeLessThan(best * 1.01);
  });

  it("pressing the button for every good update is as good as the best share, and no better", () => {
    const byHand = minutes({ autoUpdates: "off" });
    expect(byHand).toBeLessThan(best * 1.02);
    expect(byHand).toBeGreaterThan(best * 0.95);
  });
});
