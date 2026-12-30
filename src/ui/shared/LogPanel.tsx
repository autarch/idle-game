import { hasFlag } from "../../sim/state";
import { formatClock } from "../format";
import type { PanelProps } from "../types";
import { label } from "../words";

export function LogPanel({ state }: PanelProps) {
  const showTimes = hasFlag(state, "timestamps");
  return (
    <section class="panel log-panel" aria-label="Log" tabIndex={-1}>
      <h2>{label(state, "Log")}</h2>
      {/* The newest is on top, so new lines can be seen without scrolling. */}
      <div class="log scroll" role="log">
        {state.log.toReversed().map((entry) => (
          <p key={entry.id} class={`log-${entry.kind}`}>
            {showTimes && <time>{formatClock(entry.time)}</time>}
            <span>{entry.text}</span>
          </p>
        ))}
      </div>
    </section>
  );
}
