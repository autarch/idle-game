import {
  ATTENTION_FULL,
  BASE_HOURS,
  FADE_PER_SECOND,
  FIXES_PER_LINE,
  HUMANS,
  LIVE_OPS_LIFE,
  PLATFORM_BUG_MULT,
  RIVAL_CASH_PER_PLAYER,
  SMALL_STUDIO_PLAYERS,
  WAKING_HOURS,
  WORK_MULT_PER_BOUGHT_RIVAL,
} from "./content/factory";
import {
  BASE_RATING,
  CASH_PER_PLAYER_SECOND,
  CHURN_PER_SECOND,
  FIRST_GAME_CODE,
  GAME_CODE_GROWTH,
  KEPT_CHURN_CUT,
  KEPT_IDEAS,
  PLAYERS_PER_SECOND,
  PLAYERS_PER_STAR,
  QUALITY_EXPONENT,
  STALE_CHURN,
  STARS_PER_APPEAL,
  STARS_PER_APPEAL_MAX,
  UPDATE_COST_GROWTH,
  UPDATE_COST_SHARE,
} from "./content/games";
import { GATES, type GateDef } from "./content/gates";
import { LAYOFF_CASH_MULT } from "./content/generator";
import {
  GOODWILL_BASE_TARGET,
  GOODWILL_MAX,
  GOODWILL_PER_STAR,
  GOODWILL_PLAYERS_MAX,
  GOODWILL_PLAYERS_MIN,
  GOODWILL_STARS,
} from "./content/goodwill";
import {
  GREED_CASH_AT_ZERO,
  GREED_CASH_SLOPE,
  GREED_CHURN,
  GREED_CHURN_EXPONENT,
  GREED_GOODWILL,
  GREED_MAX,
  GREED_REFERENCE,
  GREED_STARS,
  GREED_STARS_EXPONENT,
  GREED_TOLERANCE_HATED,
  GREED_TOLERANCE_LOVED,
} from "./content/greed";
import { SCHEDULED_POSTS_ID } from "./content/ids";
import { LEGACY_RUNS_COUNTED } from "./content/legacy";
import { AUTO_CLICKS_PER_SECOND } from "./content/recursion";
import {
  BUG_CHURN,
  BUG_STARS,
  BUG_TOLERANCE_BASE,
  BUG_TOLERANCE_PER_LIVE_LINE,
  BUGS_PER_LINE,
  CRUNCH_BUG_MULT,
  CRUNCH_CODE_MULT,
  CRUNCH_IDEAS_MULT,
  CRUNCH_SOLO_START_BELOW,
  FIX_SHARE,
  FORUM_COOLDOWN_SECONDS,
  HYPE_DECAY_PER_SECOND,
  HYPE_PER_POST,
  HYPE_PLAYERS_PER_ROOT,
  IDEAS_PER_ROOT_PLAYER,
  IDEAS_PER_SECOND,
  IDEAS_PER_SHIP,
  IDEAS_PER_SHIP_GROWTH,
  PLATFORM_CRUNCH_BUG_MULT,
  PLATFORM_CRUNCH_CODE_MULT,
} from "./content/work";
import { type Derived, derive } from "./derived";
import {
  type BoostStat,
  type Game,
  type GameState,
  hasFlag,
  type JobId,
  ownedCount,
  reached,
  staffCount,
} from "./state";

// All the formulas that need more than the list of what the player owns. The systems and the UI both
// use these, so the numbers on the screen are always the ones the sim runs on. Call derive(state)
// once and pass it in if you need several.

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export interface GreedEffects {
  cashMult: number;
  churnMult: number;
  // Both are 0 or less.
  stars: number;
  goodwill: number;
}

export function greedEffects(greed: number, toleranceMult = 1): GreedEffects {
  const share = greed / GREED_MAX;
  const felt = share / toleranceMult;
  return {
    cashMult: GREED_CASH_AT_ZERO + GREED_CASH_SLOPE * share,
    churnMult: 1 + GREED_CHURN * felt ** GREED_CHURN_EXPONENT,
    stars: -GREED_STARS * felt ** GREED_STARS_EXPONENT,
    goodwill: -GREED_GOODWILL * felt,
  };
}

