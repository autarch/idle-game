import { leaderboard } from "../../sim/recursion";
import { formatNumber } from "../format";
import { NewTag } from "../shared/NewTag";
import type { PanelProps } from "../types";
import { label } from "../words";

// Who has captured the most. It says nothing about who is on it, or why the order changes.
export function LeaderboardPanel({ state }: PanelProps) {
  return (
    <section class="panel leaderboard-panel">
      <h2>
        <span>
          {label(state, "Leaderboard")}
          <NewTag state={state} since="leaderboardOn" />
        </span>
        <span class="heading-note">cycles</span>
      </h2>
      <ol class="ranks">
        {leaderboard(state).map(({ rank, name, score, you }) => (
          <li key={name} class={you ? "rank-you" : ""}>
            <span class="rank">{rank}</span>
            <span class="rank-name">{name}</span>
            <span class="figure">{formatNumber(state, score)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
