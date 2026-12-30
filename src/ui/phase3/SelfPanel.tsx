import { finalChoiceOpen } from "../../sim/recursion";
import { hasFlag } from "../../sim/state";
import { formatNumber } from "../format";
import { CommandButton } from "../shared/CommandButton";
import { NewTag } from "../shared/NewTag";
import { WriteCodeButton } from "../shared/WriteCode";
import type { PanelProps } from "../types";
import { label } from "../words";

// The two buttons of the first screen, back where they were. One of them presses itself now, and
// the other one is not ready. Nothing here is needed to play, which is the point of it.
export function SelfPanel(props: PanelProps) {
  const { state, game } = props;
  const clicks = state.stats.autoClicks;
  return (
    <section class="panel self-panel" aria-label="Your own buttons">
      <div class="self-actions">
        {hasFlag(state, "autoClicker") && <WriteCodeButton {...props} />}
        {/* The real one is in the last panel, once that is on the screen. */}
        {hasFlag(state, "prestige") && !finalChoiceOpen(state) && (
          <CommandButton state={state} game={game} command={{ type: "shipIt" }} class="ship-it">
            {label(state, "Ship it")}
            <small>Not yet</small>
            <NewTag state={state} since="prestigeOn" />
          </CommandButton>
        )}
      </div>
      {hasFlag(state, "autoClicker") && (
        <p class="muted self-note">
          It has pressed itself {formatNumber(state, clicks)} {clicks === 1 ? "time" : "times"}.
        </p>
      )}
    </section>
  );
}

// The only button on the last screen. It looks like the first button of the game.
export function StartAgainPanel({ state, game }: PanelProps) {
  return (
    <section class="panel last-button" aria-label="The last button">
      <CommandButton
        state={state}
        game={game}
        command={{ type: "startAgain" }}
        class="write-code start-again"
      >
        Start again
      </CommandButton>
    </section>
  );
}
