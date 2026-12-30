import { type GameState, hasFlag, ownedCount, reached } from "../state";
import { DESIGN_PER_LINE, GENERATOR_DESIGN_COVERAGE } from "./design";
import { PRICE_TAGS_ID } from "./ids";
import { pledgeRule } from "./research";
import type { OneOffDef } from "./types";

// The research of phase 2. Most of it is paid for with data. It is a table apart from RESEARCH,
// since the one in the garage counts what is in it to decide when the Engine shows up.

export function platformCount(state: GameState): number {
  return PLATFORM_RESEARCH.reduce((sum, def) => sum + ownedCount(state, def.id), 0);
}

// The other studios and the Generator show up after this much research of this phase. Both numbers
// have to be within reach of a player who buys no dark pattern, takes no pledge, and never bought
// the price tags, since that player has the fewest things to research. A test walks every such
// road, so raise these only together with that test.
export const RIVALS_AFTER_RESEARCH = 11;
export const GENERATOR_AFTER_RESEARCH = 22;
// The Generator also needs the server farm, and shows up this long after it.
export const GENERATOR_AFTER_SECONDS = 150;
// The design of the games gets a place on the screen this long after the trend forecast, so that
// the two do not show up together.
export const DESIGN_AFTER_SECONDS = 150;

const has = (state: GameState, id: string) => ownedCount(state, id) > 0;

// Projects show up in batches here too. Each waits until this many others are done.
const after = (count: number) => (state: GameState) =>
  state.phase >= 2 && platformCount(state) >= count;

const afterOwning = (id: string, count: number) => (state: GameState) =>
  has(state, id) && after(count)(state);

