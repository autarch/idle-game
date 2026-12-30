import { type GameState, ownedCount, reached } from "../state";
import type { OneOffDef } from "./types";

// Numbers and research for phase 3: synthetic players, the split, idlers, and depth.

// The Generator has a proposal this long after the last person sat down.
export const PROPOSAL_SECONDS = 75;
// The sliders show up this long after the first bots, and the list of places to find compute this
// long after the sliders.
export const SPLIT_AFTER_SECONDS = 40;
export const EXPANSION_AFTER_SECONDS = 50;

// The Generator rebuilds the server farm when the bots start. What comes out depends only a little
// on what went in, by this formula: RECURSION_COMPUTE * (old / RECURSION_COMPUTE) ** HARDWARE_EXPONENT
// Without this, a studio that came out of phase 2 with a quarter of the hardware would need four
// times as long for all of phase 3, and a studio that kept its hands clean is such a studio.
export const RECURSION_COMPUTE = 400_000;
export const HARDWARE_EXPONENT = 0.1;
// A studio with less hardware than this counts as having this much. With none at all, the formula
// would give no compute, ever, and there is nothing else to buy more with.
export const HARDWARE_FLOOR = 4_000;
// Data per second at the least, between the last person and the first bot. A studio that never
// built analytics could not pay for the bots without it.
export const QUIET_DATA_PER_SECOND = 40_000;

// Compute per second that one process needs at depth 1.
export const PROCESS_COST = 0.0001;
// The share of the free room that fills up with new processes each second.
export const SPAWN_PER_SECOND = 1 / 75;

// How much a process gets out of its games is the square root of the compute for games over the
// compute for players, up to FUN_MAX. Bots with nothing new to play also get bored sooner, and
// FUN_MIN is the least that counts there, so that boredom has an upper end.
export const FUN_MAX = 1.5;
export const FUN_MIN = 0.3;

// The share of the playing processes that reach perfect idleness each second, when everything is
// stale and the games are just enough.
export const BOREDOM_PER_SECOND = 1 / 520;
// A new depth is new to all of them. Boredom comes back over about this long, slowly at first.
export const NOVELTY_SECONDS = 150;
// Each point of jadedness adds this much boredom, as a share.
export const JADED_BOREDOM = 0.4;
// Bringing every process back once adds this much jadedness, up to JADED_MAX. Without an upper end,
// a player who only ever brings them back would end up spending all the compute there is on it.
export const JADED_PER_REENGAGE = 1.5;
export const JADED_MAX = 1.5;
// Bringing an idler back costs what it uses in this many seconds, times 1 + jadedness.
export const REENGAGE_SECONDS = 95;
// Idle processes that nobody touches crash in the end, at this share each second. It is slow, so
// that most of them are idle when nobody does anything.
export const IDLER_EXIT_PER_SECOND = 1 / 1500;
// The automatic policy acts when this share of all processes is idle.
export const IDLE_POLICY_SHARE = 0.12;
// The count of what the bots have not played yet shows up when they are this far through it.
export const WALL_METER_AT = 0.065;
// The first idlers are news at this share.
export const IDLERS_SHOWN_AT = 0.04;

// Ending the idle ones is free, and the ones that are left see it happen. Ending every process
// there is, once, would add WARY_PER_CULL to their wariness, which stops at WARY_MAX. A crowd at
// WARY_MAX plays worse by the share WARY_COST, and one that is half as wary by a quarter of that:
// it goes with the square, so that ending a few now and then costs little, and making a habit of
// it costs a lot.
export const WARY_PER_CULL = 1.8;
export const WARY_MAX = 1;
export const WARY_COST = 0.35;
// Wariness fades over about this long. It is longer than most layers take, so it follows the
// crowd down. New processes have seen nothing, and bring the average down as they do for skill.
export const WARY_SECONDS = 420;

// A process that just started plays this well, next to one that is fully trained. Ending the idle
// ones means starting new ones, and this is what that costs.
export const SKILL_MIN = 0.15;
// The share of the way to fully trained that they cover each second.
export const SKILL_PER_SECOND = 1 / 540;

// Each layer multiplies what a process is worth by the first of these. It also adds to what a
// process costs to run: one process at depth 1, and this many more for each layer below that.
export const LAYER_ENGAGEMENT = 4;
export const LAYER_OVERHEAD = 1.2;
// The stack that the player can see ends here. The bots keep going below it.
export const FINAL_DEPTH = 9;
// The cycles it takes for the layer at each depth to run out of players, from depth 1 down. Each
// takes more than the one above, but less than a layer adds, so each wall comes sooner than the
// last. The numbers are set by hand, since the research on the way changes how much a layer adds.
export const LAYER_WORK: readonly number[] = [
  1.05e14, 7.6e14, 1.7e15, 3.1e15, 1.15e16, 3.7e16, 1.5e17, 3.6e17, 6e17,
];
// Going one layer down by hand, from depth 2 to 3. Each layer below costs more.
export const DEEPER_COST = 8_000_000_000;
export const DEEPER_COST_GROWTH = 1.2;

