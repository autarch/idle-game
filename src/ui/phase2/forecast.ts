import type { ForecastPoint } from "../../sim/platform";

export type Trend = "up" | "down" | "flat";

export interface Outlook {
  trend: Trend;
  // The best moment that is coming, or null if right now is as good as it gets.
  peak: ForecastPoint | null;
}

// How far ahead the arrow looks. It is about as long as it takes to turn the factory around.
const TREND_SECONDS = 60;
// Smaller changes than these are not worth a click.
const TREND_SIZE = 0.05;
const PEAK_SIZE = 0.08;

export function outlook(points: readonly ForecastPoint[]): Outlook {
  const now = points[0];
  if (now === undefined) {
    return { trend: "flat", peak: null };
  }
  const soon = points.find((point) => point.in >= TREND_SECONDS) ?? now;
  const change = soon.demand - now.demand;
  const best = points.reduce((top, point) => (point.demand > top.demand ? point : top), now);
  return {
    trend: Math.abs(change) < TREND_SIZE ? "flat" : change > 0 ? "up" : "down",
    peak: best.demand - now.demand > PEAK_SIZE ? best : null,
  };
}

// What to say about a theme that has no better moment coming. That alone does not make it a good
// one: it can be on its way down, or be the same all the time.
export function withoutPeak(points: readonly ForecastPoint[]): string {
  const { trend } = outlook(points);
  if (trend !== "flat") {
    return trend === "down" ? "falling" : "almost at its peak";
  }
  const now = points[0]?.demand ?? 0;
  const lowest = Math.min(now, ...points.map(({ demand }) => demand));
  return now - lowest > PEAK_SIZE ? "at its peak now" : "steady";
}
