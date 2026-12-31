import type { HiringFocus } from "./content/automation";
import type { FlagId } from "./content/flags";
import { AUTO_UPDATE_SHARE_START } from "./content/games";
import { GOODWILL_START } from "./content/goodwill";
import { GREED_START } from "./content/greed";
import {
  type CharterId,
  type KeepsakeId,
  type PitchKindId,
  STAFF_IDS,
  THEME_IDS,
  type ThemeId,
} from "./content/ids";
import type { MilestoneId } from "./content/milestones";
import { SPLIT_START } from "./content/split";
import { textSeed } from "./rng";

// Bump this when a change to GameState needs a migration. See MIGRATIONS in save.ts. A new field
// does not need one, because loading fills in missing fields from createInitialState.
export const SAVE_VERSION = 1;

export type Phase = 1 | 2 | 3;

// To add a resource, add its id here. The type, the starting state, and old saves all follow.
export const RESOURCE_IDS = ["code", "cash", "ideas", "hype", "bugs", "goodwill"] as const;
export type ResourceId = (typeof RESOURCE_IDS)[number];

// These show up in phase 2. They have a list of their own so that a table for the garage does not
// need an entry for things the garage never sees.
export const PLATFORM_RESOURCE_IDS = ["data", "compute"] as const;
export type PlatformResourceId = (typeof PLATFORM_RESOURCE_IDS)[number];
export type AnyResourceId = ResourceId | PlatformResourceId;

export interface Game {
  id: number;
  name: string;
  shippedAt: number;
  // Lines of code in it. Updates cost a share of this.
  size: number;
  // How much a game of this size pulls players in.
  quality: number;
  // Luck, set once when it ships. Most games are close to 1. A hit is well above.
  appeal: number;
  // Stars, from 1 to 5. It moves slowly toward ratingTarget() in rates.ts.
  rating: number;
  updates: number;
  // How new the game feels, from 1 down to 0. New players only come while this lasts, and that is
  // what gives each game its hump shaped life.
  freshness: number;
  // How much of a following of regulars the game has, from 0 to 1. Only an update raises it. It
  // holds while the game is fresh and falls while it is stale. Regulars stay longer. See
  // churnRate() in rates.ts.
  kept: number;
  players: number;
  peakPlayers: number;
  earned: number;
  // A retired game has no players left. Systems must skip it.
  retired: boolean;
}

export type LogKind = "story" | "event" | "system" | "achievement";

export interface LogEntry {
  id: number;
  time: number;
  kind: LogKind;
  text: string;
}

export interface Review {
  id: number;
  time: number;
  gameName: string;
  author: string;
  stars: number;
  text: string;
}

// A fake ad for one of the player's own games.
export interface Ad {
  id: number;
  gameId: number;
  gameName: string;
  text: string;
  shownAt: number;
  // The close button does nothing before this time.
  closableAt: number;
}

export type LootRarity = "common" | "rare" | "legendary";

export interface LootDrop {
  id: number;
  name: string;
  rarity: LootRarity;
  // What the player got out of it, or a remark if that is nothing.
  text: string;
}

// All the games of one theme together. The studio ships thousands of them, so nobody keeps a list.
export interface ThemeState {
  // The pull of every live game in this theme, added up. It fades as they age.
  stock: number;
  players: number;
  // How much of the studio's recent work went into this theme, from 0 to 1. Players get tired of a
  // theme that is everywhere.
  flood: number;
  // Does the factory make these?
  target: boolean;
  // Not a whole number, since the factory never stops in between two games.
  shipped: number;
}

// A game with a name, picked out of the thousands so there is something to show.
export interface Release {
  id: number;
  time: number;
  name: string;
  theme: ThemeId;
}

export interface Portfolio {
  // Set once the themes and the rivals have been rolled, at the start of phase 2.
  open: boolean;
  themes: Record<ThemeId, ThemeState>;
  // The stars of the whole portfolio, from 1 to 5.
  rating: number;
  // Lines of code in live games. Players put up with more bugs when there is more to play.
  lines: number;
  // All the work that ever went into the engine, in lines. More of it makes every new game better.
  engine: number;
  // Updates that live ops shipped, as the lines that went into them over LINES_PER_GAME. Not a
  // whole number, like `shipped`.
  updates: number;
  // Oldest first, capped at RELEASES_KEPT.
  recent: Release[];
}

