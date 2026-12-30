// Numbers for code, bugs, ideas, and hype.

export const CRUNCH_CODE_MULT = 3;
export const CRUNCH_BUG_MULT = 3;
// Nobody has a good idea at 2 in the morning.
export const CRUNCH_IDEAS_MULT = 0.9;
// In phase 2 the studio is too big for one person to lock the door of. Crunch still helps there, but
// it must not be a button to press every few minutes for two hours.
export const PLATFORM_CRUNCH_CODE_MULT = 1.3;
export const PLATFORM_CRUNCH_BUG_MULT = 1.5;
// Rested staff do not quit. Crunch wears them out over this many seconds, and it takes them longer to
// get over it. So a short crunch now and then is cheap, and one that never ends is not.
export const CRUNCH_TIRE_SECONDS = 150;
export const CRUNCH_REST_SECONDS = 210;
// How often each member of staff quits during crunch when they are as tired as they can get. It goes
// with the square of tiredness.
export const CRUNCH_QUITS_PER_STAFF_SECOND = 1 / 150;
// A studio with no staff has nobody who can quit, so its crunch needs a limit of its own. It ends
// by itself when the one person in it is as tired as they can get, and it can't start again
// until their tiredness is down to this.
export const CRUNCH_SOLO_START_BELOW = 0.5;

// Bugs in each line that a script or a programmer writes. Lines the player writes have none, since
// the bugs would show up before anything could be done about them.
export const BUGS_PER_LINE = 0.02;
// One bug fix by hand removes one bug or this share of them, whichever is more. Without the share,
// the button would be no use after the first few minutes.
export const FIX_SHARE = 0.03;
// Players put up with some bugs, and with more of them in bigger games. When there are this many,
// bugs do half the harm they can.
export const BUG_TOLERANCE_BASE = 12;
export const BUG_TOLERANCE_PER_LIVE_LINE = 0.012;
export const BUG_STARS = 1.8;
// More bugs also make players leave faster.
export const BUG_CHURN = 0.6;

// Ideas the player has alone, once ideas have appeared.
export const IDEAS_PER_SECOND = 0.025;
// Players send feedback. Some of it is an idea. This is multiplied by the square root of the number
// of players, so that a crowd helps but does not replace designers.
export const IDEAS_PER_ROOT_PLAYER = 0.0015;
export const IDEAS_PER_SHIP = 1;
// Each game teaches this much more than the one before it.
export const IDEAS_PER_SHIP_GROWTH = 0.1;

export const HYPE_DECAY_PER_SECOND = 0.012;
export const HYPE_PER_POST = 10;
export const HYPE_PER_SHIP = 4;
export const FORUM_COOLDOWN_SECONDS = 30;
// New players are multiplied by 1 plus the square root of hype times this.
export const HYPE_PLAYERS_PER_ROOT = 0.12;

// How many the Buy x10 button buys. The command takes any count, and the research only puts the
// button on the screen.
export const BULK_BUY_COUNT = 10;
