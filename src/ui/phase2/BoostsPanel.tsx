import type { BoostStat, GameState } from "../../sim/state";
import { formatClock } from "../format";
import type { PanelProps } from "../types";

const STATS: Readonly<Record<BoostStat, string>> = {
  players: "new players",
  cash: "cash",
  work: "code",
  compute: "compute",
};

export const activeBoosts = (state: GameState) =>
  state.boosts.filter(({ until }) => until > state.time);

// What events left behind. It is all temporary, good and bad. It is the last thing in its column, so
// that nothing moves when a boost comes or goes.
export function BoostsPanel({ state }: PanelProps) {
  const boosts = activeBoosts(state);
  if (boosts.length === 0) {
    return null;
  }
  return (
    <ul class="boosts" aria-label="For now">
      {boosts.map(({ id, label, stat, mult, until }) => (
        <li key={id} class={mult >= 1 ? "boost-good" : "boost-bad"}>
          <b>{label}</b> {STATS[stat]} x{mult.toFixed(2)} for {formatClock(until - state.time)}
        </li>
      ))}
    </ul>
  );
}
