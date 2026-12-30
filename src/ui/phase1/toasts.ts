export const TOAST_SECONDS = 6;
export const TOASTS_AT_ONCE = 2;

export interface Earned {
  id: string;
  // In sim time.
  at: number;
}

// Which toasts are up at `time`. Each one waits until there is a free place for it, and then gets
// its full time. It is worked out again from the start on each draw, so there is no list to keep
// that could get out of step with a loaded save.
export function toastsAt(earned: readonly Earned[], time: number): string[] {
  const freeAt = Array<number>(TOASTS_AT_ONCE).fill(Number.NEGATIVE_INFINITY);
  const shown: string[] = [];
  for (const { id, at } of earned.toSorted((a, b) => a.at - b.at)) {
    const place = freeAt.indexOf(Math.min(...freeAt));
    const from = Math.max(at, freeAt[place] ?? at);
    freeAt[place] = from + TOAST_SECONDS;
    if (from <= time && time < from + TOAST_SECONDS) {
      shown.push(id);
    }
  }
  return shown;
}
