import { expect, it } from "vitest";
import { BOT_TIMEOUT } from "../tests/helpers";
import { POLICIES } from "./policies";
import { run } from "./runner";

it("ships the first game in under a minute", { timeout: BOT_TIMEOUT }, () => {
  const state = run({
    seed: 1,
    policy: POLICIES.basic.create(),
    maxSeconds: 3600,
    until: "firstGame",
  });
  expect(state.milestones.firstGame).toBeLessThan(60);
  expect(state.time).toBeLessThan(60);
});