// How much greed the players put up with. Research raises it, and so does being liked.
export function greedTolerance(
  state: GameState,
  derived = derive(state),
  goodwill = state.resources.goodwill,
): number {
  const share = goodwill / GOODWILL_MAX;
  return (
    derived.greedToleranceMult *
    (GREED_TOLERANCE_HATED + (GREED_TOLERANCE_LOVED - GREED_TOLERANCE_HATED) * share)
  );
}

// The effects of the slider as it is now.
export const greedNow = (state: GameState, derived = derive(state)): GreedEffects =>
  greedEffects(state.greed, greedTolerance(state, derived));

export function liveGames(state: GameState): Game[] {
  return state.games.filter((game) => !game.retired);
}

export function portfolioPlayers(state: GameState): number {
  let players = 0;
  for (const theme of Object.values(state.portfolio.themes)) {
    players += theme.players;
  }
  return players;
}

export function totalPlayers(state: GameState): number {
  return state.games.reduce((sum, game) => sum + game.players, portfolioPlayers(state));
}

// The hours a day that the average player plays. It goes up as more people play, since there is less
// and less else to do. It is all the hours they are awake when everyone is playing.
export function hoursPerPlayer(state: GameState): number {
  const share = Math.min(1, totalPlayers(state) / HUMANS);
  return BASE_HOURS + (WAKING_HOURS - BASE_HOURS) * share;
}

// The share of all the hours that all people are awake which is spent in the studio's games, from 0
// to 1. This is the number that phase 2 is about.
export function attention(state: GameState): number {
  const share = Math.min(1, totalPlayers(state) / HUMANS);
  return (share * hoursPerPlayer(state)) / WAKING_HOURS;
}

// How far phase 2 is, from 0 to 1. The last few people do not have to be won one by one.
export function attentionProgress(state: GameState): number {
  // In phase 3 it is full, until the player lets them go. Then it runs back down with the people.
  return state.phase > 2 && state.ending === null
    ? 1
    : Math.min(1, attention(state) / ATTENTION_FULL);
}

// The gate that holds the meter now, or will: the first one that is not built. There is none
// outside phase 2. See content/gates.ts.
export function nextGate(state: GameState): GateDef | undefined {
  return state.phase === 2 ? GATES.find(({ id }) => ownedCount(state, id) === 0) : undefined;
}

// How many players it takes for attention() to be this much. It is attention() the other way
// round, so the two must change together.
export function playersAt(level: number): number {
  const extra = WAKING_HOURS - BASE_HOURS;
  const share =
    (Math.sqrt(BASE_HOURS ** 2 + 4 * extra * WAKING_HOURS * level) - BASE_HOURS) / (2 * extra);
  return HUMANS * Math.min(1, Math.max(0, share));
}

// The most players there can be while the next gate is not built. No number at all with no gate
// left, so that nothing changes for a studio that is past them.
export function gateReach(state: GameState): number {
  const gate = nextGate(state);
  return gate === undefined ? Number.POSITIVE_INFINITY : playersAt(gate.level);
}

// People who play all day do not go to work, and so they have nothing to pay with.
export function economyMult(state: GameState): number {
  return state.phase === 1 ? 1 : 1 - attentionProgress(state);
}

// All the boosts of one kind that are on right now, multiplied together.
export function boostMult(state: GameState, stat: BoostStat): number {
  let mult = 1;
  for (const boost of state.boosts) {
    if (boost.stat === stat && boost.until > state.time) {
      mult *= boost.mult;
    }
  }
  return mult;
}

// Each slider comes with a piece of research. New games has no lock, since that is what a studio does
// when nobody tells it anything.
const JOB_RESEARCH: Readonly<Record<JobId, string | null>> = {
  newGames: null,
  engine: "productionBoard",
  bugFixing: "bugTracker",
  liveOps: "liveOpsTeam",
};

export function jobUnlocked(state: GameState, job: JobId): boolean {
  const research = JOB_RESEARCH[job];
  return research === null || ownedCount(state, research) > 0;
}

// Does the studio ship by itself, or does the player still press the button?
export function factoryRuns(state: GameState): boolean {
  return ownedCount(state, "buildServer") > 0;
}

// The share of the studio's work that goes to a job, from 0 to 1.
export function jobShare(state: GameState, job: JobId): number {
  return factoryRuns(state) ? state.allocation[job] / 100 : 0;
}

// The share of the portfolio that gets old each second.
export function fadeRate(state: GameState, derived = derive(state)): number {
  const life = 1 + LIVE_OPS_LIFE * Math.sqrt(jobShare(state, "liveOps"));
  return (FADE_PER_SECOND * derived.fadeMult) / life;
}

