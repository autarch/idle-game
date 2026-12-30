import { BATCH_MIN_LINES } from "../../sim/content/factory";
import { formatNumber } from "../format";
import type { PanelProps } from "../types";

// The first thing under the title when phase 2 starts. It says what the player does now, and it goes
// away once the factory does it for them.
export function ShiftPanel({ state }: PanelProps) {
  const lines = state.resources.code;
  return (
    <section class="panel shift-panel">
      <h2>You do not make games anymore</h2>
      <p>You make the thing that makes games. What that means today:</p>
      <ol>
        <li>
          Write code until you have {formatNumber(state, BATCH_MIN_LINES)} lines.{" "}
          <b>
            {lines >= BATCH_MIN_LINES
              ? "You do."
              : `${formatNumber(state, BATCH_MIN_LINES - lines)} to go.`}
          </b>
        </li>
        <li>Ship them all as one batch. The engine picks the names.</li>
        <li>Research Continuous delivery. After that, not even this is your job.</li>
      </ol>
    </section>
  );
}