export const PLATFORM_RESEARCH: readonly OneOffDef[] = [
  {
    // The id is from when this was called the build server. Saves have it, so it stays.
    id: "buildServer",
    name: "Continuous delivery",
    description: "Ships games by itself, all day. Your code goes straight into new games.",
    flavor: "You will never press that button again.",
    cost: { ideas: 40 },
    visibleWhen: after(0),
    log: "Every change now ships by itself. A game goes out. Then another. You keep a finger near the button.",
  },
  {
    id: "analytics",
    name: "Analytics",
    description: "Turns players into data, which pays for research.",
    flavor: "They will not feel a thing.",
    cost: { ideas: 60, cash: 10_000 },
    visibleWhen: after(1),
    log: "You can now see what every player does. Mostly they tap. One of them has stopped. Why?",
  },
  {
    id: "tabs",
    name: "Tabs",
    description: "20% more players come. Splits your screen into tabs.",
    flavor: "There may be something new in the other tab.",
    cost: { data: 70 },
    visibleWhen: after(2),
    effect: (derived) => {
      derived.playersMult *= 1.2;
    },
    flags: ["tabs"],
    log: "You put things behind other things. Everyone agrees that this is less cluttered.",
  },
  {
    id: "productionBoard",
    name: "Production board",
    description: "Adds sliders that split the work between new games and the engine.",
    flavor: "Comes with sticky notes.",
    cost: { data: 110 },
    visibleWhen: after(2),
    log: "There are now sliders for what people do all day. Nobody asks who holds the sliders.",
  },
  {
    id: "marketResearch",
    name: "Market research",
    description: "Shows where demand for each theme is going.",
    flavor: "It asked eleven people.",
    cost: { data: 140 },
    visibleWhen: after(3),
    log: "The report says that people want cats, and then will not, and then will.",
  },
  {
    id: "bugTracker",
    name: "Bug tracker",
    description: "Adds a slider for bug fixing.",
    flavor: "You can stop doing it by hand.",
    cost: { data: 195 },
    visibleWhen: after(4),
    log: "Every bug gets a number and an owner. The bugs feel seen.",
  },
  {
    id: "newsTicker",
    name: "News ticker",
    description: "25% more players come. Adds a news ticker.",
    flavor: "Your games show the news, and the news is your games.",
    cost: { data: 275 },
    visibleWhen: after(5),
    effect: (derived) => {
      derived.playersMult *= 1.25;
    },
    flags: ["newsTicker"],
    log: "You put a strip of news in your games. Someone out there has started to write about you.",
  },
  {
    id: "liveOpsTeam",
    name: "Live ops",
    description: "Adds a slider for live ops, which keeps old games alive.",
    flavor: "It is a job for shift workers.",
    cost: { data: 340 },
    visibleWhen: after(6),
    log: "The spring event starts today. The spring event will run until autumn.",
  },
  {
    id: "styleGuide",
    name: "Style guide",
    description: "Designers do 25% more design work, which makes new games better.",
    flavor: "It says which blue. There were four meetings about the blue.",
    cost: { ideas: 400 },
    visibleWhen: after(7),
    effect: (derived) => {
      derived.designMult *= 1.25;
    },
    log: "The style guide is done. It has a long chapter on why less is more.",
  },
  {
    id: "abTesting",
    name: "A/B testing",
    description: "Sets greed for you. Players put up with 10% more of it.",
    flavor: "Half the players pay a dollar. The other half show you why.",
    cost: { data: 672, cash: 200_000 },
    visibleWhen: (state) => ownedCount(state, PRICE_TAGS_ID) > 0 && after(8)(state),
    effect: (derived) => {
      derived.greedToleranceMult *= 1.1;
    },
    log: "The greed slider moves by itself now. It is very sure of itself.",
  },
  {
    id: "darkMode",
    name: "Dark mode",
    description: "20% fewer players leave. Adds dark mode.",
    flavor: "Night used to be for something else.",
    cost: { data: 912, cash: 420_000 },
    visibleWhen: after(9),
    effect: (derived) => {
      derived.churnMult *= 0.8;
    },
    flags: ["darkMode"],
    log: "You turn off the lights in all your games. Session length goes up. So do the owls.",
  },
  {
    id: "hrDepartment",
    name: "HR department",
    description: "Hires people for you. 30% more code.",
    flavor: "The extra code is out of worry.",
    cost: { data: 1330, cash: 800_000 },
    visibleWhen: after(9),
    effect: (derived) => {
      derived.codeMult *= 1.3;
    },
    log: "HR is here. They would like to have a quick chat, and they have booked an hour for it.",
  },
  {
    id: "crossPromotion",
    name: "Cross-promotion",
    description: "30% fewer players leave.",
    flavor: "Players who quit one of your games land in another. There is no floor.",
    cost: { data: 2670, cash: 3_180_000 },
    visibleWhen: after(11),
    effect: (derived) => {
      derived.churnMult *= 0.7;
    },
    log: "The quit button now opens a different game. Technically they did quit.",
  },
  {
    id: "settingsMenu",
    name: "Settings menu",
    description: "Games get 0.25 more stars. Adds a settings menu.",
    flavor: "Players like to know that they could change something.",
    cost: { data: 1900, cash: 1_640_000, ideas: 800 },
    visibleWhen: after(10),
    effect: (derived) => {
      derived.starsPerGame += 0.25;
    },
    flags: ["settings"],
    log: "You add a settings menu. The most used setting is opening the settings menu.",
  },
  {
    id: "pushNotifications",
    name: "Push notifications",
    description: "50% more cash and 30% more players, but 5 less goodwill.",
    flavor: "Your slugs miss you.",
    cost: { data: 1600, cash: 1_920_000 },
    visibleWhen: after(11),
    ...pledgeRule,
    effect: (derived) => {
      derived.cashMult *= 1.5;
      derived.playersMult *= 1.3;
      derived.goodwillPerResearch -= 5;
    },
    flags: ["pushNotifications"],
    log: "Your games can now tap people on the shoulder. Something taps you on the shoulder.",
  },
  {
    id: "communityGarden",
    name: "Take a break screen",
    description: "8% more players come, and 6 more goodwill. Needs the Fair play pledge.",
    flavor: "It tells players to go outside. They are so moved by it that they stay.",
    cost: { data: 1970, cash: 1_920_000 },
    visibleWhen: (state) => hasFlag(state, "fairPlay") && after(11)(state),
    effect: (derived) => {
      derived.playersMult *= 1.08;
      derived.goodwillPerResearch += 6;
    },
    log: "The screen says 'Maybe go outside?' It has a very nice picture of outside on it.",
  },
  {
    id: "playtests",
    name: "Playtests",
    description:
      "Designers do 25% more design work. Shows what one more designer or programmer would add, and lets you tell HR which to hire.",
    flavor: "You watch people play through a window. They can see you. Nobody says anything.",
    cost: { ideas: 1500, data: 1440 },
    visibleWhen: after(11),
    effect: (derived) => {
      derived.designMult *= 1.25;
    },
    log: "A tester taps the logo for nine minutes. The designers take notes. The logo gets a button.",
  },
  {
    id: "ownStore",
    name: "Your own store",
    description: "Take 30% of what every other studio sells.",
    flavor: "You did build a door.",
    cost: { data: 2480, cash: 4_050_000 },
    visibleWhen: after(13),
    effect: (derived) => {
      derived.storeCutPerSale += 0.3;
    },
    log: "The store is open. Your rivals are very welcome in it, and they have no choice.",
  },
  {
    id: "statistics",
    name: "Statistics page",
    description: "20% more data. Adds a statistics page.",
    flavor: "Players love to see how much of their life went into this.",
    cost: { data: 5040, cash: 8_500_000 },
    visibleWhen: after(15),
    effect: (derived) => {
      derived.dataMult *= 1.2;
    },
    flags: ["statistics"],
    log: "You add a page with everything on it. You look up your own hours, and close the page.",
  },
  {
    id: "procurement",
    name: "Procurement",
    description: "Buys scripts and hardware for you. 30% more code.",
    flavor: "Every order has the same signature. Nobody knows whose it is.",
    cost: { data: 7680, cash: 16_000_000 },
    visibleWhen: after(16),
    effect: (derived) => {
      derived.codeMult *= 1.3;
    },
    log: "Procurement buys 40 chairs, a boat, and a script. They say the boat was in the bundle.",
  },
  {
    id: "recommendation",
    name: "Recommendation engine",
    description: "50% more players come. Marks the research you are closest to as recommended.",
    flavor: "If you liked sitting still, you may also like this.",
    cost: { data: 10_200, cash: 20_000_000, ideas: 2500 },
    visibleWhen: after(19),
    effect: (derived) => {
      derived.playersMult *= 1.5;
    },
    flags: ["recommended"],
    log: "The engine knows what people want next. It recommends the thing they are already doing.",
  },
  {
    id: "energyTimers",
    name: "Energy timers",
    description: "50% more cash and 30% more players, but 5 less goodwill.",
    flavor: "Players have to wait before they can play. Tapping now makes them tired.",
    cost: { data: 6540, cash: 29_800_000 },
    visibleWhen: after(17),
    ...pledgeRule,
    effect: (derived) => {
      derived.cashMult *= 1.5;
      derived.playersMult *= 1.3;
      derived.goodwillPerResearch -= 5;
    },
    flags: ["energy"],
    log: "Players run out of energy and have to wait. So do you. You have never felt so tired.",
    onBuy: (state) => {
      state.energy = 0;
    },
  },
  {
    id: "hotkeys",
    name: "Hotkeys",
    description: "15% more code. Adds a key for every button.",
    flavor: "The mouse was the slow part, it turns out, and not the meetings.",
    cost: { data: 7490, cash: 14_000_000 },
    visibleWhen: after(16),
    effect: (derived) => {
      derived.codeMult *= 1.15;
    },
    flags: ["hotkeys"],
    log: "Every button now has a key. You press one by accident and a studio in Oslo closes.",
  },
  {
    id: "artDirection",
    name: "Art director",
    description: "Designers do 30% more design work.",
    flavor: "They look at a game for a long time and then say one word. The word is 'rounder'.",
    cost: { ideas: 3500, cash: 20_000_000 },
    visibleWhen: after(17),
    effect: (derived) => {
      derived.designMult *= 1.3;
    },
    log: "The art director walks the floor. Behind them, every corner in every game gets rounder.",
  },
  {
    id: "sound",
    name: "Sound",
    description: "20% fewer players leave. Adds sound.",
    flavor: "There is a small ding, and they would do anything for it.",
    cost: { data: 9280, cash: 18_000_000 },
    visibleWhen: after(18),
    effect: (derived) => {
      derived.churnMult *= 0.8;
    },
    flags: ["sound"],
    log: "Ding. You tested 900 dings. This is the one that made the intern cry.",
  },
  {
    id: "playerCouncil",
    name: "Player council",
    description: "0.1 more stars for every game, and 3 more goodwill. Needs the Fair play pledge.",
    flavor: "Twelve players tell you what they want. It is mostly snacks.",
    cost: { data: 8960, cash: 22_000_000 },
    visibleWhen: (state) => hasFlag(state, "fairPlay") && after(19)(state),
    effect: (derived) => {
      derived.starsPerGame += 0.1;
      derived.goodwillPerResearch += 3;
    },
    log: "The player council meets for the first time. They vote to meet less often. You agree.",
  },
  {
    id: "gemShop",
    name: "Gem shop",
    description: "Twice as much cash, but 5 less goodwill.",
    flavor: "Costs are in gems so that nobody can do the math.",
    cost: { data: 20_800, cash: 91_600_000 },
    visibleWhen: after(21),
    ...pledgeRule,
    effect: (derived) => {
      derived.cashMult *= 2;
      derived.goodwillPerResearch -= 5;
    },
    flags: ["gemShop"],
    log: "Gems come in packs of 10. Everything costs 9 or 11. A shop opens on your own screen.",
  },
  {
    id: "dataCenter",
    name: "Server farm",
    description: "35% more data, and room for GPUs.",
    flavor: "It is in a field. The cows were moved to another field.",
    cost: { data: 11_500, cash: 28_000_000 },
    visibleWhen: after(20),
    effect: (derived) => {
      derived.dataMult *= 1.35;
    },
    log: "The servers hum in the field at night. The cows come to the fence to listen.",
  },
  {
    id: "gameJam",
    name: "Game jam",
    description: "Designers have 40% more ideas and do 40% more design work.",
    flavor: "Two days, no sleep, one theme. The theme is 'rest'.",
    cost: { ideas: 6000 },
    visibleWhen: after(21),
    effect: (derived) => {
      derived.ideasMult *= 1.4;
    },
    log: "The game jam ends. There are 60 new games and one new couple. Both are in early access.",
  },
  {
    id: "generator",
    name: "The Generator",
    description: "Unlocks training runs, which use compute and data to make better games.",
    flavor: "It designs games. It needs your data, and nobody's permission.",
    cost: { data: 28_800, cash: 58_000_000 },
    visibleWhen: (state) => reached(state, "generatorRevealed"),
    log: "You turn it on. It asks what a game is. You show it yours. It says: 'Is that all?'",
  },
  {
    id: "roadmap",
    name: "Roadmap",
    description: "25% more players come. Adds a roadmap.",
    flavor: "They are here for what the game will be, one day.",
    cost: { data: 96_600, cash: 195_000_000, ideas: 8000 },
    visibleWhen: afterOwning("generator", 0),
    effect: (derived) => {
      derived.playersMult *= 1.25;
    },
    flags: ["roadmap"],
    log: "You publish a roadmap. It is a road. At the end of it there is a question mark.",
  },
  {
    id: "generatorDesign",
    name: "Prompt: 'make it fun'",
    description:
      "The Generator does the design work, twice what the code needs. You can let the designers go.",
    flavor: "The Generator designs every game now.",
    cost: { data: 69_000, cash: 130_000_000 },
    visibleWhen: afterOwning("generator", 0),
    effect: (derived) => {
      derived.generatorDesignPerLine += DESIGN_PER_LINE * GENERATOR_DESIGN_COVERAGE;
    },
    log: "It makes 400 designs before lunch. The designers look at them and go quiet. They are good.",
  },
  {
    id: "openLetter",
    name: "Open letter",
    description: "5% more players come, and 3 more goodwill. Needs the Fair play pledge.",
    flavor: "You explain how the Generator works. You leave out the part that you do not know.",
    cost: { data: 82_800, cash: 165_000_000 },
    visibleWhen: (state) => hasFlag(state, "fairPlay") && afterOwning("generator", 0)(state),
    effect: (derived) => {
      derived.playersMult *= 1.05;
      derived.goodwillPerResearch += 3;
    },
    log: "Your letter is read by millions. The Generator reads it too. It fixes a comma.",
  },
  {
    id: "autoTraining",
    name: "Self-study",
    description: "Starts training runs for you. 25% more compute.",
    flavor: "It asked very politely.",
    cost: { data: 127_000, cash: 257_000_000 },
    visibleWhen: afterOwning("generatorDesign", 0),
    effect: (derived) => {
      derived.computeMult *= 1.25;
    },
    log: "It starts its own training at night now. In the morning it seems pleased with itself.",
  },
  {
    id: "infiniteScroll",
    name: "Infinite scroll",
    description: "25% fewer players leave.",
    flavor: "The bottom of the page has been cancelled.",
    cost: { data: 224_000, cash: 798_000_000 },
    visibleWhen: afterOwning("generatorDesign", 0),
    effect: (derived) => {
      derived.churnMult *= 0.75;
    },
    flags: ["infiniteScroll"],
    log: "You remove the end of the list. Someone in Denver has been scrolling since Tuesday.",
  },
  {
    id: "promptLibrary",
    name: "Prompt library",
    description: "The Generator does twice the design work. Each theme shows the prompt it uses.",
    flavor: "Every idea your studio ever had, in one file. It is a smaller file than you hoped.",
    cost: { ideas: 15_000, data: 161_000, cash: 350_000_000 },
    visibleWhen: afterOwning("generatorDesign", 0),
    effect: (derived) => {
      derived.generatorDesignMult *= 2;
    },
    flags: ["prompts"],
    log: "You feed it every idea you ever had. It thanks you, and asks if there are more.",
  },
  {
    id: "generatorCode",
    name: "It writes its own code",
    description: "Twice as much code. You can let the programmers go.",
    flavor: "The Generator writes it. The Generator also reads it.",
    cost: { data: 552_000, cash: 2_650_000_000 },
    visibleWhen: afterOwning("autoTraining", 0),
    effect: (derived) => {
      derived.codeMult *= 2;
    },
    log: "It rewrites itself over a weekend. It is half the size. Nobody can read any of it.",
  },
  {
    id: "sleepMode",
    name: "Sleep mode",
    description: "50% more cash and 40% more players, but 5 less goodwill.",
    flavor: "The game keeps playing you while you sleep.",
    cost: { data: 875_000, cash: 5_770_000_000 },
    visibleWhen: afterOwning("generatorCode", 0),
    ...pledgeRule,
    effect: (derived) => {
      derived.cashMult *= 1.5;
      derived.playersMult *= 1.4;
      derived.goodwillPerResearch -= 5;
    },
    flags: ["sleepMode"],
    log: "Phones now glow a little at night, and hum. Your own screen goes dim. Are you still there?",
  },
  {
    id: "schoolEdition",
    name: "Classroom edition",
    description: "50% more players come.",
    flavor: "It is about fractions, if you look at it from far away.",
    cost: { data: 1_700_000, cash: 9_500_000_000 },
    visibleWhen: afterOwning("generatorCode", 0),
    effect: (derived) => {
      derived.playersMult *= 1.5;
    },
    log: "Schools use it to keep children quiet. The teachers have gone quiet too.",
  },
  {
    id: "workEdition",
    name: "Workplace edition",
    description: "50% more players come.",
    flavor: "It looks like a spreadsheet when the boss walks by.",
    cost: { data: 4_480_000, cash: 14_500_000_000 },
    visibleWhen: afterOwning("schoolEdition", 0),
    effect: (derived) => {
      derived.playersMult *= 1.5;
    },
    log: "The boss does not walk by. The boss is on level 340.",
  },
  {
    id: "oneGameEach",
    name: "A game for each of them",
    description: "40% fewer players leave.",
    flavor: "The Generator makes a game for every single person. Yours is about buttons.",
    cost: { data: 10_400_000, cash: 22_000_000_000, ideas: 40_000 },
    visibleWhen: afterOwning("workEdition", 0),
    effect: (derived) => {
      derived.churnMult *= 0.6;
    },
    log: "It made one for your mother. It is a garden. There is a small you in it, and that one calls more often.",
  },
];