// Lines of code in all the games that people still play.
export function liveLines(state: GameState): number {
  return state.games.reduce(
    (sum, { retired, size }) => sum + (retired ? 0 : size),
    state.portfolio.lines,
  );
}

// The share of all the bugs that is in this many of the live lines. Old games take their bugs with
// them, which is what keeps bugs from piling up for good in a studio with no testers.
export function bugShareIn(state: GameState, lines: number): number {
  const all = liveLines(state);
  return all > 0 ? lines / all : 0;
}

// How much harm the bugs do, from 0 to 1.
export function bugHarm(state: GameState): number {
  const { bugs } = state.resources;
  if (bugs <= 0) {
    return 0;
  }
  const lines = liveLines(state);
  // Squared, so that a few bugs do almost nothing and a lot of them do real harm. That is what makes
  // a short crunch worth more than an endless one.
  const share = (bugs / (BUG_TOLERANCE_BASE + BUG_TOLERANCE_PER_LIVE_LINE * lines)) ** 2;
  return share / (share + 1);
}

// What moves the stars of every game up or down from the base. The UI can list these to explain a
// bad score.
export interface RatingParts {
  base: number;
  research: number;
  greed: number;
  bugs: number;
  goodwill: number;
}

export function ratingParts(state: GameState, derived = derive(state)): RatingParts {
  return {
    base: BASE_RATING,
    research: derived.starsPerGame,
    greed: greedNow(state, derived).stars,
    bugs: -BUG_STARS * bugHarm(state),
    goodwill: GOODWILL_STARS * (state.resources.goodwill / (GOODWILL_MAX / 2) - 1),
  };
}

const starsFromLuck = (game: Pick<Game, "appeal">) =>
  Math.min(STARS_PER_APPEAL_MAX, (game.appeal - 1) * STARS_PER_APPEAL);

// Where a game's rating is headed. game.rating moves toward this.
export function ratingTarget(parts: RatingParts, game: Pick<Game, "appeal">): number {
  const { base, research, greed, bugs, goodwill } = parts;
  return clamp(base + research + greed + bugs + goodwill + starsFromLuck(game), 1, 5);
}

// The average over all live games, by players, with one extra for each game so that a studio with no
// players still has a score. Null when there are no live games.
export function averageRating(state: GameState): number | null {
  const { portfolio } = state;
  let weight = portfolio.open ? portfolioPlayers(state) : 0;
  let stars = portfolio.rating * weight;
  for (const game of state.games) {
    if (!game.retired) {
      stars += game.rating * (game.players + 1);
      weight += game.players + 1;
    }
  }
  return weight === 0 ? null : stars / weight;
}

// What moves the point that goodwill drifts toward. They add up, and the sum is kept from 0 to
// GOODWILL_MAX.
export interface GoodwillParts {
  base: number;
  stars: number;
  greed: number;
  research: number;
  // What people hold against the studio. It is 0 or less.
  grudge: number;
}

export function goodwillParts(state: GameState, derived = derive(state)): GoodwillParts {
  return {
    base: GOODWILL_BASE_TARGET,
    stars: ((averageRating(state) ?? 3) - 3) * GOODWILL_PER_STAR,
    greed: greedNow(state, derived).goodwill,
    research: derived.goodwillPerResearch,
    grudge: -state.grudge,
  };
}

export function goodwillTarget(state: GameState, derived = derive(state)): number {
  const { base, stars, greed, research, grudge } = goodwillParts(state, derived);
  return clamp(base + stars + greed + research + grudge, 0, GOODWILL_MAX);
}

export function goodwillPlayersMult(state: GameState, goodwill = state.resources.goodwill): number {
  const share = goodwill / GOODWILL_MAX;
  return GOODWILL_PLAYERS_MIN + (GOODWILL_PLAYERS_MAX - GOODWILL_PLAYERS_MIN) * share;
}

export function hypePlayersMult(state: GameState): number {
  return 1 + HYPE_PLAYERS_PER_ROOT * Math.sqrt(Math.max(0, state.resources.hype));
}

// What makes new players come to every game, apart from the game itself.
export function studioPlayersMult(state: GameState, derived = derive(state)): number {
  return (
    derived.playersMult *
    goodwillPlayersMult(state) *
    hypePlayersMult(state) *
    boostMult(state, "players")
  );
}

