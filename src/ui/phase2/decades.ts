// The meter has one box for each power of ten, since the share spends most of the phase below one
// percent. A plain bar would look broken, and then it would jump.
export interface Decade {
  // The share at the right end of the box, from 0 to 1.
  top: number;
  label: string;
  // How full it is, from 0 to 1.
  fill: number;
}

// The first box ends at 0.01%, and the last one at everything.
const TOPS: readonly [number, string][] = [
  [0.0001, "0.01%"],
  [0.001, "0.1%"],
  [0.01, "1%"],
  [0.1, "10%"],
  [1, "100%"],
];

// Where the first box starts to fill.
export const FIRST_BOX_FROM = 0.00001;

export function decades(progress: number): Decade[] {
  const height = progress > 0 ? Math.log10(progress) : Number.NEGATIVE_INFINITY;
  return TOPS.map(([top, label]) => ({
    top,
    label,
    fill: Math.min(1, Math.max(0, height - Math.log10(top) + 1)),
  }));
}
