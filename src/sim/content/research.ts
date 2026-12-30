import { type GameState, ownedCount, reached } from "../state";
import { DARK_PATTERN_IDS, PLATFORM_DARK_PATTERN_IDS, PLEDGE_ID, PRICE_TAGS_ID } from "./ids";
import type { OneOffDef } from "./types";

// The research that only a later run has.
export const GHOST_ID = "ghostData";
// Is there a run before this one that left its times?
export const hasGhost = (state: GameState): boolean =>
  state.legacy.runs > 0 && Object.keys(state.legacy.lastMilestones).length > 0;

export function researchCount(state: GameState): number {
  return RESEARCH.reduce((sum, def) => sum + ownedCount(state, def.id), 0);
}

// The Engine shows up after this many others. A player who never buys the price tags, a dark
// pattern, or the pledge has the fewest to pick from, and a test checks that they still get here.
export const ENGINE_AFTER_RESEARCH = 23;

// Research shows up in batches. Each project waits until the player has done this many others.
const after = (count: number) => (state: GameState) =>
  reached(state, "researchRevealed") && researchCount(state) >= count;

const afterOwning = (id: string, count: number) => (state: GameState) =>
  ownedCount(state, id) > 0 && after(count)(state);

const ownsDarkPattern = (state: GameState) =>
  [...DARK_PATTERN_IDS, ...PLATFORM_DARK_PATTERN_IDS].some((id) => ownedCount(state, id) > 0);

// For every dark pattern, in this phase and later ones.
export const pledgeRule = {
  canBuy: (state: GameState) => ownedCount(state, PLEDGE_ID) === 0,
  blockedText: "You took a pledge. It is on the website and everything.",
};