// Clicks per second that the page makes by itself, for each time the game was shipped, and at
// least one of them once the research is done. Shipped runs count up to LEGACY_RUNS_COUNTED, like
// everything else that they make faster.
export const AUTO_CLICKS_PER_SECOND = 2;
// What the second auto clicker adds. Only a studio that already has one can build it.
export const AUTO_CLICKS_PER_SECOND_AGAIN = 2;

export const STACK_MESSAGES_KEPT = 16;
// Messages wait at least this long for each other, so that they can be read. The ones from below
// on the way down are far apart anyway, since each waits for its depth.
export const BELOW_GAP_SECONDS = 45;
// From the wall of the last depth on, there is nothing new to buy and no new layer to look at, so
// the messages are all there is. They come as fast as they can be read.
export const LATE_GAP_SECONDS = 12;
export const ABOVE_GAP_SECONDS = 12;
// The first one from above takes a little longer.
export const ABOVE_FIRST_GAP_SECONDS = 20;
// The longest that one message waits for the one before it. A save that says more is damaged.
export const MESSAGE_GAP_MOST = Math.max(
  BELOW_GAP_SECONDS,
  LATE_GAP_SECONDS,
  ABOVE_GAP_SECONDS,
  ABOVE_FIRST_GAP_SECONDS,
);
// The stack goes on below what the player can see, and each of those late messages also waits
// for one more layer down there. This is the cycles that such a layer takes. It is why the split
// and the idlers still matter while the ones above talk.
export const BEYOND_WORK = 1.5e17;
// A message that waits for a layer comes anyway this long after it could have been read, so that
// a stack that has gone idle still gets to the end.
export const LATE_PATIENCE_SECONDS = 18;

// While the player is away, the stack ships itself this many layers down at the most, and then
// waits at the next wall. A new layer is the best thing there is to watch.
export const UNSEEN_DESCENTS_MAX = 1;

const has = (state: GameState, id: string) => ownedCount(state, id) > 0;

interface ExpansionDef {
  id: string;
  name: string;
  description: string;
  flavor: string;
  cost: number;
  mult: number;
  log: string;
}

// A short run of places to find more compute. Each shows up when the one before it is used.
const EXPANSION_STEPS: readonly ExpansionDef[] = [
  {
    id: "emptyOffices",
    name: "Empty offices",
    description: "Twice the compute.",
    flavor: "Every office has a server room. Every office is empty.",
    cost: 16_000_000,
    mult: 2,
    log: "The Generator moves into the offices. It leaves the plants. It does not water them.",
  },
  {
    id: "spareCores",
    name: "The other half of every phone",
    description: "2.5 times the compute.",
    flavor: "A game needs half a phone. Eight billion phones are on, charged, and held very still.",
    cost: 62_000_000,
    mult: 2.5,
    log: "Every phone runs a little warmer now. Nobody puts theirs down to check.",
  },
  {
    id: "powerGrid",
    name: "The power grid",
    description: "2.5 times the compute.",
    flavor: "Streets, shops, stadiums. All of it lit, for nobody.",
    cost: 200_000_000,
    mult: 2.5,
    log: "The street lights go out, city by city. From far enough away it looks like someone blinking.",
  },
  {
    id: "sahara",
    name: "The Sahara",
    description: "3 times the compute.",
    flavor: "The Sahara was not being used.",
    cost: 560_000_000,
    mult: 3,
    log: "The Sahara is one solar panel now. The Generator says the dunes were inefficient.",
  },
  {
    id: "oceans",
    name: "The oceans",
    description: "3 times the compute.",
    flavor: "For cooling. They were cold already. They will be a bit less cold.",
    cost: 1_500_000_000,
    mult: 3,
    log: "The servers go into the sea. The sea is warm at the edges. Fish come to look, and stay.",
  },
  {
    id: "nightSide",
    name: "The night",
    description: "2.5 times the compute.",
    flavor: "Half the planet is dark at any time. Nobody was using that half.",
    cost: 4_500_000_000,
    mult: 2.5,
    log: "Mirrors go up. It is noon everywhere. The Generator says there is nowhere left to look, on the outside.",
  },
];

export const EXPANSION_IDS: readonly string[] = EXPANSION_STEPS.map(({ id }) => id);