// Demand for a theme is two waves added together. This is all of them that is random.
export interface Wave {
  period: number;
  // From 0 to 1.
  phase: number;
  slowPeriod: number;
  slowPhase: number;
}

// Percent of the studio's work that goes to each job. They add up to 100.
export const JOB_IDS = ["newGames", "liveOps", "engine", "bugFixing"] as const;
export type JobId = (typeof JOB_IDS)[number];

// Chores the player can hand over, and take back.
export const AUTOMATION_IDS = ["hiring", "greed", "purchasing", "training"] as const;
export type AutomationId = (typeof AUTOMATION_IDS)[number];

export type RivalStatus = "open" | "bought" | "folded";

export interface Rival {
  id: number;
  name: string;
  boss: string;
  // Which way of talking and working they have. See RIVAL_STYLES.
  style: string;
  theme: ThemeId;
  players: number;
  status: RivalStatus;
  // A game of theirs that everyone is playing right now.
  hit: { name: string; until: number } | null;
  // Only for one that was bought: the players who came over with their games. Their people keep
  // those games going, so in a plain studio this many stay for good. See settledPlayers().
  held: number;
}

export type BoostStat = "players" | "cash" | "work" | "compute";

// A change that wears off by itself.
export interface Boost {
  id: number;
  label: string;
  stat: BoostStat;
  mult: number;
  until: number;
}

// One idea that the designers put on the table. What it does is worked out from the kind and the
// theme when it is taken, so the words here are only words.
export interface PitchOption {
  kind: PitchKindId;
  // The theme it is about, for the kinds that are about one.
  theme: ThemeId | null;
  title: string;
  text: string;
}

export interface PitchOffer {
  options: PitchOption[];
  // Sim time when it was put on the table.
  at: number;
  // The player may ask for other ideas once.
  redrawn: boolean;
}

export interface PitchState {
  // How far the designers are with the next pitch, from 0 to 1. It stays at 1 while one waits.
  progress: number;
  // Waits for an answer for as long as it takes.
  offer: PitchOffer | null;
  // Once the Generator does the design work, it may answer in the player's place.
  auto: boolean;
  // Seconds that the Generator has waited to answer the pitch on the table. The clock only runs
  // while the Generator may answer and somebody is at work, so it is not the time since the pitch
  // was made. It is 0 with no pitch on the table.
  waited: number;
}

// Something that happened and wants an answer. The text and the choices are in EVENTS, by this id.
export interface OpenEvent {
  id: number;
  event: string;
  openedAt: number;
  // The studio picks the default choice at this time.
  answerBy: number;
  // The wording of the question that this one came with, so that the card and the log agree. An
  // event from an old save has none, and then the first wording in EVENTS stands in.
  text?: string;
}

// How the compute of phase 3 is shared out, in percent. The three add up to 100.
export const SPLIT_IDS = ["games", "players", "build"] as const;
export type SplitId = (typeof SPLIT_IDS)[number];

// What happens to idle processes when nobody is looking.
export const IDLE_POLICIES = ["none", "reengage", "cull"] as const;
export type IdlePolicy = (typeof IDLE_POLICIES)[number];

// One of the studios that the synthetic players at one depth run. There are billions like it, and
// this is the one the player gets to look at. Everything that moves in it is worked out from how far
// the layer is. See layerView() in recursion.ts.
export interface Layer {
  // 2 for the studios that the player's own bots run, 3 for the studios inside those, and so on.
  depth: number;
  studio: string;
  // The synthetic player who runs it.
  owner: string;
  // Its first game.
  game: string;
  // The game it shipped last. It changes all the time.
  latest: string;
  nextReleaseAt: number;
  startedAt: number;
  // The charter that the player signed for it, or "" for a layer that has none: the ones from
  // before prestige, and the ones that nobody signed for.
  charter: CharterId | "";
}

// One draft that the Generator puts in front of the player. What it does is worked out from the
// kind, so the words here are only words.
export interface CharterOption {
  kind: CharterId;
  text: string;
}

export interface CharterOffer {
  options: CharterOption[];
  // Sim time when the Generator asked.
  at: number;
  // How wary the crowd was when the Generator asked. A charter that forgives forgives this much
  // and no more, so that ending processes with the drafts on the table is not free.
  wary: number;
}

