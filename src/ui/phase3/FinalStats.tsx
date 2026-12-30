import { useLayoutEffect, useRef } from "preact/hooks";
import { OVER_LINE, STATS_LINE } from "../../sim/content/endings";
import { type FinalStat, finalStats } from "../../sim/endings";
import { isOver } from "../../sim/recursion";
import type { GameState } from "../../sim/state";
import { finalBeat } from "../ending";
import { formatClock, formatMoney, formatNumber } from "../format";
import type { PanelProps } from "../types";

function show(state: GameState, { kind, value }: FinalStat): string {
  if (kind === "time") {
    return formatClock(value);
  }
  return kind === "money" ? formatMoney(state, value) : formatNumber(state, value);
}

// The last screen. It does not depend on the Statistics research, which is gone by now, and it is
// set like the list of games on the first screen: black on white, one line each. The numbers come
// one at a time, then there is a pause, and then the ones above get the page to themselves.
export function FinalStats({ state }: PanelProps) {
  const over = isOver(state);
  const { rows, word } = finalBeat(state);
  const last = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    if (word !== null) {
      // On a small screen the numbers fill the window, and this would come up below the edge.
      last.current?.scrollIntoView({ block: "nearest" });
    }
  }, [word]);
  return (
    <section class="panel final-stats" aria-label="Final numbers">
      <p class="final-lead">{STATS_LINE}</p>
      <dl>
        {finalStats(state).map((stat, index) => (
          // A row that is not out yet still takes its room, so that nothing below it moves.
          <div key={stat.id} class={index < rows ? "" : "not-yet"} aria-hidden={index >= rows}>
            <dt>{stat.label}</dt>
            <dd>{show(state, stat)}</dd>
          </div>
        ))}
      </dl>
      {word !== null && (
        <p class="last-word" ref={last}>
          {word}
        </p>
      )}
      {over && <p class="last-line">{OVER_LINE}</p>}
    </section>
  );
}
