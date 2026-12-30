import type { ComponentChildren } from "preact";
import { useId, useState } from "preact/hooks";
import { THEME_IDS, type ThemeId } from "../../sim/content/ids";
import { FORECAST_SECONDS, THEMES } from "../../sim/content/themes";
import { reached } from "../../sim/milestones";
import {
  type ForecastPoint,
  floodMult,
  gamesShippedTotal,
  portfolioRatingTarget,
  releaseRate,
  settledPlayers,
  targetedThemes,
  themeAppeal,
  themeForecast,
  themePrompt,
  trendMult,
} from "../../sim/platform";
import { factoryRuns, totalPlayers } from "../../sim/rates";
import { hasFlag } from "../../sim/state";
import { formatAmount, formatClock, formatNumber } from "../format";
import { RECENT_SECONDS } from "../history";
import { CommandButton } from "../shared/CommandButton";
import { NewTag } from "../shared/NewTag";
import { Sparkline } from "../shared/Sparkline";
import { trendText } from "../trend";
import type { PanelProps } from "../types";
import { label } from "../words";
import { DesignSection } from "./Design";
import { type Outlook, outlook, withoutPeak } from "./forecast";
import { OldGames } from "./OldGames";

// The top row of a keyboard, in the order of the cards.
export const THEME_KEYS: Readonly<Record<ThemeId, string>> = {
  cats: "Q",
  space: "W",
  dungeons: "E",
  farming: "R",
  robots: "T",
  swamps: "Y",
};

// Each word is used from this much appeal up to the next one.
const HEAT: readonly [number, string][] = [
  [0, "cold"],
  [0.55, "cool"],
  [0.85, "fine"],
  [1.15, "warm"],
  [1.45, "hot"],
];
const ARROWS = { up: "↗", down: "↘", flat: "→" } as const;
// The share of its pull that a theme loses to the flood. From here on it is loud about it.
const FLOODED = 0.08;
// Players who are this much above or below where a theme is heading are on the move.
const MOVING_SHARE = 0.03;

const PER_MINUTE = 60;

const CHART_WIDTH = 120;
const CHART_HEIGHT = 24;

// One scale for all charts, so that they can be compared by eye. It goes up in steps, or the charts
// would never stop moving. The line for normal demand has to fit too.
const CHART_TOP_STEP = 0.5;
const chartTop = (forecasts: readonly (readonly ForecastPoint[])[]) =>
  Math.ceil(Math.max(1, ...forecasts.flat().map(({ demand }) => demand)) / CHART_TOP_STEP) *
  CHART_TOP_STEP;

interface ForecastProps {
  points: readonly ForecastPoint[];
  // The demand at the upper edge of the chart.
  top: number;
}

