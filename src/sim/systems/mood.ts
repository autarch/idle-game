import { GOODWILL_DRIFT_PER_SECOND } from "../content/goodwill";
import { goodwillTarget } from "../rates";
import type { System } from "./types";

export const goodwillSystem: System = {
  id: "goodwill",
  run: (state, { dt, derived }) => {
    const { resources, stats } = state;
    const target = goodwillTarget(state, derived);
    const kept = Math.exp(-GOODWILL_DRIFT_PER_SECOND * dt);
    resources.goodwill = target + (resources.goodwill - target) * kept;
    stats.lowestGoodwill = Math.min(stats.lowestGoodwill, resources.goodwill);
    stats.highestGoodwill = Math.max(stats.highestGoodwill, resources.goodwill);
    // Here, not in the setGreed command, so that dragging the slider past a value does not count as
    // using it.
    stats.mostGreed = Math.max(stats.mostGreed, state.greed);
  },
};