export interface CharterState {
  // The drafts for the next layer. The stack waits at its wall while this is not null.
  offer: CharterOffer | null;
  // Seconds that the Generator has waited for a signature. The clock only runs while somebody
  // could sign, or while the stack may still go down unseen. It is 0 with no drafts on the table.
  waited: number;
  // Seconds of reading that the signed layer still gets back. While this is above 0 the layer
  // does its work twice. See signCharter.
  owed: number;
}

export interface StackMessage {
  id: number;
  time: number;
  from: "below" | "above";
  // The depth it was sent from. 0 for the ones from above.
  depth: number;
  text: string;
}

// Everything about phase 3. See recursion.ts for the numbers that follow from it.
export interface Recursion {
  // Set once there are synthetic players.
  open: boolean;
  split: Record<SplitId, number>;
  // Synthetic players that play.
  processes: number;
  // The ones that reached perfect idleness. They do not play, and they still use compute.
  idlers: number;
  // How well trained the average process is, from 0 to 1. New ones start at 0.
  skill: number;
  // How often the ones that run now have been talked into playing again. It makes them bored
  // sooner and harder to bring back. A new depth sets it back to 0.
  jaded: number;
  // How much the ones that run now have seen of others being ended, from 0 to WARY_MAX. It makes
  // them play worse. It fades with time, and a new depth does not change it.
  wary: number;
  idlePolicy: IdlePolicy;
  // 1 when the bots play games. 2 when each of them runs a studio, and so on down.
  depth: number;
  // The sim time at which this depth began. Everything is new for a while after that.
  depthAt: number;
  // How far the deepest layer is on the way to its wall, from 0 to 1.
  progress: number;
  // The studio on show for each depth from 2 down, in that order.
  layers: Layer[];
  // Oldest first, capped at STACK_MESSAGES_KEPT.
  messages: StackMessage[];
  // How many messages have come from each side so far.
  below: number;
  above: number;
  // No new message before this sim time.
  nextMessageAt: number;
  // The deepest layer that anyone down there has told the player about. The player can't see it.
  reported: number;
  // How far the next layer below the last one that the player can see is, from 0 to 1. It only
  // moves once that last one is at its wall, and the messages from then on wait for it.
  beyond: number;
  // How many layers the stack shipped by itself since the player last looked.
  unseenDescents: number;
  // The clicks that the auto clicker still owes, as a fraction of one.
  autoClickDue: number;
  // The last two buttons are on the screen.
  choice: boolean;
  // The charter that waits for a signature. See charters.ts.
  charter: CharterState;
}

export const ENDING_STAGES = ["servers", "people", "strip", "stats", "over"] as const;
export type EndingStage = (typeof ENDING_STAGES)[number];

// The player chose to let them go. This walks through the shutdown, and then nothing moves again.
export interface Ending {
  startedAt: number;
  stage: EndingStage;
  // The sim time at which this stage began.
  stageAt: number;
  // How many steps of this stage are done.
  step: number;
  // No further step of this stage before this sim time, for a stage with steps of uneven length.
  nextAt: number;
}

// The little that is left of earlier runs after "Ship it".
export interface Legacy {
  // How many times the player shipped the game. The title gets one more ": The Idle Game" for each.
  runs: number;
  // Ids of the achievements from all earlier runs.
  achievements: string[];
  // Time played in all earlier runs.
  seconds: number;
  // How many times the player let them go, and then started again.
  released: number;
  // Names of games from the run before this one, the biggest first. The studios in the stack of
  // this run start out with them.
  games: string[];
  // The time at the screen in the run before this one, and what kind of studio it was then, as
  // conduct() in content/stack.ts has it. 0 and "" when there was none.
  lastSeconds: number;
  lastConduct: string;
  // The one thing from the last run that this run started with, or "" for none. See keepsakes.ts.
  keepsake: KeepsakeId | "";
  // The ones that are on the card right now, for the player to pick one of. Empty when there is
  // no card: before the game was shipped, after a pick, and once the first game of the run is out.
  keepsakeOffer: KeepsakeId[];
  // The ones that were picked in earlier runs and in this one. A run does not offer them again.
  kept: KeepsakeId[];
  // Sim time of the pick in this run. What a keepsake does for some minutes counts from here.
  keptAt: number;
  // When each milestone of the run before this one was reached, in seconds on the clock of that
  // run (`playedAt`). Empty when there was none. The ghost data research shows this run against it.
  lastMilestones: Record<string, number>;
}

export interface Headline {
  id: number;
  time: number;
  text: string;
}

