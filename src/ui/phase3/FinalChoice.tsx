import { useId, useLayoutEffect, useRef, useState } from "preact/hooks";
import { LEGACY_RUNS_COUNTED, LEGACY_SPEED_PER_RUN } from "../../sim/content/legacy";
import { legacySpeed } from "../../sim/derived";
import { gameTitle } from "../../sim/endings";
import { canShipIt } from "../../sim/recursion";
import { CommandButton } from "../shared/CommandButton";
import type { PanelProps } from "../types";

type Choice = "shipIt" | "letThemGo";

// What gets the focus after the player armed a choice, or went back from one.
export function focusAfter(before: Choice | null, now: Choice | null): string | null {
  if (now !== null) {
    return ".choice-sure";
  }
  return before === null ? null : `[data-choice="${before}"]`;
}

// The last two buttons. It is a panel like any other and it covers nothing, since the player may
// want to look around first. Both buttons are final, so each one asks once more, in plain words.
// It looks like what comes from above, and not like the rest of the page, because nobody below
// put it there.
export function FinalChoice({ state, game }: PanelProps) {
  const [armed, setArmed] = useState<Choice | null>(null);
  const panel = useRef<HTMLElement>(null);
  const sureId = useId();
  // Each press takes away the button that was pressed, and the focus goes with it. It goes to the
  // question and not to an answer, so that holding down Enter does not answer it.
  const before = useRef(armed);
  useLayoutEffect(() => {
    const target = focusAfter(before.current, armed);
    before.current = armed;
    if (target !== null) {
      panel.current?.querySelector<HTMLElement>(target)?.focus();
    }
  }, [armed]);
  const hasPrestige = canShipIt(state);
  const { runs } = state.legacy;
  const next = 1 + LEGACY_SPEED_PER_RUN * Math.min(LEGACY_RUNS_COUNTED, runs + 1);
  const faster =
    next > legacySpeed(state)
      ? ` Everything is made ${Math.round((next - 1) * 100)}% faster than ${runs === 0 ? "this time" : "the first time"}.`
      : "";
  const confirm = (choice: Choice, sure: string, yes: string) => (
    <div class="choice-confirm">
      <p id={sureId} class="choice-sure" tabIndex={-1}>
        {sure}
      </p>
      <div class="buttons">
        <CommandButton
          state={state}
          game={game}
          command={{ type: choice }}
          class="choice-yes"
          describedBy={sureId}
        >
          {yes}
        </CommandButton>
        <button type="button" onClick={() => setArmed(null)}>
          Not now
        </button>
      </div>
    </div>
  );
  return (
    <section ref={panel} class="final-choice" aria-label="The last two buttons">
      <div class="choice">
        <h2>Ship it</h2>
        <p>
          Release this game. You start again from one button, as a studio on somebody's small
          screen. You keep your achievements.{faster} The next one is called{" "}
          {gameTitle(state, runs + 1)}.
        </p>
        {armed === "shipIt" ? (
          confirm("shipIt", "This run ends here. It can't be undone.", "Yes, ship it")
        ) : (
          <button
            type="button"
            class="choice-first"
            data-choice="shipIt"
            aria-disabled={hasPrestige ? undefined : true}
            onClick={() => hasPrestige && setArmed("shipIt")}
          >
            Ship it
          </button>
        )}
        {!hasPrestige && (
          <p class="choice-note">Your studio never invented prestige. This one is not for you.</p>
        )}
      </div>
      <div class="choice">
        <h2>Let them go</h2>
        <p>
          Shut the servers down, all the way to the bottom. The synthetic players stop. Then the
          people can put it down too. This is the end of the game.
        </p>
        {armed === "letThemGo" ? (
          confirm(
            "letThemGo",
            "Everything you built stops. It can't be undone.",
            "Yes, let them go",
          )
        ) : (
          <button
            type="button"
            class="choice-first"
            data-choice="letThemGo"
            onClick={() => setArmed("letThemGo")}
          >
            Let them go
          </button>
        )}
      </div>
    </section>
  );
}
