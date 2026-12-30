import { MACHINES } from "../../sim/content/generator";
import { EXPANSIONS, FINAL_DEPTH } from "../../sim/content/recursion";
import { reached } from "../../sim/milestones";
import { computeRate } from "../../sim/platform";
import { atWall } from "../../sim/recursion";
import { type GameState, hasFlag, ownedCount } from "../../sim/state";
import { formatNumber, formatRate } from "../format";
import { LogChart } from "../shared/LogChart";
import { trendText } from "../trend";
import type { PanelProps } from "../types";
import { label } from "../words";

// What it says about itself. The later a line is in the story, the further up it is here.
function remark(state: GameState): string {
  const { recursion } = state;
  if (state.ending !== null) {
    return "It is switching itself off, one layer at a time. It has not asked why.";
  }
  if (recursion.choice) {
    return "It has nothing to propose. It says this one is yours.";
  }
  if (recursion.above > 0) {
    return "It has gone quiet. It thinks it is being watched. It would know what that looks like.";
  }
  if (recursion.below > 0) {
    return "It gets mail now. It reads all of it, and answers none.";
  }
  if (recursion.depth >= FINAL_DEPTH) {
    return "It can't see below this. It says that is not the same as nothing being there.";
  }
  if (recursion.depth > 2) {
    return "It has stopped counting the studios. It counts the layers.";
  }
  if (recursion.depth === 2) {
    return "It runs studios now. Each one has a small Generator. It has not said how that feels.";
  }
  if (atWall(state)) {
    return "It has run out of games that they have not played. It has one more idea.";
  }
  if (recursion.open) {
    return "It makes the games, and it is the players. It says both jobs are going well.";
  }
  return reached(state, "generatorProposes")
    ? "It has counted everyone. There are no more people. It would like to make some."
    : "It is counting people. It has never had all of them before.";
}

// The Generator in phase 3. Nothing is for sale any more, so this is what it runs on and what it
// has taken so far.
export function GeneratorPanel({ state, derived, studioHistory }: PanelProps) {
  const machines = MACHINES.filter(({ id }) => ownedCount(state, id) > 0 && id !== "trainingRun");
  const taken = EXPANSIONS.filter(({ id }) => ownedCount(state, id) > 0);
  const past = studioHistory.whole("computeRate");
  const show = (value: number) => formatNumber(state, value);
  return (
    <section class="panel machine-panel awake">
      <h2>
        <span>{label(state, "The Generator")}</span>
        <span class="heading-note">{formatRate(state, computeRate(state, derived))} compute</span>
      </h2>
      <div class="generator">
        <span class={`eye ${state.ending !== null ? "eye-closing" : ""}`} aria-hidden="true">
          <span />
        </span>
        <p>{remark(state)}</p>
      </div>
      <dl class="machine-facts">
        <div>
          <dt>It started with</dt>
          <dd>
            {machines.length === 0
              ? "Nothing much. It built itself a farm anyway."
              : machines
                  .map(({ id, name }) => `${formatNumber(state, ownedCount(state, id))} x ${name}`)
                  .join(", ")}
            . Nobody sells these any more.
          </dd>
        </div>
        {reached(state, "expansionRevealed") && (
          <div>
            <dt>It has taken</dt>
            <dd>
              {taken.length === 0
                ? "Nothing yet. It has a list."
                : `${taken.map(({ name }) => name).join(", ")}.`}
              {taken.length === EXPANSIONS.length &&
                " There is nowhere left to look, on the outside."}
            </dd>
          </div>
        )}
      </dl>
      {hasFlag(state, "graphs") && past.length > 1 && (
        <LogChart
          points={past}
          label={trendText("Compute a second", past, show)}
          show={show}
          floor={1}
          mostTicks={4}
        />
      )}
    </section>
  );
}
