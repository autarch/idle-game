import { MILESTONES, type MilestoneDef } from "./content/milestones";
import { addLog } from "./log";
import { timePlayed } from "./played";
import type { GameState } from "./state";

export { reached } from "./state";

export function recordMilestones(state: GameState): void {
  for (const milestone of MILESTONES as readonly MilestoneDef[]) {
    if (state.milestones[milestone.id] === undefined && milestone.when(state)) {
      state.milestones[milestone.id] = state.time;
      state.playedAt[milestone.id] = timePlayed(state);
      const again = state.legacy.runs > 0 && (milestone.againWhen?.(state) ?? true);
      const line = again ? (milestone.again ?? milestone.log) : milestone.log;
      if (line !== undefined) {
        addLog(state, line, "story");
      }
    }
  }
}
