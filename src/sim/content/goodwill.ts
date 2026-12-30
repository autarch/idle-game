export const GOODWILL_START = 50;
export const GOODWILL_MAX = 100;

// Goodwill drifts toward a target. A studio with no greed and 3 star games heads for this.
export const GOODWILL_BASE_TARGET = 66;
export const GOODWILL_PER_STAR = 10;
// The share of the distance to the target covered each second.
export const GOODWILL_DRIFT_PER_SECOND = 0.01;

// New players are multiplied by a number from the first of these, at 0 goodwill, up to the second,
// at 100. It never gets near zero, so a hated studio is slow but not dead.
export const GOODWILL_PLAYERS_MIN = 0.75;
export const GOODWILL_PLAYERS_MAX = 1.25;
// The most that goodwill can move a rating, up or down.
export const GOODWILL_STARS = 0.35;