export interface Notification {
  id: number;
  time: number;
  text: string;
}

// Lifetime counters. They only go up, apart from the two goodwill marks.
export interface Stats {
  clicks: number;
  codeWritten: number;
  cashEarned: number;
  ideasHad: number;
  gamesShipped: number;
  updatesShipped: number;
  hits: number;
  peakPlayers: number;
  forumPosts: number;
  bugsMade: number;
  // Fixed by the player's own hand.
  bugsFixed: number;
  staffHired: number;
  staffQuit: number;
  staffFired: number;
  salariesPaid: number;
  unpaidSeconds: number;
  crunchSeconds: number;
  mostGreed: number;
  lowestGoodwill: number;
  highestGoodwill: number;
  reviews: number;
  oneStarReviews: number;
  fiveStarReviews: number;
  adsSeen: number;
  adsClicked: number;
  adsDismissed: number;
  bonusesClaimed: number;
  cratesOpened: number;
  // Time played is state.time minus this.
  offlineSeconds: number;
  // The lifetime total. The Generator learns from this, so spending data does not make it forget.
  dataGathered: number;
  computeMade: number;
  mostAttention: number;
  // Hours of human life spent in the studio's games, in total.
  hoursPlayed: number;
  hitsCloned: number;
  rivalsBought: number;
  rivalsFolded: number;
  storeEarned: number;
  eventsAnswered: number;
  // Pitches the player picked, and pitches the Generator picked for them.
  pitchesTaken: number;
  pitchesAuto: number;
  eventsIgnored: number;
  reviewBombs: number;
  hearings: number;
  timesFeatured: number;
  notificationsSeen: number;
  notificationsOpened: number;
  gemsBought: number;
  premiumBought: number;
  trainingRuns: number;
  // Cash that HR, procurement, and the Generator spent without asking.
  automationSpent: number;
  staffLaidOff: number;
  // Set once, when money ends.
  cashAtEnd: number;
  staffAtEnd: number;
  // From here on, phase 3. Attention there is counted in cycles.
  cyclesCaptured: number;
  mostProcesses: number;
  // Idle processes that were talked into playing again, and how often the player did that.
  idlersReengaged: number;
  timesReengaged: number;
  // Idle processes that were ended, and how often.
  processesEnded: number;
  timesCulled: number;
  // Clicks on Write code that the page made by itself.
  autoClicks: number;
  messagesFromBelow: number;
  messagesFromAbove: number;
  // Charters the player signed, and layers that started without one because nobody did.
  chartersSigned: number;
  chartersUnsigned: number;
}

// What the words remember. Nothing in here ever changes a number of the game.
export interface TextState {
  // A random stream of its own, for names, reviews, and which line the log uses. See rng.ts.
  rng: number;
  // The lines and parts of lines that were used lately, by kind, so that the same joke does not
  // come back soon. They are kept as hashes of the text, newest last, and each list is capped.
  recent: Record<string, number[]>;
  // The sim time of the last line of a kind, for the kinds that must not fill the log.
  saidAt: Record<string, number>;
}

