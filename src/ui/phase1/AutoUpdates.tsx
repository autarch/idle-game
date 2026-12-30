import { AUTO_UPDATE_SHARE_MAX, AUTO_UPDATE_SHARE_MIN } from "../../sim/content/games";
import { factoryRuns, updateCode } from "../../sim/rates";
import { autoUpdateQueue, autoUpdatesUnlocked } from "../../sim/updates";
import { formatNumber } from "../format";
import { Bar } from "../shared/Bar";
import { CommandButton } from "../shared/CommandButton";
import { NewTag } from "../shared/NewTag";
import type { PanelProps } from "../types";

const SHARE_STEP = 5;

// What the code that was set aside is for.
function NextUpdate({ state, derived }: PanelProps) {
  const next = autoUpdateQueue(state, derived)[0];
  if (next === undefined) {
    return <p class="muted">No game is worth an update right now, so it takes no code.</p>;
  }
  const cost = updateCode(next, derived);
  const { pool } = state.autoUpdate;
  return (
    <p class="split-line">
      <span class="auto-next">Next: {next.name}</span>
      <Bar value={Math.min(1, pool / cost)} label={`Code for the update of ${next.name}`} />
      <span class="figure">
        {formatNumber(state, pool, true)} of {formatNumber(state, cost)} lines
      </span>
    </p>
  );
}

// Takes the place of most presses of the Update buttons in the table below it.
export function AutoUpdates(props: PanelProps) {
  const { state, game } = props;
  // The factory takes all of the code, and nothing here would do anything.
  if (!autoUpdatesUnlocked(state) || factoryRuns(state)) {
    return null;
  }
  const { on, share } = state.autoUpdate;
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
            ? `use up to ${share}% of new code, on the games that gain the most from it.`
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
            <NextUpdate {...props} />
          </>
        )}
      </div>
    </div>
  );
}
