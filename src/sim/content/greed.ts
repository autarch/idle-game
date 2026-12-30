export const GREED_MAX = 100;
// Low enough that the player gains by touching the slider as soon as it shows up.
export const GREED_START = 15;
// Prices and rewards that are counted in seconds of income use what the games would earn with the
// slider here, so that moving the slider for a second changes none of them. It is about where a
// player who tunes the slider ends up.
export const GREED_REFERENCE = 50;

// In all of these, greed goes from 0 to 1. Cash uses greed as it is. The rest use greed divided by
// the player's greed tolerance, so research that raises tolerance moves the sweet spot up.
export const GREED_CASH_AT_ZERO = 0.2;
export const GREED_CASH_SLOPE = 2.4;
export const GREED_CHURN = 5;
export const GREED_CHURN_EXPONENT = 3;
export const GREED_STARS = 1.3;
export const GREED_STARS_EXPONENT = 2;
export const GREED_GOODWILL = 42;
// Goodwill moves the tolerance too. It is multiplied by a number from the first of these, for a
// studio that everyone hates, up to the second, for one that everyone loves.
export const GREED_TOLERANCE_HATED = 0.8;
export const GREED_TOLERANCE_LOVED = 1.3;
