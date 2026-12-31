import { CRUNCH_SOLO_START_BELOW } from "../../sim/content/work";
import { type CrunchCrew, canStartCrunch, crunchCrew, crunchEffects } from "../../sim/rates";
import { hasFlag } from "../../sim/state";
import { Bar } from "../shared/Bar";
import { CommandButton } from "../shared/CommandButton";
import { NewTag } from "../shared/NewTag";
import type { PanelProps } from "../types";

const MOODS: readonly [number, string][] = [
  [0, "Rested. Suspicious of you."],
  [0.05, "Yawning in meetings."],
  [0.3, "Asleep in meetings."],
  [0.55, "Looking at job listings."],
  [0.8, "Looking at goats."],
];

// What the button says while crunch is on.
const STOP: Record<CrunchCrew, string> = {
  staff: "Send them home",
  machines: "Let them cool down",
  alone: "Go to bed",
};

export function CrunchPanel({ state, game, derived }: PanelProps) {
  const { code, bugs, ideas } = crunchEffects(state);
  const percent = Math.round(state.tiredness * 100);
  const mood = MOODS.findLast(([from]) => state.tiredness >= from)?.[1];
  // Tired staff quit. Someone alone can't, so they just fall over. With machines it is the
  // machines that are pushed, and the people who are left pay for it.
  const crew = crunchCrew(state, derived);
  const alone = crew === "alone";
  const spent = !state.crunch && !canStartCrunch(state);
  return (
    <section class={`panel crunch-panel ${state.crunch ? "crunching" : ""}`}>
      <h2>
        <span>
          Crunch
          <NewTag state={state} since="crunchRevealed" />
        </span>
        <span class="heading-note">{state.crunch ? "on" : "off"}</span>
      </h2>
      <CommandButton
        state={state}
        game={game}
        command={{ type: "setCrunch", on: !state.crunch }}
        class="split"
        hotkey="X"
      >
        <span>{state.crunch ? STOP[crew] : "Start crunch"}</span>
        <small>
          code x{code}, bugs x{bugs}, ideas x{ideas}
        </small>
      </CommandButton>
      <p class="split-line">
        <span>Tiredness</span>
        {hasFlag(state, "progressBars") && (
          <Bar
            value={state.tiredness}
            label="Tiredness"
            class={state.tiredness > 0.5 ? "bar-bad" : ""}
          />
        )}
        <span class="figure">{percent}%</span>
      </p>
      {spent ? (
        <p>
          Too tired to start. It is only you here. Rest until tiredness is down to{" "}
          {CRUNCH_SOLO_START_BELOW * 100}%.
        </p>
      ) : (
        <p class="muted">
          {alone
            ? "It is only you here, so crunch ends when you fall asleep."
            : crew === "machines"
              ? `${mood} No programmers or designers are left, so crunch runs the machines hot. The staff who are left deal with what comes out, and tired staff quit.`
              : `${mood} Tired staff quit during crunch.`}
        </p>
      )}
    </section>
  );
}
