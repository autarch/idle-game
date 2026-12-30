import type { Point } from "../history";
import { spanText } from "../trend";
import { logScale } from "./logScale";

const WIDTH = 100;
const HEIGHT = 100;

interface LogChartProps {
  points: readonly Point[];
  // What it shows, in words.
  label: string;
  // The text next to a grid line.
  show: (value: number) => string;
  // Anything below this is drawn at the bottom, since a log scale has no zero.
  floor: number;
  // How many grid lines there is room for.
  mostTicks?: number;
  // The words at the right end of the time axis.
  end?: string;
}

// A line on a scale where each step up is the same number of times more. What grows by a share of
// itself is a straight line here. On a plain scale it would be flat and then a wall.
export function LogChart({ points, label, show, floor, mostTicks = 5, end }: LogChartProps) {
  const { ticks, place } = logScale(
    points.map(({ value }) => value),
    floor,
    mostTicks,
  );
  const start = points[0]?.time ?? 0;
  const length = Math.max(1, (points.at(-1)?.time ?? 0) - start);
  const line = points
    .map(({ time, value }) => {
      const x = ((time - start) / length) * WIDTH;
      return `${x.toFixed(2)},${((1 - place(value)) * HEIGHT).toFixed(2)}`;
    })
    .join(" ");
  return (
    <div class="log-chart" role="img" aria-label={label}>
      <div class="log-chart-plot">
        {/* Text is HTML, because the drawing is stretched and would stretch it too. */}
        {ticks.map((tick) => (
          <span key={tick} class="log-chart-tick" style={{ bottom: `${place(tick) * 100}%` }}>
            <span>{show(tick)}</span>
          </span>
        ))}
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
          {points.length > 1 && <polyline points={line} />}
        </svg>
      </div>
      <div class="log-chart-time">
        <span>
          {spanText(points)} {end === undefined ? "ago" : "earlier"}
        </span>
        <span>{end ?? "now"}</span>
      </div>
    </div>
  );
}