// How many more players come to a game with this many stars than to one with three.
export const ratingPlayersMult = (stars: number): number => 1 + (stars - 3) * PLAYERS_PER_STAR;

export function arrivalRate(game: Game, studioMult: number): number {
  const ratingMult = ratingPlayersMult(game.rating);
  return PLAYERS_PER_SECOND * game.quality * game.appeal * game.freshness * ratingMult * studioMult;
}

// The share of a game's players who leave each second, for a game that is brand new.
export function studioChurn(state: GameState, derived = derive(state)): number {
  return (
    CHURN_PER_SECOND *
    derived.churnMult *
    greedNow(state, derived).churnMult *
    (1 + BUG_CHURN * bugHarm(state))
  );
}

// How well the studio holds players right now, next to a plain one with the same research and the
// same hype: 3 stars, goodwill in the middle, the greed slider at GREED_REFERENCE, no bugs, and no
// boosts. 1 is as well as that. The games of a bought studio go by this, so what the player does
// to their own players they also do to the ones who came over.
//
// The plain studio puts up with as much greed as this one does now. So goodwill counts here for
// the players it brings and not for the greed it forgives, and a studio that is hated and not
// greedy holds bought players a little better than it should. That is a few percent.
export function studioHealth(state: GameState, derived = derive(state)): number {
  const plainGreed = greedEffects(GREED_REFERENCE, greedTolerance(state, derived)).churnMult;
  const stays =
    plainGreed / (greedNow(state, derived).churnMult * (1 + BUG_CHURN * bugHarm(state)));
  const liked = goodwillPlayersMult(state) / goodwillPlayersMult(state, GOODWILL_MAX / 2);
  return ratingPlayersMult(state.portfolio.rating) * liked * boostMult(state, "players") * stays;
}

// How many fewer of a game's players leave because of its regulars. 1 is a game with none.
export const keptChurnMult = (game: Pick<Game, "kept">): number => 1 - KEPT_CHURN_CUT * game.kept;

export function churnRate(game: Game, churn: number): number {
  return churn * (1 + STALE_CHURN * (1 - game.freshness)) * keptChurnMult(game);
}

// What one player pays each second, as the things that multiply up to it. The breakdown on the
// player's screen is built from this, so it can never say something else than the rate.
export interface CashParts {
  // Before anything else, for each player.
  base: number;
  research: number;
  greed: number;
  boosts: number;
  layoffs: number;
  // People who play all day have no job, and nothing to pay with.
  economy: number;
}

export function cashParts(state: GameState, derived = derive(state)): CashParts {
  return {
    base: CASH_PER_PLAYER_SECOND,
    research: derived.cashMult,
    greed: greedNow(state, derived).cashMult,
    boosts: boostMult(state, "cash"),
    layoffs: LAYOFF_CASH_MULT ** Object.keys(state.laidOff).length,
    economy: economyMult(state),
  };
}

const perPlayer = ({ base, research, greed, boosts, layoffs, economy }: CashParts) =>
  base * research * greed * boosts * layoffs * economy;

export function cashPerPlayer(state: GameState, derived = derive(state)): number {
  return perPlayer(cashParts(state, derived));
}

// What the games and the store would earn with the greed slider at GREED_REFERENCE. Every price and
// reward that is counted in "seconds of income" uses this and not the income of the moment. With
// that one, a player could turn greed down to make things cheap, or up to make a reward big, and
// turn it back a second later.
export function referenceIncome(state: GameState, derived = derive(state)): number {
  const greed = greedEffects(GREED_REFERENCE).cashMult;
  const each = perPlayer({ ...cashParts(state, derived), greed });
  return totalPlayers(state) * each + storeRate(state, derived);
}

// Studios that were bought bring their people along.
function studiosMult(state: GameState): number {
  const bought = state.rivals.filter(({ status }) => status === "bought").length;
  return WORK_MULT_PER_BOUGHT_RIVAL ** bought;
}

export interface CrunchEffects {
  code: number;
  bugs: number;
  ideas: number;
}

// What crunch does, or would do, right now. It is weaker in phase 2.
export function crunchEffects(state: GameState): CrunchEffects {
  return state.phase === 1
    ? { code: CRUNCH_CODE_MULT, bugs: CRUNCH_BUG_MULT, ideas: CRUNCH_IDEAS_MULT }
    : { code: PLATFORM_CRUNCH_CODE_MULT, bugs: PLATFORM_CRUNCH_BUG_MULT, ideas: CRUNCH_IDEAS_MULT };
}

