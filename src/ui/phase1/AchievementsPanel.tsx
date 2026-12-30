import { useState } from "preact/hooks";
import { ACHIEVEMENTS } from "../../sim/content/achievements";
import { reached } from "../../sim/milestones";
import { Cup } from "../shared/Cup";
import { NewTag } from "../shared/NewTag";
import type { PanelProps } from "../types";
import { label } from "../words";

export function AchievementsPanel({ state }: PanelProps) {
  const [picked, setPicked] = useState<string | null>(null);
  const earned = ACHIEVEMENTS.filter(({ id }) => state.achievements[id] !== undefined);
  const newest = earned.toSorted(
    (a, b) => (state.achievements[b.id] ?? 0) - (state.achievements[a.id] ?? 0),
  )[0];
  const shown = ACHIEVEMENTS.find(({ id }) => id === picked) ?? newest;
  return (
    <section class="panel achievements-panel">
      <h2>
        <span>
          {label(state, "Achievements")}
          <NewTag state={state} since="achievementsOn" />
        </span>
        <span class="heading-note">
          {earned.length} of {ACHIEVEMENTS.length}
        </span>
      </h2>
      <div class="cups" onPointerLeave={() => setPicked(null)}>
        {ACHIEVEMENTS.map(({ id, name }) => (
          <button
            key={id}
            type="button"
            class={`cup ${state.achievements[id] === undefined ? "locked" : ""}`}
            aria-label={`${name}${state.achievements[id] === undefined ? ", not earned" : ""}`}
            aria-pressed={shown?.id === id}
            onClick={() => setPicked(id)}
            onPointerEnter={() => setPicked(id)}
          >
            <Cup />
          </button>
        ))}
      </div>
      <p class="cup-text">
        {shown === undefined ? (
          "None yet. That would have been one, if we counted it."
        ) : (
          <>
            <b>{shown.name}.</b>{" "}
            {shown.id === "maximumGreed" && !reached(state, "greedRevealed")
              ? "It is for something you do not have yet."
              : shown.description}
          </>
        )}
      </p>
    </section>
  );
}
