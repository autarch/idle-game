import type { GameState } from "../../sim/state";
import { type MilestoneId, reachedAt } from "../milestoneTime";

export const NEW_SECONDS = 20;

interface Props {
  state: GameState;
  // The milestone that made this thing show up, or the sim time when it did.
  since: MilestoneId | number;
}

// Marks something that just showed up. It is plain text in a box, since it has to work before the
// player has invented color or motion.
export function NewTag({ state, since }: Props) {
  const age = state.time - (typeof since === "number" ? since : reachedAt(state, since));
  return age < NEW_SECONDS ? <span class="new-tag">new</span> : null;
}
