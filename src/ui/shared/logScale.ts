export interface LogScale {
  // Powers of ten, lowest first. The first and the last are the edges of the chart.
  ticks: number[];
  // Where a value goes, from 0 at the bottom to 1 at the top.
  place: (value: number) => number;
}

// More than this, and one moment without cash would flatten all the rest.
const MOST_DECADES = 7;

export function logScale(values: readonly number[], floor: number, mostTicks: number): LogScale {
  const heights = values.map((value) => Math.log10(Math.max(floor, value)));
  const highest = Math.max(Math.log10(floor), ...heights);
  const highestTop = Math.max(Math.ceil(highest - 1e-9), Math.floor(Math.log10(floor) + 1e-9) + 1);
  const lowest = Math.max(
    highestTop - MOST_DECADES,
    Math.min(highestTop - 1, Math.floor(Math.min(...heights))),
  );
  // The range grows until whole steps fit, so that both edges have a label. It grows down first, but
  // not below the floor, where the labels would be wrong.
  const step = Math.max(1, Math.ceil((highestTop - lowest) / (mostTicks - 1)));
  const steps = Math.ceil((highestTop - lowest) / step);
  const bottom = Math.max(Math.round(Math.log10(floor)), highestTop - steps * step);
  const top = bottom + steps * step;
  return {
    ticks: Array.from({ length: steps + 1 }, (_, index) => 10 ** (bottom + index * step)),
    place: (value) => {
      const height = value > 0 ? Math.log10(value) : Number.NEGATIVE_INFINITY;
      return Math.min(1, Math.max(0, (height - bottom) / (top - bottom)));
    },
  };
}
