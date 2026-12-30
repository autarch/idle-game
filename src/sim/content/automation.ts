import type { StaffId } from "./ids";

// How many of each role HR wants, next to the others.
export const STAFF_SHARES: Readonly<Record<StaffId, number>> = {
  programmer: 5,
  designer: 3,
  marketer: 1.5,
  qa: 1.5,
};

// What the player can tell HR to hire more of. Programmers write the lines, and designers decide
// how good the lines are, so this is the choice between more games and better ones.
export const HIRING_FOCUS_IDS = ["programmers", "balanced", "designers"] as const;
export type HiringFocus = (typeof HIRING_FOCUS_IDS)[number];

// What HR wants with each focus. The total is the same, so the studio does not get bigger.
export const STAFF_SHARES_BY_FOCUS: Readonly<
  Record<HiringFocus, Readonly<Record<StaffId, number>>>
> = {
  programmers: { ...STAFF_SHARES, programmer: 6.5, designer: 1.5 },
  balanced: STAFF_SHARES,
  designers: { ...STAFF_SHARES, programmer: 3.5, designer: 4.5 },
};