function ForecastChart({ points, top, peak }: ForecastProps & Outlook) {
  const x = (point: ForecastPoint) => (point.in / FORECAST_SECONDS) * CHART_WIDTH;
  const y = (demand: number) => CHART_HEIGHT - (demand / top) * CHART_HEIGHT;
  const line = points.map((point) => `${x(point).toFixed(1)},${y(point.demand).toFixed(1)}`);
  return (
    <svg class="forecast" viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`} aria-hidden="true">
      <line class="forecast-normal" x1={0} x2={CHART_WIDTH} y1={y(1)} y2={y(1)} />
      <polygon points={`0,${CHART_HEIGHT} ${line.join(" ")} ${CHART_WIDTH},${CHART_HEIGHT}`} />
      <polyline points={line.join(" ")} />
      {peak !== null && <circle cx={x(peak)} cy={y(peak.demand)} r={3} />}
    </svg>
  );
}

const LEAST_PAST_SECONDS = 60;

// Two small lines on one card need to say which is which, but not six times.
function ChartKey({ hasForecast }: { hasForecast: boolean }) {
  return (
    <p class="chart-key">
      <span>
        <i class="key-past" aria-hidden="true" /> players, last {RECENT_SECONDS / PER_MINUTE}{" "}
        minutes
      </span>
      {hasForecast && (
        <span>
          <i class="key-next" aria-hidden="true" /> demand, next {FORECAST_SECONDS / PER_MINUTE}{" "}
          minutes
        </span>
      )}
    </p>
  );
}

interface CardProps extends PanelProps, ForecastProps {
  theme: ThemeId;
  settled: number;
  // The player points at the card, or has the focus on it.
  onLook: () => void;
}

function ThemeCard(props: CardProps) {
  const { state, game, studioHistory, theme, settled, points, top, onLook } = props;
  const graphs = hasFlag(state, "graphs");
  const past = studioHistory.recent(`theme-${theme}`);
  const numbers = useId();
  const { players, target, flood } = state.portfolio.themes[theme];
  const { name } = THEMES[theme];
  const appeal = themeAppeal(state, theme);
  const heat = HEAT.findLast(([from]) => appeal >= from)?.[1] ?? "cold";
  const prompt = themePrompt(state, theme);
  const lost = 1 - floodMult(state, theme);
  const flooded = lost >= FLOODED;
  const lostText = `${Math.round(lost * 100)}%`;
  const ahead = outlook(points);
  const change = settled - players;
  const moving =
    Math.abs(change) < Math.max(1, players * MOVING_SHARE) ? "" : change > 0 ? "▲" : "▼";
  const next =
    ahead.peak === null
      ? withoutPeak(points)
      : `peak x${ahead.peak.demand.toFixed(1)} in ${formatClock(ahead.peak.in)}`;
  return (
    <li onPointerEnter={onLook} onFocusIn={onLook}>
      <CommandButton
        state={state}
        game={game}
        command={{ type: "setThemeTarget", id: theme, on: !target }}
        class={`theme heat-${heat}`}
        pressed={target}
        hotkey={THEME_KEYS[theme]}
        label={name}
        describedBy={numbers}
      >
        <span class="theme-name">
          <span class="theme-box">{target ? "✓" : ""}</span>
          <b>{name}</b>
        </span>
        <span class="theme-heat">
          <span class="theme-heat-word">{heat}</span> <b>x{appeal.toFixed(1)}</b>
          {points.length > 0 && <span class={`trend-${ahead.trend}`}>{ARROWS[ahead.trend]}</span>}
        </span>
        <span class="theme-players">
          {formatNumber(state, players)} playing
          <span class={change > 0 ? "good" : "bad"}>{moving}</span>
          {graphs && (
            <Sparkline points={past} class="theme-past" least={LEAST_PAST_SECONDS} stretch />
          )}
        </span>
        {points.length > 0 && (
          <>
            <ForecastChart points={points} top={top} {...ahead} />
            <span class="theme-next">{next}</span>
          </>
        )}
        <span class={`theme-flood ${flooded ? "flooded" : ""}`}>
          {hasFlag(state, "progressBars") && (
            <span class="flood-level" style={{ transform: `scaleX(${flood})` }} />
          )}
          <span>{flooded ? "too many" : "flood"}</span>
          <b>{lost < 0.005 ? "costs nothing" : `-${lostText}`}</b>
        </span>
      </CommandButton>
      {/* Not in the label, since a button whose name changes all the time gets read out again. */}
      <span id={numbers} class="visually-hidden">
        {heat}, x{appeal.toFixed(1)}
        {points.length > 0 && `, ${next}`}. {formatNumber(state, players)} playing. The flood takes{" "}
        {lostText}.
        {graphs && ` ${trendText("Players", past, (value) => formatNumber(state, value))}.`}
        {prompt !== undefined && ` The prompt: ${prompt}`}
      </span>
    </li>
  );
}

function Themes(props: PanelProps) {
  const { state, derived } = props;
  const settled = settledPlayers(state, derived);
  const targets = targetedThemes(state);
  const forecasts = THEME_IDS.map((theme) => themeForecast(state, theme));
  const top = chartTop(forecasts);
  const [looked, setLooked] = useState<ThemeId | undefined>(undefined);
  const shown = looked ?? targets[0] ?? THEME_IDS[0];
  const prompt = shown === undefined ? undefined : themePrompt(state, shown);
  return (
    <>
      <h3>
        <span>
          Themes
          <NewTag state={state} since="themesRevealed" />
          <small class="muted themes-note">Make what is hot. Too much of one floods it.</small>
        </span>
        <span class="heading-note">
          making {targets.length} of {THEME_IDS.length}
          {targets.length === 1 && ", so it stays"}
        </span>
      </h3>
      {hasFlag(state, "graphs") && (
        <ChartKey hasForecast={forecasts.some(({ length }) => length > 0)} />
      )}
      <ul class="themes">
        {THEME_IDS.map((theme, index) => (
          <ThemeCard
            key={theme}
            theme={theme}
            settled={settled[theme]}
            points={forecasts[index] ?? []}
            top={top}
            onLook={() => setLooked(theme)}
            {...props}
          />
        ))}
      </ul>
      {/* The cards have no room for it, so they share one line. Screen readers get it from the card. */}
      {prompt !== undefined && shown !== undefined && (
        <p class="theme-prompt" aria-hidden="true">
          Prompt for {THEMES[shown].name}
          <NewTag state={state} since="promptsOn" />: <q>{prompt}</q>
        </p>
      )}
    </>
  );
}

function Tile({ name, note, children }: Record<"name" | "note" | "children", ComponentChildren>) {
  return (
    <div class="tile">
      <dt>{name}</dt>
      <dd>
        <b>{children}</b>
        <small>{note}</small>
      </dd>
    </div>
  );
}

export function PortfolioPanel(props: PanelProps) {
  const { state, derived } = props;
  const { portfolio } = state;
  const trend = trendMult(state);
  const newest = portfolio.recent.slice(-3).toReversed();
  const starsAhead = portfolioRatingTarget(state, derived);
  // Nothing ships and nobody rates anything once everyone plays. The numbers stand as they were.
  const frozen = state.phase > 2;
  return (
    <section class="panel portfolio-panel">
      <h2>
        <span>
          {label(state, "Portfolio")}
          <NewTag state={state} since="phase2" />
        </span>
        <span class="heading-note">you used to know all their names</span>
      </h2>
      <dl class="tiles">
        <Tile name="Playing" note={frozen && state.ending === null ? "everyone" : "right now"}>
          {formatNumber(state, totalPlayers(state))}
        </Tile>
        <Tile
          name="Games"
          note={
            frozen
              ? "nobody needs more"
              : factoryRuns(state)
                ? `+${formatAmount(state, releaseRate(state, derived) * PER_MINUTE)} a minute`
                : "shipped"
          }
        >
          {formatNumber(state, gamesShippedTotal(state))}
        </Tile>
        <Tile
          name="Stars"
          note={frozen ? "nobody rates now" : `heading for ${starsAhead.toFixed(1)}`}
        >
          {portfolio.rating.toFixed(1)}
        </Tile>
        {!frozen && reached(state, "themesRevealed") && (
          <Tile
            name="Right on trend"
            note={reached(state, "dataRevealed") ? "data too" : "1.0 is normal"}
          >
            <span class={trend >= 1.1 ? "good" : trend < 0.9 ? "bad" : ""}>
              x{trend.toFixed(2)}
            </span>
          </Tile>
        )}
      </dl>
      {state.phase === 2 && reached(state, "themesRevealed") && <Themes {...props} />}
      <DesignSection {...props} />
      {newest.length > 0 && (
        <p class="just-out">
          <span class="muted">Just out:</span>{" "}
          {newest.map(({ id, name }) => (
            <span key={id}>{name}</span>
          ))}
        </p>
      )}
      <OldGames {...props} />
    </section>
  );
}
