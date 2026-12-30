import { liveGames } from "../../sim/rates";
import { formatNumber } from "../format";
import type { PanelProps } from "../types";

// The games from phase 1. They are not much next to the factory, but the player made each of them,
// so they get to fade away with their name on.
export function OldGames({ state }: PanelProps) {
  if (state.games.length === 0) {
    return null;
  }
  const live = liveGames(state).toReversed();
  const gone = state.games.length - live.length;
  return (
    <div class="old-games">
      <h3>
        <span>The ones you made by hand</span>
        <span class="heading-note">{live.length} still played</span>
      </h3>
      {live.length > 0 && (
        <ul>
          {live.map(({ id, name, players, peakPlayers }) => (
            // Never quite invisible, since someone is still playing it.
            <li key={id} style={{ opacity: 0.45 + 0.55 * Math.min(1, players / peakPlayers) }}>
              <span>{name}</span>
              <span class="figure">{formatNumber(state, players)}</span>
            </li>
          ))}
        </ul>
      )}
      <p class="muted">
        {live.length === 0
          ? "Nobody plays them anymore. They were good, some of them."
          : gone > 0
            ? `${gone} more have nobody left. The factory does not do updates.`
            : "The factory does not do updates. They have what they have."}
      </p>
    </div>
  );
}