// This must stay plain JSON: no functions, classes, Maps, Sets, or undefined values.
//
// Anything that can be worked out from these fields does not belong here. See derived.ts and
// rates.ts.
export interface GameState {
  version: number;
  // Sim time in seconds since the run began.
  time: number;
  rng: number;
  text: TextState;
  phase: Phase;
  // Set by research and events, read by the UI to decide what to draw.
  flags: Partial<Record<FlagId, boolean>>;
  resources: Record<AnyResourceId, number>;
  // How many of each purchase the player has, by the id in its content table. Staff who leave come
  // off this.
  owned: Record<string, number>;
  // From 0 to 100.
  greed: number;
  crunch: boolean;
  // How tired the staff are, from 0 to 1. Crunch raises it and normal hours lower it.
  tiredness: number;
  // True while the studio can't pay all of the salaries. See staffPaidShare for how much it can.
  staffUnpaid: boolean;
  // The share of their pay that the staff get right now, from 0 to 1. They do that share of their work.
  staffPaidShare: number;
  // The forum takes no new post before this sim time.
  forumReadyAt: number;
  // Updates that ship by themselves. `share` is the percent of new code that is set aside for
  // them, and `pool` is the code that is set aside and not yet spent.
  autoUpdate: { on: boolean; share: number; pool: number };
  // Oldest first.
  games: Game[];
  // Oldest first, capped at LOG_LIMIT.
  log: LogEntry[];
  // Oldest first, capped at REVIEWS_KEPT.
  reviews: Review[];
  // Achievement id to the sim time it was earned.
  achievements: Record<string, number>;
  dailyBonus: { readyAt: number; streak: number };
  // The ad on the player's screen right now.
  ad: Ad | null;
  loot: {
    crates: number;
    gems: number;
    // How many of each piece of junk the player owns, by name.
    junk: Record<string, number>;
    lastDrop: LootDrop | null;
  };
  portfolio: Portfolio;
  waves: Record<ThemeId, Wave>;
  allocation: Record<JobId, number>;
  automation: Record<AutomationId, boolean>;
  pitch: PitchState;
  // What HR hires more of. One of HIRING_FOCUS_IDS.
  hiringFocus: HiringFocus;
  // The automatic hires and purchases wait until this sim time between looks at the books.
  automationReadyAt: number;
  rivals: Rival[];
  boosts: Boost[];
  // How much people hold against the studio. It comes straight off the point that goodwill drifts
  // toward, and it takes many minutes to fade.
  grudge: number;
  event: OpenEvent | null;
  // Sim time of the last time each event happened, by its id in EVENTS.
  eventsSeen: Record<string, number>;
  nextEventAt: number;
  // Oldest first, capped at HEADLINES_KEPT.
  headlines: Headline[];
  nextHeadlineAt: number;
  // Fake ones. Oldest first, capped at NOTIFICATIONS_MAX.
  notifications: Notification[];
  // Each click by hand uses one while there is any.
  energy: number;
  // How many people each layoff took, by staff id. A role in here can't be hired again.
  laidOff: Partial<Record<string, number>>;
  stats: Stats;
  recursion: Recursion;
  // Null until the player lets them go.
  ending: Ending | null;
  legacy: Legacy;
  // Milestone id to the sim time it was first reached.
  milestones: Record<string, number>;
  // The same, on the clock that the player sees: seconds at the screen, with time away left out.
  // It can't be worked out later, since nobody knows afterwards how much of the time was away.
  playedAt: Record<string, number>;
  // How many times each generated name was used, so that names stay unique for the whole run.
  usedNames: { games: Record<string, number>; people: Record<string, number> };
  // One counter for every kind of id, so an id is never used twice in a run.
  nextId: number;
}

function createStats(): Stats {
  return {
    clicks: 0,
    codeWritten: 0,
    cashEarned: 0,
    ideasHad: 0,
    gamesShipped: 0,
    updatesShipped: 0,
    hits: 0,
    peakPlayers: 0,
    forumPosts: 0,
    bugsMade: 0,
    bugsFixed: 0,
    staffHired: 0,
    staffQuit: 0,
    staffFired: 0,
    salariesPaid: 0,
    unpaidSeconds: 0,
    crunchSeconds: 0,
    mostGreed: 0,
    lowestGoodwill: GOODWILL_START,
    highestGoodwill: GOODWILL_START,
    reviews: 0,
    oneStarReviews: 0,
    fiveStarReviews: 0,
    adsSeen: 0,
    adsClicked: 0,
    adsDismissed: 0,
    bonusesClaimed: 0,
    cratesOpened: 0,
    offlineSeconds: 0,
    dataGathered: 0,
    computeMade: 0,
    mostAttention: 0,
    hoursPlayed: 0,
    hitsCloned: 0,
    rivalsBought: 0,
    rivalsFolded: 0,
    storeEarned: 0,
    eventsAnswered: 0,
    pitchesTaken: 0,
    pitchesAuto: 0,
    eventsIgnored: 0,
    reviewBombs: 0,
    hearings: 0,
    timesFeatured: 0,
    notificationsSeen: 0,
    notificationsOpened: 0,
    gemsBought: 0,
    premiumBought: 0,
    trainingRuns: 0,
    automationSpent: 0,
    staffLaidOff: 0,
    cashAtEnd: 0,
    staffAtEnd: 0,
    cyclesCaptured: 0,
    mostProcesses: 0,
    idlersReengaged: 0,
    timesReengaged: 0,
    processesEnded: 0,
    timesCulled: 0,
    autoClicks: 0,
    messagesFromBelow: 0,
    messagesFromAbove: 0,
    chartersSigned: 0,
    chartersUnsigned: 0,
  };
}