export const RESEARCH: readonly OneOffDef[] = [
  {
    id: "numberFormatting",
    name: "Number formatting",
    description: "Games get 0.15 more stars. Big numbers get short names.",
    flavor: "1,000,000 is a lot to read. 1.00M is a lot to have.",
    cost: { ideas: 4 },
    visibleWhen: after(0),
    effect: (derived) => {
      derived.starsPerGame += 0.15;
    },
    flags: ["numberFormatting"],
    log: "You teach your games to say 1.00M. Then you look at your own screen.",
  },
  {
    id: "mechanicalKeyboard",
    name: "Mechanical keyboard",
    description: "You write 2 more lines with each click.",
    flavor: "The neighbors know about it.",
    cost: { ideas: 5 },
    visibleWhen: after(0),
    effect: (derived) => {
      derived.codePerClick += 2;
    },
    log: "CLACK. CLACK. CLACK. You are three times the programmer you were.",
  },
  {
    id: PRICE_TAGS_ID,
    name: "Price tags",
    description: "Adds a greed slider. It sets how hard your games squeeze players for cash.",
    flavor: "The dial goes to 100. The manual does not say 100 of what.",
    cost: { ideas: 7 },
    visibleWhen: after(1),
    log: "You put a price on everything. Behind the last tag is a dial labeled GREED.",
  },
  {
    id: "color",
    name: "Color",
    description: "Games get 0.15 more stars.",
    flavor: "Scientists have found at least four colors.",
    cost: { ideas: 10 },
    visibleWhen: after(1),
    effect: (derived) => {
      derived.starsPerGame += 0.15;
    },
    flags: ["color"],
    log: "You discover color. Was it like this the whole time?",
  },
  {
    // Only in a run after "Ship it". The last run left its times behind, and nothing else.
    id: GHOST_ID,
    name: "Ghost data",
    description:
      "Shows the times of your last run next to this one, and how far ahead or behind you are.",
    flavor: "You are racing someone. They had your name.",
    cost: { ideas: 10 },
    visibleWhen: (state) => hasGhost(state) && after(1)(state),
    flags: ["ghost"],
    log: "You find the logs of the last studio. Every step has a time on it. You are racing a ghost. It is you.",
  },
  {
    id: "tooltips",
    name: "Tooltips",
    description:
      "Players stay 4% longer. Point at a number at the top of your screen to see what it is made of.",
    flavor: "A small box that explains the thing you were already pointing at.",
    cost: { ideas: 7 },
    visibleWhen: after(2),
    effect: (derived) => {
      derived.churnMult *= 0.96;
    },
    flags: ["tooltips"],
    log: "Your games now explain themselves. You hold the mouse over your own cash. Oh. That is why.",
  },
  {
    id: "jobListing",
    name: "A job listing",
    description: "Lets you hire programmers.",
    flavor: "Competitive pay. The competition is low.",
    cost: { ideas: 9 },
    visibleWhen: after(4),
    log: "Wanted: a rockstar. Must own a chair.",
  },
  {
    id: "spreadsheet",
    name: "A spreadsheet",
    description: "Shows what you make each second. Games make 5% more cash.",
    flavor: "For some people this is a hobby.",
    cost: { ideas: 15 },
    visibleWhen: after(5),
    effect: (derived) => {
      derived.cashMult *= 1.05;
    },
    flags: ["rates"],
    log: "You make a spreadsheet. By lunch it has 14 tabs and a name.",
  },
  {
    id: "progressBars",
    name: "Progress bars",
    description: "Players stay 9% longer.",
    flavor: "They need to see what is at the end of the bar.",
    cost: { ideas: 18 },
    visibleWhen: after(6),
    effect: (derived) => {
      derived.churnMult *= 0.92;
    },
    flags: ["progressBars"],
    log: "You add progress bars. At the end of each bar is another bar.",
  },
  {
    id: "betterCoffee",
    name: "Better coffee",
    description: "You and your staff write code 25% faster. Testers are faster too.",
    flavor: "Sleep is now a rumor.",
    cost: { ideas: 24 },
    visibleWhen: after(6),
    effect: (derived) => {
      derived.codeMult *= 1.25;
    },
    log: "The new coffee has a warning label in three languages.",
  },
  {
    id: "scheduledPosts",
    name: "Scheduled posts",
    description:
      "A script posts on the forums for you. The replies add another 0.1 hype per second.",
    flavor: "It has more friends there than you do.",
    cost: { ideas: 42 },
    visibleWhen: after(7),
    effect: (derived) => {
      derived.hypePerSecond += 0.1;
    },
    log: "The script made its first post. It got more likes than all of yours.",
  },
  {
    id: "versionControl",
    name: "Version control",
    description: "25% fewer new bugs. The log shows times.",
    flavor: "No more folders named final_final_2.",
    cost: { ideas: 40 },
    visibleWhen: after(7),
    effect: (derived) => {
      derived.bugMult *= 0.75;
    },
    flags: ["timestamps"],
    log: "Everything now has a date on it. You can see exactly when it went wrong.",
  },
  {
    id: "pricePsychology",
    name: "Price psychology",
    description: "Players put up with 20% more greed.",
    flavor: "Everything costs $0.99 now.",
    cost: { ideas: 58 },
    visibleWhen: afterOwning(PRICE_TAGS_ID, 7),
    effect: (derived) => {
      derived.greedToleranceMult *= 1.2;
    },
    log: "You take one cent off every price. Nobody can explain why this works.",
  },
  {
    id: "juice",
    name: "Juice",
    description: "40% more hype.",
    flavor: "Buttons bounce, numbers fly, and nobody asks what it means.",
    cost: { ideas: 60 },
    visibleWhen: after(9),
    effect: (derived) => {
      derived.hypeMult *= 1.4;
    },
    flags: ["juice"],
    log: "Everything bounces now. The save button bounces. You feel a bit sick.",
  },
  {
    id: "tutorial",
    name: "Tutorial",
    description: "10% more new players. Games get 0.1 fewer stars.",
    flavor: "It shows players how to press the button.",
    cost: { ideas: 52 },
    visibleWhen: after(9),
    effect: (derived) => {
      derived.starsPerGame -= 0.1;
      derived.playersMult *= 1.1;
    },
    flags: ["tutorial"],
    log: "Players now get a tutorial. So do you. It is about writing code.",
  },
  {
    id: "autoUpdates",
    name: "Automatic updates",
    description:
      "Updates your games for you, with a share of the code that comes in by itself. Your clicks are left out. Adds a switch and a slider for it.",
    flavor: "The patch notes say 'various fixes'. So did the last ones.",
    cost: { ideas: 30 },
    visibleWhen: (state) => reached(state, "autoUpdatesRevealed") && after(7)(state),
    onBuy: (state) => {
      state.autoUpdate.on = true;
    },
    log: "Updates now ship by themselves. Your own screen says it will restart in 10 minutes.",
  },
  {
    id: "copyAndPaste",
    name: "Copy and paste",
    description: "Each click also writes 3% of what the whole studio writes in a second.",
    flavor: "Everything you need has been written before, by someone called user1138.",
    cost: { ideas: 80 },
    visibleWhen: after(11),
    effect: (derived) => {
      derived.codeSharePerClick += 0.03;
    },
    log: "You find a website where all the code has already been written.",
  },
  {
    id: "dailyBonus",
    name: "Daily login bonus",
    description: "12% more cash. 6 less goodwill.",
    flavor: "Everyone gets a reason to come back, or else.",
    cost: { ideas: 85 },
    visibleWhen: after(11),
    ...pledgeRule,
    effect: (derived) => {
      derived.cashMult *= 1.12;
      derived.goodwillPerResearch -= 6;
    },
    flags: ["dailyBonus"],
    log: "You add a daily bonus. A day is two minutes. You have done the math on this.",
    onBuy: (state) => {
      state.dailyBonus.readyAt = state.time;
    },
  },
  {
    id: "offlineProgress",
    name: "Offline progress",
    description: "Players stay 18% longer.",
    flavor: "Mostly by not being there.",
    cost: { ideas: 115 },
    visibleWhen: after(12),
    effect: (derived) => {
      derived.churnMult *= 0.85;
    },
    flags: ["offlineProgress"],
    log: "Your games now play themselves when closed. You try not to think about it.",
  },
  {
    id: "fairPlayPledge",
    name: "Fair play pledge",
    description:
      "14 more goodwill, games get 0.25 more stars, and players stay 14% longer. You can never research a dark pattern after this.",
    flavor: "You get a badge. You made the badge.",
    cost: { ideas: 80 },
    visibleWhen: after(12),
    canBuy: (state) => ownedCount(state, PLEDGE_ID) === 0 && !ownsDarkPattern(state),
    blockedText: "You already have a dark pattern. The pledge has a question about that.",
    effect: (derived) => {
      derived.goodwillPerResearch += 14;
      derived.starsPerGame += 0.25;
      derived.churnMult *= 0.88;
    },
    flags: ["fairPlay"],
    log: "You promise to be nice. You sign it. You frame it. You look at it when it is quiet.",
  },
  {
    id: "interstitialAds",
    name: "Interstitial ads",
    description: "30% more cash. 10 less goodwill, and games get 0.15 fewer stars.",
    flavor: "The ads are for your other games.",
    cost: { ideas: 140 },
    visibleWhen: after(13),
    ...pledgeRule,
    effect: (derived) => {
      derived.cashMult *= 1.3;
      derived.goodwillPerResearch -= 10;
      derived.starsPerGame -= 0.15;
    },
    flags: ["interstitialAds"],
    log: "You put ads in your games. You have a feeling you will be seeing them again.",
  },
  {
    id: "achievements",
    name: "Achievements",
    description: "Players stay 9% longer.",
    flavor: "They would like a small picture of a cup.",
    cost: { ideas: 150 },
    visibleWhen: after(13),
    effect: (derived) => {
      derived.churnMult *= 0.92;
    },
    flags: ["achievements"],
    log: "You add achievements. It turns out somebody has been keeping track of yours.",
  },
  {
    id: "codeReuse",
    name: "Reskinning",
    description: "New games cost 20% less code.",
    flavor: "The cats are now dogs. That is the whole change.",
    cost: { ideas: 200 },
    visibleWhen: after(14),
    effect: (derived) => {
      derived.gameCostMult *= 0.8;
    },
    log: "You replace the word 'cat' in 4,000 places. One of them was 'education'.",
  },
  {
    id: "lootBoxes",
    name: "Loot boxes",
    description: "60% more cash. 16 less goodwill, and games get 0.25 fewer stars.",
    flavor: "It is not gambling. There is a spoon every time.",
    cost: { ideas: 190 },
    visibleWhen: after(15),
    ...pledgeRule,
    effect: (derived) => {
      derived.cashMult *= 1.6;
      derived.goodwillPerResearch -= 16;
      derived.starsPerGame -= 0.25;
    },
    flags: ["lootBoxes"],
    log: "You invent the loot box. A crate arrives at your own door. It is ticking, a little.",
  },
  {
    id: "bulkBuy",
    name: "Buy max",
    description:
      "Players stay 6% longer. Lets you buy as many as you can pay for with one press, of anything you can buy many of.",
    flavor: "Players asked how many they could have. All of them, you said.",
    cost: { ideas: 150 },
    visibleWhen: after(15),
    effect: (derived) => {
      derived.churnMult *= 0.94;
    },
    flags: ["bulkBuy"],
    log: "You invent a button that buys all you can pay for. Shops call to ask how you did it.",
  },
  {
    id: "graphs",
    name: "Graphs",
    description:
      "Draws a small chart of the last few minutes behind each number at the top of your screen. Later also on themes, attention, rivals, and the statistics page.",
    flavor: "It does nothing for your games. Players do not read graphs.",
    cost: { ideas: 185 },
    visibleWhen: after(18),
    flags: ["graphs"],
    log: "You add graphs. Players do not read them. You do. You read them all night.",
  },
  {
    id: "patchNotes",
    name: "Patch notes",
    description: "Updates cost 40% less code.",
    flavor: "Most of the update is now the notes.",
    cost: { ideas: 225 },
    visibleWhen: after(15),
    effect: (derived) => {
      derived.updateCostMult *= 0.6;
    },
    log: "'Fixed an issue.' You are a natural.",
  },
  {
    id: "windowOffice",
    name: "An office with a window",
    description: "You and your staff write code 30% faster. Staff quit half as often in crunch.",
    flavor: "The window is a poster.",
    cost: { ideas: 310 },
    visibleWhen: after(17),
    effect: (derived) => {
      derived.codeMult *= 1.3;
      derived.quitMult *= 0.5;
    },
    log: "Everyone gathers at the window. Somebody asks why it says 'Hang in there'.",
  },
  {
    id: "designDocument",
    name: "A design document",
    description: "Designers have 40% more ideas.",
    flavor: "Now they can remember the old ones.",
    cost: { ideas: 270 },
    visibleWhen: after(18),
    effect: (derived) => {
      derived.ideasMult *= 1.4;
    },
    log: "The design document is 90 pages. Page 1 says 'Slugs?'. The rest is blank.",
  },
  {
    id: "unitTests",
    name: "Unit tests",
    description: "35% fewer new bugs.",
    flavor: "Someone finally checks that 1 + 1 is not a frog.",
    cost: { ideas: 335 },
    visibleWhen: after(18),
    effect: (derived) => {
      derived.bugMult *= 0.65;
    },
    log: "All the tests pass. You look closer. They test that the tests pass.",
  },
  {
    id: "whaleWatching",
    name: "Whale watching",
    description: "Players put up with 25% more greed. Games make 10% more cash.",
    flavor: "One of them is a dentist with four yachts.",
    cost: { ideas: 355 },
    visibleWhen: afterOwning("pricePsychology", 19),
    effect: (derived) => {
      derived.greedToleranceMult *= 1.25;
      derived.cashMult *= 1.1;
    },
    log: "You find out that 1% of players pay for everything. You learn all their birthdays.",
  },
  {
    id: "prestige",
    name: "Prestige",
    description: "Players stay 18% longer.",
    flavor: "They lose everything and say thank you.",
    cost: { ideas: 355 },
    visibleWhen: after(19),
    effect: (derived) => {
      derived.churnMult *= 0.85;
    },
    log: "Players can now throw away all their progress for a small star. They are lining up.",
  },
  {
    id: "gameEngine",
    name: "The Engine",
    description: "Starts phase 2. The machine makes games by itself.",
    flavor: "All your games share one part: a button.",
    cost: { ideas: 280, code: 54_000 },
    visibleWhen: (state) => reached(state, "engineRevealed"),
    log: "It hums. It has a config file. You type 'make game' and go to get a sandwich.",
    onBuy: (state) => {
      state.phase = 2;
      state.crunch = false;
    },
  },
];
