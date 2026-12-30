import {
  AUTO_UPDATE_ADVICE,
  AUTO_UPDATE_SHARE_MAX,
  AUTO_UPDATE_SHARE_MIN,
} from "../../sim/content/games";
import { factoryRuns } from "../../sim/rates";
import { type AutoUpdateInfo, autoUpdateInfo, autoUpdatesUnlocked } from "../../sim/updates";
import { formatNumber, formatRate } from "../format";
import { Bar } from "../shared/Bar";
import { CommandButton } from "../shared/CommandButton";
import { NewTag } from "../shared/NewTag";
import type { PanelProps } from "../types";

const SHARE_STEP = 5;

// What the code that was set aside is for.
function NextUpdate({ state, info: { next } }: PanelProps & { info: AutoUpdateInfo }) {
  if (next === null) {
    return <p class="muted">No game is worth an update right now, so it takes no code.</p>;
  }
  const { cost, game } = next;
  const { pool } = state.autoUpdate;
  return (
    <p class="split-line">
      <span class="auto-next">Next: {game.name}</span>
      <Bar value={Math.min(1, pool / cost)} label={`Code for the update of ${game.name}`} />
      <span class="figure">
        {formatNumber(state, pool, true)} of {formatNumber(state, cost)} lines
      </span>
    </p>
  );
}

// What updates are good for in the long run, by hand or not.
function Regulars({ state, info }: Pick<PanelProps, "state"> & { info: AutoUpdateInfo }) {
  return (
    <p class="muted">
      Regulars: <b>{Math.round(info.regulars * 100)}%</b> of players. Updates make them. They stay
      longer and send ideas: <b>{formatRate(state, info.regularsIdeas)}</b>.
    </p>
  );
}

// Takes the place of most presses of the Update buttons in the table below it.
export function AutoUpdates(props: PanelProps) {
  const { state, game, derived } = props;
  // The factory takes all of the code, and nothing here would do anything.
  if (!autoUpdatesUnlocked(state) || factoryRuns(state)) {
    return null;
  }
  const { on, share } = state.autoUpdate;
  const info = autoUpdateInfo(state, derived);
  return (
    <div class="auto-updates">
      <CommandButton
        state={state}
        game={game}
        command={{ type: "setAutoUpdates", on: !on }}
        class="switch"
        pressed={on}
        label="Automatic updates"
      >
        {on ? "on" : "off"}
      </CommandButton>
      <div>
        <p>
          <b>Automatic updates</b>
          <NewTag state={state} since="autoUpdatesOn" />{" "}
          {on
            ? `use up to ${share}% of new code. The best deal goes first. When deals are close, the stalest game goes first.`
            : "are off. Games only get the updates that you press."}
        </p>
        {on && (
          <>
            <input
              type="range"
              aria-label="Share of new code for updates"
              aria-valuetext={`${share}%`}
              min={AUTO_UPDATE_SHARE_MIN}
              max={AUTO_UPDATE_SHARE_MAX}
              step={SHARE_STEP}
              value={share}
              onInput={(event) =>
                game.dispatch({
                  type: "setAutoUpdates",
                  on,
                  share: event.currentTarget.valueAsNumber,
                })
              }
            />
            <p class="auto-advice">{AUTO_UPDATE_ADVICE[info.advice]}</p>
            <NextUpdate info={info} {...props} />
          </>
        )}
        <Regulars state={state} info={info} />
      </div>
    </div>
  );
}
