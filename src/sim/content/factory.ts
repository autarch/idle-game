// Numbers for the portfolio, the sliders, data, and attention.

export const HUMANS = 8_000_000_000;
export const WAKING_HOURS = 16;
// Hours a day for a player in a world where hardly anyone plays.
export const BASE_HOURS = 1;
// Phase 2 ends at this share, and the meter says 100%. The people who are left do not need to be won
// one by one, which would take forever and be no fun.
export const ATTENTION_FULL = 0.95;
// The meter counts as held at a gate from this share of the gate's level. Players only ever come
// close to it, and never quite get there.
export const GATE_HELD_FROM = 0.97;
// Players move toward where they are heading as fast as they come and go. On top of that, the more
// people play, the faster the others follow, since nobody is left to do anything else with. Without
// this, the last tenth of the people would take half an hour.
export const CROWD_PULL_PER_SECOND = 1 / 60;
// How sudden the ceiling is. Players grow freely until near the number of people there are. A higher
// number makes the wall harder.
export const CEILING_SHARPNESS = 12;

// Pull for each line of code, before research. It is close to what a game at the end of phase 1 gets
// for each of its lines, so that the change of phase does not make the studio smaller.
export const STOCK_PER_LINE = 0.0045;
// One game in the portfolio. Small, because most of it is in the engine.
export const LINES_PER_GAME = 2000;
// The least code that can go out as a batch by hand.
export const BATCH_MIN_LINES = 2000;
// A batch by hand is worth this much more for each line. It makes the button feel good for the few
// minutes that it is there.
export const STOCK_PER_BATCH_MULT = 1.25;
export const HYPE_PER_BATCH = 4;
// The share of the portfolio's pull that is gone each second with no live ops.
export const FADE_PER_SECOND = 0.012;
// Games last this many times longer, on top of 1, with all work in live ops. It goes with the square
// root of the share, so that a little live ops goes a long way.
export const LIVE_OPS_LIFE = 3.5;
// New games get better with the work that went into the engine, by this formula:
// (1 + work / ENGINE_LINES) ** ENGINE_EXPONENT
export const ENGINE_LINES = 25_000;
export const ENGINE_EXPONENT = 0.35;
// Machine made games have more bugs in each line.
export const PLATFORM_BUG_MULT = 7.5;
// Bugs fixed for each line of work that goes to bug fixing.
export const FIXES_PER_LINE = 0.5;

export const RELEASES_KEPT = 12;
export const RELEASES_PER_SECOND = 1 / 7;

// Data per second is this times players to the power below. With a power under 1, each new project
// takes about as long as the last one, and not less and less.
export const DATA_PER_PLAYER = 0.0015;
export const DATA_EXPONENT = 0.6;

// What one player brings in for another studio, before the store takes a cut.
export const RIVAL_CASH_PER_PLAYER = 0.02;
// Small studios that sell in the store have this many players for each one of the player's.
export const SMALL_STUDIO_PLAYERS = 0.5;
// The people of a bought studio also work for the player. This is what a buy is still worth late
// in phase 2, when the players who came over are few next to the player's own.
export const WORK_MULT_PER_BOUGHT_RIVAL = 1.1;

// Seconds between two looks at the books by the automatic hires and purchases.
export const AUTOMATION_SECONDS = 2;
// They only buy what costs less than this share of the cash, so the player can still save up.
export const AUTOMATION_CASH_SHARE = 0.2;
export const SALARY_INCOME_SHARE = 0.75;

// The share of a grudge that people let go of each second.
export const GRUDGE_FADE_PER_SECOND = 1 / 540;
export const GRUDGE_MAX = 60;

// The attention meter comes on at this share of everyone's time.
export const ATTENTION_SHOWN_AT = 5e-6;
