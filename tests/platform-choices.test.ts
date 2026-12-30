import { describe, expect, it } from "vitest";
import { forgive, minutesToPhase3 } from "../tools/experiments";
import { activePlayer } from "../tools/policies";
import { BOT_TIMEOUT } from "./helpers";
import { choicesCostTime } from "./platform-choices";

const base = choicesCostTime(true);

describe("choices in phase 2", { timeout: BOT_TIMEOUT }, () => {
  it("cloning hits is close to not cloning them", () => {
    const clones = minutesToPhase3(() => activePlayer({ cloneHits: true }), [1]);
    expect(Math.abs(clones / base - 1)).toBeLessThan(0.12);
  });

  it("being disliked costs time", () => {
    const forgiven = minutesToPhase3(() => activePlayer({}), [1], forgive);
    expect(base).toBeGreaterThan(forgiven * 1.05);
  });
});