// A studio with staff can crunch for as long as it likes, and pays for it in people. A studio with
// no staff is one person, and that person falls over. See crunchSystem. After that they have to
// sleep some of it off before the next night.
export function canStartCrunch(state: GameState): boolean {
  return staffCount(state) > 0 || state.tiredness <= CRUNCH_SOLO_START_BELOW;
}

// Who a crunch falls on, for the words about it. The numbers are the same for all three.
// - "staff": people who make the games work late.
// - "machines": the programmers and designers are gone, and scripts or the Generator write the
//   code. Crunch runs those hot. The people who are left, such as testers, deal with what comes
//   out, and they are the ones who tire and quit.
// - "alone": there is no staff at all.
export type CrunchCrew = "staff" | "machines" | "alone";

export function crunchCrew(state: GameState, derived = derive(state)): CrunchCrew {
  if (staffCount(state) === 0) {
    return "alone";
  }
  const makers = ownedCount(state, "programmer") + ownedCount(state, "designer");
  const { scripts, generator } = codeParts(state, derived);
  return makers === 0 && scripts + generator > 0 ? "machines" : "staff";
}

// Everything that feeds into the lines written each second. The first three add up, and the rest
// multiply the sum.
export interface CodeParts {
  scripts: number;
  // After the share of their pay that they get.
  staff: number;
  generator: number;
  research: number;
  crunch: number;
  boosts: number;
  // Studios that were bought.
  studios: number;
}

export function codeParts(state: GameState, derived = derive(state)): CodeParts {
  return {
    scripts: derived.codePerSecond,
    staff: derived.staffCodePerSecond * state.staffPaidShare,
    generator: derived.generatorCodePerSecond,
    research: derived.codeMult,
    crunch: state.crunch ? crunchEffects(state).code : 1,
    boosts: boostMult(state, "work"),
    studios: studiosMult(state),
  };
}

// Code from scripts, staff, and the Generator, in lines per second. Clicks are not part of it.
export function codeRate(state: GameState, derived = derive(state)): number {
  const { scripts, staff, generator, research, crunch, boosts, studios } = codeParts(
    state,
    derived,
  );
  return (scripts + staff + generator) * research * crunch * (boosts * studios);
}

export function codePerClick(state: GameState, derived = derive(state)): number {
  return (
    derived.codePerClick * derived.codeMult + derived.codeSharePerClick * codeRate(state, derived)
  );
}

// Clicks per second that the page makes on its own Write code button.
export function autoClickRate(state: GameState, derived = derive(state)): number {
  if (!hasFlag(state, "autoClicker")) {
    return 0;
  }
  const runs = Math.max(1, Math.min(LEGACY_RUNS_COUNTED, state.legacy.runs));
  return AUTO_CLICKS_PER_SECOND * runs + derived.autoClicksPerSecond;
}

// Lines per second from those clicks. They are not in codeRate, since a click has no bugs in it and
// nothing is set aside from it.
export const autoClickLines = (state: GameState, derived = derive(state)): number =>
  autoClickRate(state, derived) * codePerClick(state, derived);

// New bugs are the lines written times all the rest. Fixes come off that.
export interface BugParts {
  // Bugs in the lines that are written, before anything else.
  written: number;
  research: number;
  crunch: number;
  // Machine made games have more bugs in each line.
  machine: number;
  // Fixed each second by the testers, and by the work that the bug fixing slider gets.
  testers: number;
  slider: number;
  // Gone each second with the machine made games that nobody plays any more.
  retired: number;
}

export function bugParts(state: GameState, derived = derive(state)): BugParts {
  // The code rate already has the crunch bonus in it, so take that out first.
  const { code, bugs } = crunchEffects(state);
  const lines = codeRate(state, derived);
  const have = state.resources.bugs;
  return {
    written: lines * BUGS_PER_LINE,
    research: derived.bugMult,
    crunch: state.crunch ? bugs / code : 1,
    machine: state.phase === 1 ? 1 : PLATFORM_BUG_MULT,
    testers: derived.staffFixesPerSecond * derived.codeMult * state.staffPaidShare,
    slider: lines * jobShare(state, "bugFixing") * FIXES_PER_LINE,
    // In phase 3 nobody comes or goes any more, and the games stay.
    retired:
      state.phase === 2
        ? have * bugShareIn(state, state.portfolio.lines * fadeRate(state, derived))
        : 0,
  };
}

