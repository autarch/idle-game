import { BOUGHT_PLAYERS_KEPT } from "../../sim/content/rivals";
import { THEMES } from "../../sim/content/themes";
import { reached } from "../../sim/milestones";
import { cloneCost, openRivals, rivalPrice, rivalStyle } from "../../sim/platform";
import { hasFlag, type Rival } from "../../sim/state";
import { costProgress } from "../afford";
import { formatClock, formatMoney, formatNumber } from "../format";
import { CommandButton } from "../shared/CommandButton";
import { NewTag } from "../shared/NewTag";
import { Sparkline } from "../shared/Sparkline";
import { changeText, spanText, trendText } from "../trend";
import type { PanelProps } from "../types";

const BOUGHT_SHARE = `${Math.round(BOUGHT_PLAYERS_KEPT * 100)}%`;

const GONE = [
  ["bought", "Yours now", "The signs are the same. The games stay up."],
  ["folded", "Closed", "They left a nice note about people."],
] as const;

// One line for all of them. A studio that is gone has nothing left to say or to press.
function GoneRivals({ rivals }: { rivals: readonly Rival[] }) {
  return (
    <div class="rivals-gone">
      {GONE.map(([gone, title, text]) => {
        const names = rivals.filter(({ status }) => status === gone).map(({ name }) => name);
        return names.length === 0 ? null : (
          <p key={gone}>
            <b>{title}:</b> {names.join(", ")}. <span class="muted">{text}</span>
          </p>
        );
      })}
    </div>
  );
}

const LEAST_TREND_SECONDS = 60;

function RivalTrend({ state, studioHistory, rival }: PanelProps & { rival: Rival }) {
  const past = studioHistory.recent(`rival-${rival.id}`);
  const label = trendText(`Players of ${rival.name}`, past, (value) => formatNumber(state, value));
  const change = changeText(past);
  // Over the same time, or the two could not be compared.
  const start = past[0]?.time ?? 0;
  const own = changeText(studioHistory.recent("players").filter(({ time }) => time >= start));
  return (
    <p class="rival-trend">
      <Sparkline
        points={past}
        label={label}
        class="rival-past"
        least={LEAST_TREND_SECONDS}
        stretch
      />
      <span>
        {change === null ? "measuring" : `${change} in ${spanText(past)}`}
        {change !== null && own !== null && `, you ${own}`}
      </span>
    </p>
  );
}

function RivalRow(props: PanelProps & { rival: Rival }) {
  const { state, game, derived, rival } = props;
  const { id, name, boss, theme, players, hit } = rival;
  const clone = { cash: cloneCost(state, derived) };
  const price = { cash: rivalPrice(rival) };
  return (
    <li class={`rival ${hit === null ? "" : "rival-hit"}`}>
      <div class="split-line">
        <b>{name}</b>
        <span class="figure">{formatNumber(state, players)} playing</span>
      </div>
      {hasFlag(state, "graphs") && <RivalTrend {...props} />}
      <p class="muted">
        {boss} runs it. {rivalStyle(rival).about} They make {THEMES[theme].noun}.
      </p>
      <p class="rival-news">
        {hit === null ? (
          <span class="muted">No hit right now.</span>
        ) : (
          <>
            Everyone plays <b>{hit.name}</b>. It takes {THEMES[theme].noun} players from you for{" "}
            {formatClock(hit.until - state.time)}.
          </>
        )}
      </p>
      <div class="rival-buttons">
        {/* Always there, so that the buttons don't move when a hit comes and goes. */}
        <CommandButton
          state={state}
          game={game}
          command={{ type: "cloneHit", id }}
          class="rival-action"
          label={`Clone the hit of ${name} for ${formatMoney(state, clone.cash)}`}
          progress={hit === null ? undefined : costProgress(state, clone)}
        >
          Clone the hit
          <small>{hit === null ? "nothing to clone" : formatMoney(state, clone.cash)}</small>
        </CommandButton>
        {reached(state, "rivalSalesRevealed") && (
          <CommandButton
            state={state}
            game={game}
            command={{ type: "buyRival", id }}
            class="rival-action"
            label={`Buy ${name} for ${formatMoney(state, price.cash)}`}
            progress={costProgress(state, price)}
          >
            Buy the studio
            <small>{formatMoney(state, price.cash)}</small>
          </CommandButton>
        )}
      </div>
    </li>
  );
}

export function RivalsPanel(props: PanelProps) {
  const { state } = props;
  const open = openRivals(state);
  return (
    <section class="panel rivals-panel">
      <h2>
        <span>
          The others
          <NewTag state={state} since="rivalsRevealed" />
        </span>
        <span class="heading-note">
          {open.length === 0 ? "nobody left" : `${open.length} still open`}
        </span>
      </h2>
      {open.length > 0 ? (
        <>
          <ul class="rivals">
            {open.map((rival) => (
              <RivalRow key={rival.id} rival={rival} {...props} />
            ))}
          </ul>
          <p class="muted">
            A clone is quick and people remember it.
            {reached(state, "rivalSalesRevealed") &&
              ` When you buy a studio, ${BOUGHT_SHARE} of its players come over and stay, since it keeps its games going. Its people make all your work faster.`}
          </p>
        </>
      ) : (
        <p class="market-empty">
          You look up who else is in the market. It is a list with one name on it, and the name is
          yours. Nobody makes hits to clone anymore. Nobody takes your players either.
        </p>
      )}
      <GoneRivals rivals={state.rivals} />
    </section>
  );
}