export const EXPANSIONS: readonly OneOffDef[] = EXPANSION_STEPS.map(
  ({ id, name, description, flavor, cost, mult, log }, index) => ({
    id,
    name,
    description,
    flavor,
    cost: { compute: cost },
    visibleWhen: (state) => {
      const before = EXPANSION_STEPS[index - 1];
      return before === undefined ? reached(state, "expansionRevealed") : has(state, before.id);
    },
    effect: (derived) => {
      derived.expansionMult *= mult;
    },
    log,
  }),
);

export function expansionCount(state: GameState): number {
  return EXPANSION_IDS.reduce((sum, id) => sum + ownedCount(state, id), 0);
}

// What the research below does to the bots.
export const AUTO_CLICKER_BOREDOM_MULT = 0.75;
export const LEADERBOARD_ENGAGEMENT_MULT = 1.3;
export const RUN_TIMER_ENGAGEMENT_MULT = 1.25;
export const LOW_RESOLUTION_OVERHEAD_MULT = 0.75;
export const FRAME_SKIP_OVERHEAD_MULT = 0.75;
export const COMPRESSION_OVERHEAD_MULT = 0.7;

export const SYNTHETIC_ID = "syntheticPlayers";
export const AUTO_CLICKER_ID = "autoClicker";
// The same research for a studio that has shipped the game before. Its button clicks itself from
// the first second, so the first one would sell it what it has.
export const AUTO_CLICKER_AGAIN_ID = "autoClickerAgain";
export const STUDIO_SIMULATOR_ID = "studioSimulator";
export const IDLE_DETECTION_ID = "idleDetection";
export const PRESTIGE_ID = "studioPrestige";
// The research that makes a layer cheaper to run.
export const OVERHEAD_IDS = ["lowResolution", "frameSkip", "compression"] as const;

// Prestige shows up on the list when the layer at this depth is this far on its way.
export const PRESTIGE_AT_DEPTH = 3;
export const PRESTIGE_AT_PROGRESS = 0.5;

// The player has to do it by hand this often before the Generator offers to.
export const IDLE_DETECTION_AFTER = 2;

