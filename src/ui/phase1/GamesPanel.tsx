import { UPDATE_BELOW_FRESHNESS, UPDATE_COST_GROWTH } from "../../sim/content/games";
import type { MilestoneId } from "../../sim/content/milestones";
import { reached } from "../../sim/milestones";
import {
  averageRating,
  liveGames,
  type RatingParts,
  ratingParts,
  totalPlayers,
  updateCode,
} from "../../sim/rates";
import { type Game, hasFlag } from "../../sim/state";
import { formatMoney, formatNumber, formatSigned } from "../format";
import { Bar } from "../shared/Bar";
import { CommandButton } from "../shared/CommandButton";
import { NewTag } from "../shared/NewTag";
import { Sparkline } from "../shared/Sparkline";
import type { PanelProps } from "../types";
import { AutoUpdates } from "./AutoUpdates";

function UpdateButton({ state, game, derived, shipped }: PanelProps & { shipped: Game }) {
  const cost = updateCode(shipped, derived);
  const stillNew = shipped.freshness >= UPDATE_BELOW_FRESHNESS;
  return (
    <CommandButton
      state={state}
      game={game}
      command={{ type: "updateGame", id: shipped.id }}
      label={
        stillNew
          ? `Still new. ${shipped.name} does not need an update yet.`
          : `Update ${shipped.name} for ${formatNumber(state, cost)} lines. The one after costs x${UPDATE_COST_GROWTH}.`
      }
      progress={stillNew ? undefined : state.resources.code / cost}
    >
      {stillNew ? "Still new" : `Update (${formatNumber(state, cost)} lines)`}
    </CommandButton>
  );
}

function GameRow(props: PanelProps & { shipped: Game }) {
  const { state, history, shipped } = props;
  const percent = `${Math.round(shipped.freshness * 100)}%`;
  const regulars = Math.round(shipped.kept * 100);
  return (
    <tr>
      <td>
        {shipped.name}
        {regulars > 0 && <small class="regulars">{regulars}% regulars</small>}
      </td>
      <td class="number">
        {formatNumber(state, shipped.players)}
        {hasFlag(state, "graphs") && <Sparkline points={history.of(shipped.id)} />}
      </td>
      <td class="number">{shipped.rating.toFixed(1)}</td>
      <td class="number">
        {hasFlag(state, "progressBars") ? (
          <Bar
            value={shipped.freshness}
            label={`Freshness of ${shipped.name}`}
            class={shipped.freshness < 0.25 ? "bar-bad" : ""}
          />
        ) : (
          percent
        )}
      </td>
      <td class="number">{formatMoney(state, shipped.earned)}</td>
      {reached(state, "updatesRevealed") && (
        <td class="update-cell">
          <UpdateButton {...props} />
        </td>
      )}
    </tr>
  );
}

// Each part has the milestone that brings it to the page. Before that, the word means nothing.
const PARTS: readonly [Exclude<keyof RatingParts, "base">, MilestoneId][] = [
  ["research", "researchRevealed"],
  ["greed", "greedRevealed"],
  ["bugs", "bugsRevealed"],
  ["goodwill", "goodwillRevealed"],
];

// Says why the scores are what they are, so that a bad one tells the player what to fix.
function ScoreNote({ state, derived }: PanelProps) {
  const average = averageRating(state);
  if (average === null) {
    return <p class="muted">Nobody can play anything of yours right now. Ship something.</p>;
  }
  const parts = ratingParts(state, derived);
  return (
    <p class="score-note">
      <span>
        Average <b>{average.toFixed(1)}</b> stars. A new game starts from {parts.base.toFixed(1)}:
      </span>
      {PARTS.filter(([, since]) => reached(state, since)).map(([key]) => (
        <span key={key} class={parts[key] < -0.05 ? "bad" : parts[key] > 0.05 ? "good" : "muted"}>
          {key} {formatSigned(parts[key], 1)}
        </span>
      ))}
    </p>
  );
}

export function GamesPanel(props: PanelProps) {
  const { state } = props;
  const live = liveGames(state).toReversed();
  const retired = state.games.filter((game) => game.retired).toReversed();
  return (
    <section class="panel games-panel">
      <h2>
        <span>
          Your games
          <NewTag state={state} since="firstGame" />
        </span>
        <span class="heading-note">
          {live.length} live, {formatNumber(state, totalPlayers(state))} playing
        </span>
      </h2>
      <AutoUpdates {...props} />
      <div class="scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col" class="number">
                Players
              </th>
              <th scope="col" class="number">
                Stars
              </th>
              <th scope="col" class="number">
                Fresh
              </th>
              <th scope="col" class="number">
                Earned
              </th>
              {reached(state, "updatesRevealed") && (
                <th scope="col" class="update-cell">
                  <NewTag state={state} since="updatesRevealed" />
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {live.map((shipped) => (
              <GameRow key={shipped.id} shipped={shipped} {...props} />
            ))}
          </tbody>
        </table>
        {reached(state, "researchRevealed") && <ScoreNote {...props} />}
        {reached(state, "updatesRevealed") && live.length > 0 && (
          <p class="score-note muted">
            Each update of a game costs x{UPDATE_COST_GROWTH} the last one. Some of its players stay
            as regulars.
          </p>
        )}
        {retired.length > 0 && (
          <details class="retired">
            <summary>Games nobody plays anymore ({retired.length})</summary>
            <ul>
              {retired.map(({ id, name, earned, peakPlayers }) => (
                <li key={id}>
                  <span>{name}</span>
                  <span>
                    {formatNumber(state, peakPlayers)} at its best, {formatMoney(state, earned)}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </section>
  );
}