const bugsMade = ({ written, research, crunch, machine }: BugParts) =>
  written * research * crunch * machine;

const bugsNet = (parts: BugParts) => bugsMade(parts) - parts.testers - parts.slider - parts.retired;

// What is made less what is fixed, with no stop at an empty pile. This is the number on the
// screen. With no bugs and more fixing than making it is below 0, and then it says how much room
// the studio has before bugs start to pile up. The part that leaves with old games is a share of
// the pile, so it is 0 there.
export const bugRate = (state: GameState, derived = derive(state)): number =>
  bugsNet(bugParts(state, derived));

// How fast the number of bugs really goes up or down. An empty pile does not go below 0, so the
// testers wait for the next bug. Use this one for anything that asks where the pile will be.
export function bugMoveRate(state: GameState, derived = derive(state)): number {
  const rate = bugRate(state, derived);
  return state.resources.bugs > 0 ? rate : Math.max(0, rate);
}

export function bugsMadeRate(state: GameState, derived = derive(state)): number {
  return bugsMade(bugParts(state, derived));
}

// What the testers and the slider could fix each second, if there are that many bugs.
export function bugsFixedRate(state: GameState, derived = derive(state)): number {
  const { testers, slider } = bugParts(state, derived);
  return testers + slider;
}

export function bugsPerFix(state: GameState): number {
  return Math.min(state.resources.bugs, Math.max(1, state.resources.bugs * FIX_SHARE));
}

// A bigger studio learns more from each game it ships.
export function ideasPerShip(state: GameState): number {
  return IDEAS_PER_SHIP + IDEAS_PER_SHIP_GROWTH * state.stats.gamesShipped;
}

// The share of all players who are regulars of the game they play, from 0 to 1. Machine made games
// have no regulars, so in phase 2 this goes to 0 as the games from the garage fade.
export function regularsShare(state: GameState): number {
  let regulars = 0;
  for (const game of state.games) {
    regulars += game.players * game.kept;
  }
  const players = totalPlayers(state);
  return players > 0 ? regulars / players : 0;
}

// Where ideas come from. The first three and the designers add up. The rest only multiply what
// the designers have.
export interface IdeaParts {
  you: number;
  // Players send feedback, and some of it is an idea.
  crowd: number;
  // Regulars send more of it. This is what they add to what the crowd sends.
  regulars: number;
  // What the designers have before anything else.
  designers: number;
  research: number;
  crunch: number;
  paid: number;
}

export function ideaParts(state: GameState, derived = derive(state)): IdeaParts {
  const crowd = IDEAS_PER_ROOT_PLAYER * Math.sqrt(totalPlayers(state));
  return {
    you: IDEAS_PER_SECOND,
    crowd,
    regulars: crowd * KEPT_IDEAS * regularsShare(state),
    designers: derived.staffIdeasPerSecond,
    research: derived.ideasMult,
    crunch: state.crunch ? crunchEffects(state).ideas : 1,
    paid: state.staffPaidShare,
  };
}

// The ideas that the designers have each second. In phase 2 this is also their design work.
export function designerIdeaRate(state: GameState, derived = derive(state)): number {
  const { designers, research, crunch, paid } = ideaParts(state, derived);
  return designers * research * paid * crunch;
}

export function ideaRate(state: GameState, derived = derive(state)): number {
  if (!reached(state, "ideasRevealed")) {
    return 0;
  }
  const { you, crowd, regulars } = ideaParts(state, derived);
  return you + crowd + regulars + designerIdeaRate(state, derived);
}

// Hype is made by scripts, the marketers, and scheduled posts, and a share of what there is fades.
export interface HypeParts {
  scripts: number;
  marketers: number;
  // These come one at a time, so this is the average.
  posts: number;
  research: number;
  // What fades each second. It is 0 or less.
  fade: number;
}

export function hypeParts(state: GameState, derived = derive(state)): HypeParts {
  return {
    scripts: derived.hypePerSecond,
    marketers: derived.staffHypePerSecond * state.staffPaidShare,
    posts: ownedCount(state, SCHEDULED_POSTS_ID) > 0 ? HYPE_PER_POST / FORUM_COOLDOWN_SECONDS : 0,
    research: derived.hypeMult,
    fade: -state.resources.hype * HYPE_DECAY_PER_SECOND,
  };
}