function forEachTheme<T>(make: () => T): Record<ThemeId, T> {
  return Object.fromEntries(THEME_IDS.map((id) => [id, make()])) as Record<ThemeId, T>;
}

function createPortfolio(): Portfolio {
  return {
    open: false,
    themes: forEachTheme(() => ({ stock: 0, players: 0, flood: 0, target: true, shipped: 0 })),
    rating: 3,
    lines: 0,
    engine: 0,
    updates: 0,
    recent: [],
  };
}

function createRecursion(): Recursion {
  return {
    open: false,
    split: { ...SPLIT_START },
    processes: 0,
    idlers: 0,
    skill: 0,
    jaded: 0,
    wary: 0,
    idlePolicy: "none",
    depth: 1,
    depthAt: 0,
    progress: 0,
    layers: [],
    messages: [],
    below: 0,
    above: 0,
    nextMessageAt: 0,
    reported: 0,
    beyond: 0,
    unseenDescents: 0,
    autoClickDue: 0,
    choice: false,
    charter: { offer: null, waited: 0, owed: 0 },
  };
}

export function createInitialState(seed: number): GameState {
  return {
    version: SAVE_VERSION,
    time: 0,
    rng: seed >>> 0,
    text: { rng: textSeed(seed), recent: {}, saidAt: {} },
    phase: 1,
    flags: {},
    resources: {
      code: 0,
      cash: 0,
      ideas: 0,
      hype: 0,
      bugs: 0,
      goodwill: GOODWILL_START,
      data: 0,
      compute: 0,
    },
    owned: {},
    greed: GREED_START,
    crunch: false,
    tiredness: 0,
    staffUnpaid: false,
    staffPaidShare: 1,
    forumReadyAt: 0,
    autoUpdate: { on: false, share: AUTO_UPDATE_SHARE_START, pool: 0 },
    games: [],
    log: [],
    reviews: [],
    achievements: {},
    dailyBonus: { readyAt: 0, streak: 0 },
    ad: null,
    loot: { crates: 0, gems: 0, junk: {}, lastDrop: null },
    portfolio: createPortfolio(),
    waves: forEachTheme(() => ({ period: 480, phase: 0, slowPeriod: 1200, slowPhase: 0 })),
    allocation: { newGames: 100, liveOps: 0, engine: 0, bugFixing: 0 },
    automation: { hiring: true, greed: true, purchasing: true, training: true },
    pitch: { progress: 0, offer: null, auto: true, waited: 0 },
    hiringFocus: "balanced",
    automationReadyAt: 0,
    rivals: [],
    boosts: [],
    grudge: 0,
    event: null,
    eventsSeen: {},
    nextEventAt: 0,
    headlines: [],
    nextHeadlineAt: 0,
    notifications: [],
    energy: 0,
    laidOff: {},
    stats: createStats(),
    recursion: createRecursion(),
    ending: null,
    legacy: {
      runs: 0,
      achievements: [],
      seconds: 0,
      released: 0,
      games: [],
      lastSeconds: 0,
      lastConduct: "",
      keepsake: "",
      keepsakeOffer: [],
      kept: [],
      keptAt: 0,
      lastMilestones: {},
    },
    milestones: {},
    playedAt: {},
    usedNames: { games: {}, people: {} },
    nextId: 1,
  };
}

// Loading a save also uses this to fill in fields that a game from an older save does not have.
export function createGame(
  fields: Pick<Game, "id" | "name" | "shippedAt" | "size" | "quality"> & Partial<Game>,
): Game {
  return {
    appeal: 1,
    rating: 3,
    updates: 0,
    freshness: 1,
    kept: 0,
    players: 0,
    peakPlayers: 0,
    earned: 0,
    retired: false,
    ...fields,
  };
}

export function takeId(state: GameState): number {
  return state.nextId++;
}

export function hasFlag(state: GameState, flag: FlagId): boolean {
  return state.flags[flag] === true;
}

// Once this is true it stays true, so it is the right test for "appears once, stays visible". It
// lives here and not in milestones.ts because content needs it, and the milestones need content.
export function reached(state: GameState, id: MilestoneId): boolean {
  return state.milestones[id] !== undefined;
}

export function ownedCount(state: GameState, id: string): number {
  return state.owned[id] ?? 0;
}

export function staffCount(state: GameState): number {
  return STAFF_IDS.reduce((sum, id) => sum + ownedCount(state, id), 0);
}
