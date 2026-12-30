import { JOB_IDS, type JobId } from "../../sim/state";

export type Shares = Record<JobId, number>;

const ALL = 100;

// Moves one slider and takes what it needs from the others, or gives them what is left. The others
// keep their balance, so that the player only ever has to think about the slider they hold. It
// works for any set of shares that add up to 100: the jobs of phase 2 and the compute of phase 3.
export function moveShare<K extends string>(
  ids: readonly K[],
  shares: Readonly<Record<K, number>>,
  id: K,
  value: number,
  isUnlocked: (id: K) => boolean = () => true,
): Record<K, number> {
  const others = ids.filter((other) => other !== id && isUnlocked(other));
  const wanted = others.length === 0 ? ALL : Math.min(ALL, Math.max(0, value));
  const theirs = others.reduce((sum, other) => sum + shares[other], 0);
  const moved = Object.fromEntries(ids.map((each) => [each, 0])) as Record<K, number>;
  moved[id] = wanted;
  for (const other of others) {
    // With nothing to scale up, what is left is split evenly.
    const part = theirs > 0 ? shares[other] / theirs : 1 / others.length;
    moved[other] = (ALL - wanted) * part;
  }
  return moved;
}

export const moveSlider = (
  shares: Shares,
  job: JobId,
  value: number,
  isUnlocked: (job: JobId) => boolean,
): Shares => moveShare(JOB_IDS, shares, job, value, isUnlocked);

// Less than this is only rounding.
const SAME = 0.001;

// Moves sliders, and remembers how the others were before the one that is moving now. Each step of a
// drag starts from there, so pulling one to 100 and back does not cost the others their balance. It
// lasts until another slider moves and not only until the drag ends, since a key moves it by one step.
export class ShareHand<K extends string> {
  #ids: readonly K[];
  #id: K | null = null;
  #start: Record<K, number> | null = null;
  #result: Record<K, number> | null = null;

  constructor(ids: readonly K[]) {
    this.#ids = ids;
  }

  move(
    shares: Readonly<Record<K, number>>,
    id: K,
    value: number,
    isUnlocked: (id: K) => boolean = () => true,
  ): Record<K, number> {
    const result = this.#result;
    // The shares can also change without this, and then the old ones mean nothing.
    const isMine =
      result !== null && this.#ids.every((each) => Math.abs(shares[each] - result[each]) < SAME);
    if (this.#start === null || id !== this.#id || !isMine) {
      this.#id = id;
      this.#start = { ...shares };
    }
    this.#result = moveShare(this.#ids, this.#start, id, value, isUnlocked);
    return this.#result;
  }
}

export class SliderHand extends ShareHand<JobId> {
  constructor() {
    super(JOB_IDS);
  }
}

// Whole numbers that still add up to 100. Plain rounding can show three jobs at 33%.
export function wholeSharesOf<K extends string>(
  ids: readonly K[],
  shares: Readonly<Record<K, number>>,
): Record<K, number> {
  const whole: Record<K, number> = { ...shares };
  let missing = ALL;
  for (const id of ids) {
    whole[id] = Math.floor(shares[id]);
    missing -= whole[id];
  }
  const byRest = ids.toSorted((a, b) => shares[b] - whole[b] - (shares[a] - whole[a]));
  for (const id of byRest.slice(0, Math.round(missing))) {
    whole[id] += 1;
  }
  return whole;
}

export const wholeShares = (shares: Shares): Shares => wholeSharesOf(JOB_IDS, shares);
