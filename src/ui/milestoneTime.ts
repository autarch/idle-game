import type { MilestoneId } from "../sim/content/milestones";
import type { GameState } from "../sim/state";

export type { MilestoneId };

// Before it is reached this is far in the past, so that nothing counts as just having happened.
export function reachedAt(state: GameState, id: MilestoneId): number {
  return state.milestones[id] ?? Number.NEGATIVE_INFINITY;
}