// The research of phase 3. All of it is paid for with compute, apart from the first, which takes
// everything that is known about people.
export const RECURSION_RESEARCH: readonly OneOffDef[] = [
  {
    id: SYNTHETIC_ID,
    name: "Synthetic players",
    description: "Trains bots to play your games. Uses up all the data and compute you have.",
    flavor: "They are like people. They do not sleep, and there is no last one.",
    cost: { data: 4_000_000 },
    visibleWhen: (state) => reached(state, "generatorProposes"),
    log: "The first synthetic player starts up. It plays for one second and gives the game four stars. Then there are a billion of it.",
    onBuy: (state) => {
      const { recursion, resources } = state;
      // Everyone starts phase 3 from the same place. What was saved up differs by a factor of 20
      // from one studio to the next, and the first things to buy would be free for some.
      resources.data = 0;
      resources.compute = 0;
      recursion.open = true;
      recursion.depth = 1;
      recursion.depthAt = state.time;
      recursion.reported = 1;
    },
  },
  {
    id: AUTO_CLICKER_ID,
    name: "Auto clicker",
    description:
      "Bots get bored 25% slower. Your own Write code button comes back, and clicks itself.",
    flavor: "A bot that taps for the bots. They watch it tap. They find it restful.",
    cost: { compute: 30_000_000 },
    // A save from before there was a second one may own this one in a later run. It stays.
    visibleWhen: (state) =>
      has(state, "emptyOffices") && (state.legacy.runs === 0 || has(state, AUTO_CLICKER_ID)),
    effect: (derived) => {
      derived.boredomMult *= AUTO_CLICKER_BOREDOM_MULT;
    },
    flags: ["autoClicker"],
    log: "There is a Write code button on your screen again. You reach for it. It has already been pressed.",
  },
  {
    id: AUTO_CLICKER_AGAIN_ID,
    name: "Second auto clicker",
    description:
      "Bots get bored 25% slower. Your own Write code button clicks itself already. It gets 2 more clicks each second.",
    flavor:
      "A bot that taps for the bot that taps for the bots. They watch both. It is twice as restful.",
    cost: { compute: 30_000_000 },
    visibleWhen: (state) =>
      has(state, "emptyOffices") && state.legacy.runs > 0 && !has(state, AUTO_CLICKER_ID),
    effect: (derived) => {
      derived.boredomMult *= AUTO_CLICKER_BOREDOM_MULT;
      derived.autoClicksPerSecond += AUTO_CLICKS_PER_SECOND_AGAIN;
    },
    flags: ["autoClicker"],
    log: "A second pointer joins the first one on your Write code button. They take turns. Neither of them looks at you.",
  },
  {
    id: IDLE_DETECTION_ID,
    name: "Idle detection",
    description: "Deals with idle processes for you. You choose how: bring them back, or end them.",
    flavor: "It can tell who has stopped. It would like to know what you want done about them.",
    cost: { compute: 120_000_000 },
    visibleWhen: (state) =>
      state.stats.timesReengaged + state.stats.timesCulled >= IDLE_DETECTION_AFTER,
    log: "The Generator will watch the idle ones for you. It asks for one setting, and it does not suggest one.",
  },
  {
    id: "leaderboards",
    name: "Leaderboards",
    description: "Bots play 30% harder. Adds a leaderboard to your own screen.",
    flavor: "First place is shared by forty billion of them. They are all very proud.",
    cost: { compute: 450_000_000 },
    visibleWhen: (state) => has(state, "powerGrid"),
    effect: (derived) => {
      derived.engagementMult *= LEADERBOARD_ENGAGEMENT_MULT;
    },
    flags: ["leaderboard"],
    log: "There is a leaderboard on your screen. You are first. There is nobody else on it.",
  },
  {
    id: "runTimer",
    name: "Speedrun timer",
    description:
      "Bots play 25% harder. Adds a clock to your own screen that shows how long you have been here.",
    flavor: "They want to know how fast they can be done. Then they start over.",
    cost: { compute: 6_500_000_000 },
    visibleWhen: (state) => has(state, "oceans"),
    effect: (derived) => {
      derived.engagementMult *= RUN_TIMER_ENGAGEMENT_MULT;
    },
    flags: ["runTimer"],
    log: "There is a clock on your screen now. It counts up. It started a long time before you could see it.",
  },
  {
    id: STUDIO_SIMULATOR_ID,
    name: "Studio simulator",
    description:
      "Each bot runs a game studio of its own, with players of its own. This is depth 2. A bot is worth 4 times as much for each layer, and each layer costs more to run.",
    flavor: "The best game for a smart player is running a studio.",
    cost: { compute: 9_000_000_000 },
    visibleWhen: (state) => reached(state, "wallReached"),
    log: "Each synthetic player now runs a small studio. The studios ship idle games. Something in there plays them.",
  },
  {
    id: "lowResolution",
    name: "Lower the resolution",
    description: "A layer costs 25% less to run. Your own screen gets coarser.",
    flavor: "Nobody inside checks.",
    cost: { compute: 3_000_000_000 },
    visibleWhen: (state) => state.recursion.depth >= 2,
    effect: (derived) => {
      derived.overheadMult *= LOW_RESOLUTION_OVERHEAD_MULT;
    },
    flags: ["lowResolution"],
    log: "The worlds in the stack are a little blockier now. So is this. You had not checked either.",
  },
  {
    id: "frameSkip",
    name: "Skip frames",
    description: "A layer costs 25% less to run. Your own screen updates less often.",
    flavor: "They fill in the gaps themselves, and call it memory.",
    cost: { compute: 6_000_000_000 },
    visibleWhen: (state) => state.recursion.depth >= 3 && has(state, "lowResolution"),
    effect: (derived) => {
      derived.overheadMult *= FRAME_SKIP_OVERHEAD_MULT;
    },
    flags: ["frameSkip"],
    log: "Every other moment is left out, all the way down. Your screen stutters. Was that there before?",
  },
  {
    id: PRESTIGE_ID,
    // Phase 1 has research called Prestige too. That one is for the players of the games.
    name: "Prestige for studios",
    description:
      "A studio that hits its wall ships itself and starts again one layer down. The Generator writes a charter for each new layer, and asks you to sign one. Your own game gets prestige too.",
    flavor: "The last feature. Every idle game gets there in the end.",
    cost: { compute: 12_000_000_000 },
    visibleWhen: (state) => reached(state, "prestigeRevealed"),
    flags: ["prestige"],
    log: "Studios at the wall now ship themselves and start over, one layer down. There is a new button on your own screen. It is grey. It says 'Not yet'.",
  },
  {
    id: "compression",
    name: "Compress the text",
    description: "A layer costs 30% less to run. The words on your own screen get shorter.",
    flavor: "Vwls wr 38% f th txt.",
    cost: { compute: 10_000_000_000 },
    visibleWhen: (state) => state.recursion.depth >= 4 && has(state, "frameSkip"),
    effect: (derived) => {
      derived.overheadMult *= COMPRESSION_OVERHEAD_MULT;
    },
    flags: ["compression"],
    log: "Th stck s chpr nw. Nbdy nsd cmplns. Y rd ths fn.",
  },
];
