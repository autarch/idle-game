import { GREED_MAX } from "../../sim/content/greed";
import { reached } from "../../sim/milestones";
import { automationOn, automationUnlocked } from "../../sim/platform";
import { type GreedEffects, goodwillTarget, greedEffects, greedTolerance } from "../../sim/rates";
import { formatSigned } from "../format";
import { CommandButton } from "../shared/CommandButton";
import { NewTag } from "../shared/NewTag";
import type { PanelProps } from "../types";

// Each name is used from this much greed up to the next one.
const GREED_NAMES: readonly [number, string][] = [
  [0, "Charity"],
  [10, "Modest"],
  [25, "Reasonable"],
  [40, "Businesslike"],
  [55, "Pushy"],
  [70, "Shameless"],
  [85, "Airport prices"],
  [100, "Printer ink"],
];

const greedName = (greed: number) =>
  GREED_NAMES.findLast(([from]) => greed >= from)?.[1] ?? "Charity";

// How far the slider moves for the two columns next to "now".
const LOOK_AHEAD = 10;

// A smaller change than this share is not worth a word.
const TOLERANCE_MOVES = 0.02;

interface Row {
  name: string;
  show: (effects: GreedEffects) => string;
  // More of it is good for the player.
  value: (effects: GreedEffects) => number;
}

const ROWS: readonly Row[] = [
  {
    name: "Cash per player",
    show: ({ cashMult }) => `x${cashMult.toFixed(2)}`,
    value: ({ cashMult }) => cashMult,
  },
  {
    name: "Players leave",
    show: ({ churnMult }) => `x${churnMult.toFixed(2)}`,
    value: ({ churnMult }) => -churnMult,
  },
  {
    name: "Stars",
    show: ({ stars }) => formatSigned(stars, 2),
    value: ({ stars }) => stars,
  },
];
const GOODWILL_ROW: Row = {
  name: "Goodwill",
  show: ({ goodwill }) => formatSigned(goodwill, 0),
  value: ({ goodwill }) => goodwill,
};

// Says that the best place for the slider is about to move, and which way. Where that place is stays
// for the player to find.
function toleranceHint({ state, derived }: PanelProps): string {
  const now = greedTolerance(state, derived);
  const later = greedTolerance(state, derived, goodwillTarget(state, derived));
  if (later > now * (1 + TOLERANCE_MOVES)) {
    return "They like you more every minute, and will soon put up with more.";
  }
  if (later < now * (1 - TOLERANCE_MOVES)) {
    return "They like you less every minute, and will soon put up with less.";
  }
  return "The more they like you, the more they put up with.";
}

export function GreedPanel(props: PanelProps) {
  const { state, game, derived } = props;
  const tolerance = greedTolerance(state, derived);
  const effectsAt = (greed: number) => greedEffects(greed, tolerance);
  const less = Math.max(0, state.greed - LOOK_AHEAD);
  const more = Math.min(GREED_MAX, state.greed + LOOK_AHEAD);
  const now = effectsAt(state.greed);
  const goodwillKnown = reached(state, "goodwillRevealed");
  const rows = goodwillKnown ? [...ROWS, GOODWILL_ROW] : ROWS;

  // One number alone says little: x0.51 looks like a loss, when it is what a greed of 15 earns. The
  // numbers on both sides of the slider show which way each one goes.
  const sideCell = ({ show, value }: Row, greed: number) => {
    if (greed === state.greed) {
      return <td />;
    }
    const there = effectsAt(greed);
    return <td class={value(there) >= value(now) ? "good" : "bad"}>{show(there)}</td>;
  };

  return (
    <section class="panel greed-panel">
      <h2>
        <span>
          Greed
          <NewTag state={state} since="greedRevealed" />
        </span>
        <span class="heading-note">
          {state.greed} · {greedName(state.greed)}
        </span>
      </h2>
      <input
        type="range"
        aria-label="Greed"
        aria-valuetext={`${state.greed}, ${greedName(state.greed)}`}
        min={0}
        max={GREED_MAX}
        value={state.greed}
        onInput={(event) =>
          game.dispatch({ type: "setGreed", value: event.currentTarget.valueAsNumber })
        }
      />
      <table class="effects">
        <thead>
          <tr>
            <th scope="col">With greed at</th>
            <th scope="col">{less === state.greed ? "" : less}</th>
            <th scope="col">
              <b>now</b>
            </th>
            <th scope="col">{more === state.greed ? "" : more}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name}>
              <th scope="row">{row.name}</th>
              {sideCell(row, less)}
              <td>
                <b>{row.show(now)}</b>
              </td>
              {sideCell(row, more)}
            </tr>
          ))}
        </tbody>
      </table>
      {automationUnlocked(state, "greed") && (
        // The same two lines either way, since the slider is right above and must stay put.
        <div class="greed-auto">
          <p>
            {automationOn(state, "greed")
              ? "A/B testing holds the slider. Move it to take over."
              : "You took over. A/B testing is off, and hurt."}
          </p>
          <CommandButton
            state={state}
            game={game}
            command={{
              type: "setAutomation",
              id: "greed",
              on: !automationOn(state, "greed"),
            }}
          >
            {automationOn(state, "greed") ? "Take over" : "Give it back"}
          </CommandButton>
        </div>
      )}
      <p class="muted">
        More greed: each player pays more, but they like you less.
        {goodwillKnown && ` ${toleranceHint(props)}`}
      </p>
    </section>
  );
}
