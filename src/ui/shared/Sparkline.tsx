import type { Point } from "../history";

const WIDTH = 64;
const HEIGHT = 16;

interface SparklineProps {
  points: readonly Point[];
  // What it shows, in words. Leave it out if the text around it says the same.
  label?: string | undefined;
  class?: string;
  // The line starts at the right edge until it covers this many seconds. Without it, the first few
  // seconds would be blown up to the full width.
  least?: number;
  // Fills whatever box the CSS gives it.
  stretch?: boolean;
}

export function Sparkline({
  points,
  label,
  class: name = "",
  least = 1,
  stretch = false,
}: SparklineProps) {
  const top = Math.max(1, ...points.map(({ value }) => value));
  const end = points.at(-1)?.time ?? 0;
  const length = Math.max(least, end - (points[0]?.time ?? 0));
  // Placed by time and not by index, because a hidden tab is not drawn and leaves a gap.
  const x = (time: number) => (WIDTH - ((end - time) / length) * WIDTH).toFixed(1);
  const y = (value: number) => (HEIGHT - 1 - (Math.max(0, value) / top) * (HEIGHT - 2)).toFixed(1);
  const line = points.map(({ time, value }) => `${x(time)},${y(value)}`).join(" ");
  // Drawn even with too few points, so the row does not change height when the line starts.
  return (
    <svg
      class={`sparkline ${name}`.trim()}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio={stretch ? "none" : undefined}
      role={label === undefined ? undefined : "img"}
      aria-label={label}
      aria-hidden={label === undefined ? "true" : undefined}
    >
      {points.length > 1 && (
        <>
          <polygon points={`${x(points[0]?.time ?? 0)},${HEIGHT} ${line} ${WIDTH},${HEIGHT}`} />
          <polyline points={line} />
        </>
      )}
    </svg>
  );
}
