export const FIRST_GAME_CODE = 130;
export const GAME_CODE_GROWTH = 1.16;
// Quality is the size of the game, next to the first one, to this power.
export const QUALITY_EXPONENT = 0.9;

// The Ship game button shows up before the player can afford the first game, so there is something
// to aim for.
export const SHIP_REVEAL_CODE = 70;

// New players per second for a brand new game of quality 1, with 3 stars and nothing else going on.
export const PLAYERS_PER_SECOND = 0.5;
// The share of a game's players who leave each second while it is new.
export const CHURN_PER_SECOND = 0.014;
// A game that is no longer fresh loses players this many times faster on top of that.
export const STALE_CHURN = 1;
// The share of its freshness that a game loses each second.
export const FRESHNESS_DECAY_PER_SECOND = 0.008;
export const CASH_PER_PLAYER_SECOND = 0.01;

export const BASE_RATING = 3.8;
// New players are multiplied by a number that is 1 at 3 stars and changes by this for each star.
export const PLAYERS_PER_STAR = 0.22;
// The share of the distance to its target that a rating covers each second.
export const RATING_DRIFT_PER_SECOND = 0.03;

export const APPEAL_MIN = 0.85;
export const APPEAL_MAX = 1.15;
export const HIT_CHANCE = 0.07;
export const HIT_APPEAL = 1.9;
// How much a game's luck shows in its stars.
export const STARS_PER_APPEAL = 1;
export const STARS_PER_APPEAL_MAX = 0.6;

// The first update of a game costs this share of its size, and each one after that costs more.
export const UPDATE_COST_SHARE = 0.4;
export const UPDATE_COST_GROWTH = 1.5;
export const UPDATE_FRESHNESS = 0.5;
// There is nothing to update while the game still feels new.
export const UPDATE_BELOW_FRESHNESS = 0.8;

// A game that is no longer fresh and has fewer players than this is retired.
export const RETIRE_BELOW_PLAYERS = 0.5;
export const RETIRE_BELOW_FRESHNESS = 0.05;
// Players also give up on a game when it is down to this share of its best day. Otherwise big games
// would sit in the list for an hour.
export const RETIRE_BELOW_PEAK_SHARE = 0.02;
// Older retired games are dropped, so that the save does not grow forever.
export const RETIRED_GAMES_KEPT = 20;

// From here on, the updates that the studio ships by itself. The research shows up once there are
// this many live games, and a programmer to do the work.
export const AUTO_UPDATE_AFTER_GAMES = 4;
// The share of new code that goes to updates, in percent. The player can move it between the two
// limits.
export const AUTO_UPDATE_SHARE_START = 25;
export const AUTO_UPDATE_SHARE_MIN = 5;
export const AUTO_UPDATE_SHARE_MAX = 80;
// A game is updated once it is less fresh than this. An update adds UPDATE_FRESHNESS, and any of
// that above 1 is lost, so this is as early as it gets with nothing wasted.
export const AUTO_UPDATE_BELOW_FRESHNESS = 0.5;
// A game is left to fade once its next update costs more than this share of a new game.
export const AUTO_UPDATE_MAX_COST_SHARE = 0.5;
