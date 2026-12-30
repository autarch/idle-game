// Each word is used from this much appeal up to the next one.
const HEAT: readonly [number, string][] = [
  [0, "cold"],
  [0.55, "cool"],
  [0.85, "fine"],
  [1.15, "warm"],
  [1.45, "hot"],
];

// How much people want a theme right now, in one word.
export const heatWord = (appeal: number): string =>
  HEAT.findLast(([from]) => appeal >= from)?.[1] ?? "cold";
