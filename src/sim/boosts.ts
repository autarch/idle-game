import { GRUDGE_MAX } from "./content/factory";
import { type BoostStat, type GameState, takeId } from "./state";

export function addBoost(
  state: GameState,
  label: string,
  stat: BoostStat,
  mult: number,
  seconds: number,
): void {
  state.boosts.push({ id: takeId(state), label, stat, mult, until: state.time + seconds });
}

// Goodwill drifts, so taking some of it away would be made up for in a minute or two. A grudge moves
// the point that it drifts toward. A negative amount makes up for something.
export function addGrudge(state: GameState, amount: number): void {
  state.grudge = Math.min(GRUDGE_MAX, Math.max(0, state.grudge + amount));
}
