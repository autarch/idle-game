// The numbers behind the small screen of a studio in the stack. They are in a file of their own,
// with no imports, since the milestones need them and the rest of the text of the stack needs
// things that need the milestones.

// A release inside a layer every this many seconds, so that the small screens keep changing.
export const LAYER_RELEASE_SECONDS = 9;

// The worlds get smaller on the way down, since nobody inside checks. Each has this many times
// fewer people in it than the one above, and never fewer than the last number.
export const LAYER_PEOPLE_DIVISOR = 8;
export const LAYER_PEOPLE_MIN = 12;
// Time runs faster in each layer than in the one above, by this much.
export const LAYER_SPEED = 3;
// A studio in a layer goes through the same game as the player did. These are the shares of its way
// to the wall at which each part starts.
export const LAYER_FIRST_GAME_AT = 0.03;
export const LAYER_STAFF_AT = 0.12;
export const LAYER_PHASE2_AT = 0.3;
export const LAYER_GENERATOR_AT = 0.6;
export const LAYER_PHASE3_AT = 0.8;
// What its counters come to at the wall, as powers of ten. They start at 25 lines and one game.
export const LAYER_CODE_START = 25;
export const LAYER_CODE_DIGITS = 6.3;
export const LAYER_GAMES_DIGITS = 4.1;
// Its Write code button, in clicks per second at depth 2. The UI should not try to draw more than
// LAYER_CLICKS_MAX of them.
export const LAYER_CLICKS_PER_SECOND = 3;
export const LAYER_CLICKS_MAX = 20;

// The names on the leaderboard that are not studios in the stack.
export const LEADERBOARD_YOU = "You";
export const LEADERBOARD_ABOVE = "(above)";

// The most staff that a studio in a layer has, just before its Generator.
export const LAYER_STAFF_MOST = 180;
// Its cash at the moment that money stops, as a power of ten.
export const LAYER_CASH_DIGITS = 11.5;
// Its attention meter shows nothing for a long time, and then all at once, like the real thing.
// The higher this is, the later and the steeper the climb.
export const LAYER_ATTENTION_POWER = 6;

// No two studios in the stack are the same. Each is one of these kinds, and the kind changes what
// its counters come to and how it gets there. None of this changes a number of the player's own
// game. It is only what the small screen shows.
export type LayerKind = "plain" | "greedy" | "tiny" | "crunch" | "hit" | "clean";

export interface LayerKindDef {
  id: LayerKind;
  // What the small screen says about it.
  note: string;
  // Added to the powers of ten that its lines, its cash, and its games come to at the wall.
  codeDigits: number;
  cashDigits: number;
  gamesDigits: number;
  // Its staff at the most, next to LAYER_STAFF_MOST.
  staffMult: number;
  // The shape of its way to the wall. Below 1 it is quick through its garage and slow at the
  // end, above 1 it is the other way around. It gets to the wall at the same moment either way.
  pace: number;
}

// The studio at depth 2 is the one that the log talks about, step by step, so it is like the
// player's own.
export const LAYER_KIND_FIRST: LayerKindDef = {
  id: "plain",
  note: "A studio like yours.",
  codeDigits: 0,
  cashDigits: 0,
  gamesDigits: 0,
  staffMult: 1,
  pace: 1,
};

// The ones below it take turns, so that two layers next to each other are never the same kind.
export const LAYER_KINDS: readonly LayerKindDef[] = [
  {
    id: "greedy",
    note: "A greedy one. It built every trick there is, and then one more.",
    codeDigits: -0.2,
    cashDigits: 1.3,
    gamesDigits: 0.3,
    staffMult: 1.3,
    pace: 0.8,
  },
  {
    id: "tiny",
    note: "A tiny one. It never hired more than a few people.",
    codeDigits: -0.9,
    cashDigits: -0.9,
    gamesDigits: -0.8,
    staffMult: 0.05,
    pace: 1.35,
  },
  {
    id: "crunch",
    note: "It crunched the whole way. Most of its staff left to farm goats.",
    codeDigits: 0.8,
    cashDigits: 0.3,
    gamesDigits: 0.5,
    staffMult: 0.45,
    pace: 0.7,
  },
  {
    id: "hit",
    note: "One silly hit paid for everything. It has shipped very little since.",
    codeDigits: -0.5,
    cashDigits: 0.7,
    gamesDigits: -1.6,
    staffMult: 0.6,
    pace: 1.15,
  },
  {
    id: "clean",
    note: "It kept its hands clean. It took the long way.",
    codeDigits: 0.2,
    cashDigits: -0.6,
    gamesDigits: 0.1,
    staffMult: 1.6,
    pace: 1.25,
  },
];
// On top of its kind, each studio is off by up to this much, in powers of ten and in each
// direction, on each of its counters. Its staff is off by up to this share.
export const LAYER_JITTER_DIGITS = 0.35;
export const LAYER_JITTER_STAFF = 0.3;