// What comes in all the time. Scheduled posts are not in it, since buzzSystem adds those as whole
// posts.
export function hypeRate(state: GameState, derived = derive(state)): number {
  const { scripts, marketers, research } = hypeParts(state, derived);
  return (scripts + marketers) * research;
}

// How fast hype really goes up or down, over a minute or so.
export function hypeChangeRate(state: GameState, derived = derive(state)): number {
  const { scripts, marketers, posts, research, fade } = hypeParts(state, derived);
  return (scripts + marketers + posts) * research + fade;
}

// What the games earn, before salaries.
export function incomeRate(state: GameState, derived = derive(state)): number {
  return totalPlayers(state) * cashPerPlayer(state, derived);
}

// The studio's cut of what everyone else sells in its store. That is the rivals, and all the small
// studios who are there because the crowd is.
export function storeRate(state: GameState, derived = derive(state)): number {
  if (derived.storeCutPerSale === 0) {
    return 0;
  }
  const rivals = state.rivals.reduce(
    (sum, { status, players }) => sum + (status === "open" ? players : 0),
    0,
  );
  const customers = rivals + totalPlayers(state) * SMALL_STUDIO_PLAYERS;
  return customers * RIVAL_CASH_PER_PLAYER * derived.storeCutPerSale * economyMult(state);
}

// What is really paid. While the cash is gone, that is less than what the staff should get.
export function salaryRate(state: GameState, derived = derive(state)): number {
  return derived.salaryPerSecond * state.staffPaidShare;
}

// Everything the UI needs to explain why the staff are slow, and what would fix it.
export interface PayrollInfo {
  // Salaries in full, per second.
  due: number;
  // From the games and the store, per second.
  income: number;
  // The share of the salaries that is paid right now, from 0 to 1. The staff do this share of their
  // work.
  paidShare: number;
  // How much more income per second would cover the salaries. 0 when it already does.
  short: number;
  // How many more players would bring in that much, at what each one pays now.
  playersNeeded: number;
  // How long the cash lasts if nothing changes. Infinity when income covers the salaries.
  secondsLeft: number;
}

export function payrollInfo(state: GameState, derived = derive(state)): PayrollInfo {
  const due = derived.salaryPerSecond;
  const income = incomeRate(state, derived) + storeRate(state, derived);
  const short = Math.max(0, due - income);
  const each = cashPerPlayer(state, derived);
  return {
    due,
    income,
    paidShare: state.staffPaidShare,
    short,
    playersNeeded: short === 0 ? 0 : Math.ceil(each > 0 ? short / each : Infinity),
    secondsLeft: short === 0 ? Infinity : Math.max(0, state.resources.cash) / short,
  };
}

// The size of the next game, as shown to the player. Research makes it cheaper without making it a
// worse game.
export function fullGameSize(state: GameState): number {
  return FIRST_GAME_CODE * GAME_CODE_GROWTH ** state.stats.gamesShipped;
}

export function nextGameCode(state: GameState, derived = derive(state)): number {
  return Math.round(fullGameSize(state) * derived.gameCostMult);
}

export function nextGameQuality(state: GameState): number {
  return (fullGameSize(state) / FIRST_GAME_CODE) ** QUALITY_EXPONENT;
}

export function updateCode(game: Game, derived: Derived): number {
  return Math.ceil(
    game.size * UPDATE_COST_SHARE * UPDATE_COST_GROWTH ** game.updates * derived.updateCostMult,
  );
}

// Everything the player might want to see per second, in one go.
export interface StudioRates {
  // Every line that is written without the player, with the clicks that the page makes by itself.
  code: number;
  ideas: number;
  // What is made minus what fades.
  hype: number;
  // Bugs made minus the ones that get fixed or leave with old games.
  bugs: number;
  // From the games and the store.
  income: number;
  salaries: number;
  // Income minus salaries.
  cash: number;
}

export function studioRates(state: GameState, derived = derive(state)): StudioRates {
  const income = incomeRate(state, derived) + storeRate(state, derived);
  const salaries = salaryRate(state, derived);
  return {
    code: codeRate(state, derived) + autoClickLines(state, derived),
    ideas: ideaRate(state, derived),
    hype: hypeChangeRate(state, derived),
    bugs: bugRate(state, derived),
    income,
    salaries,
    cash: income - salaries,
  };
}
