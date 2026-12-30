import { formatClock } from "./format";
import type { Point } from "./history";

// What the line does right now is what it did over this long.
const NOW_SECONDS = 60;
// Smaller changes than this do not count.
const STEADY_SHARE = 0.02;
// From here on "x2.0" says more than "+100%".
const TIMES_FROM = 2;

const spanOf = (points: readonly Point[]): number =>
  (points.at(-1)?.time ?? 0) - (points[0]?.time ?? 0);

// A chart in words, for people who can't see it.
export function trendText(
  name: string,
  points: readonly Point[],
  show: (value: number) => string,
): string {
  const first = points[0];
  const last = points.at(-1);
  if (first === undefined || last === undefined || points.length < 2) {
    return `${name}: nothing to compare yet`;
  }
  const before = points.findLast(({ time }) => last.time - time >= NOW_SECONDS) ?? first;
  const change = last.value - before.value;
  const now =
    Math.abs(change) <= Math.abs(before.value) * STEADY_SHARE
      ? "steady"
      : change > 0
        ? "going up"
        : "going down";
  const span = formatClock(spanOf(points));
  return `${name}: from ${show(first.value)} to ${show(last.value)} in the last ${span}, now ${now}`;
}

// How much the value changed from one end of the line to the other, or null if nobody can say.
export function changeText(points: readonly Point[]): string | null {
  const first = points[0];
  const last = points.at(-1);
  if (first === undefined || last === undefined || points.length < 2 || first.value <= 0) {
    return null;
  }
  const times = last.value / first.value;
  if (times >= TIMES_FROM) {
    return `x${times < 100 ? times.toFixed(1) : times.toFixed(0)}`;
  }
  const percent = Math.round((times - 1) * 100);
  return `${percent < 0 ? "-" : "+"}${Math.abs(percent)}%`;
}

export const spanText = (points: readonly Point[]): string => formatClock(spanOf(points));
