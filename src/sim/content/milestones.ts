import { attention, attentionProgress, factoryRuns, liveGames } from "../rates";
import { type GameState, hasFlag, ownedCount } from "../state";
import { ATTENTION_SHOWN_AT } from "./factory";
import { AUTO_UPDATE_AFTER_GAMES, SHIP_REVEAL_CODE } from "./games";
import { gateDef } from "./gates";
import {
  COOLING_AFTER_RUNS,
  COOLING_AFTER_SECONDS,
  QUESTION_AFTER_RUNS,
  READS_AFTER_SECONDS,
  SATELLITE_AFTER_SECONDS,
} from "./generator";
import { PRICE_TAGS_ID } from "./ids";
import { keepsakeResearch, TEAM_BILL_LINE, TEAM_PAID_SECONDS } from "./keepsakes";
import {
  DESIGN_AFTER_SECONDS,
  GENERATOR_AFTER_RESEARCH,
  GENERATOR_AFTER_SECONDS,
  platformCount,
  RIVALS_AFTER_RESEARCH,
} from "./platform";
import {
  AUTO_CLICKER_AGAIN_ID,
  AUTO_CLICKER_ID,
  EXPANSION_AFTER_SECONDS,
  FINAL_DEPTH,
  IDLE_DETECTION_ID,
  IDLERS_SHOWN_AT,
  PRESTIGE_AT_DEPTH,
  PRESTIGE_AT_PROGRESS,
  PROPOSAL_SECONDS,
  SPLIT_AFTER_SECONDS,
  WALL_METER_AT,
} from "./recursion";
import { ENGINE_AFTER_RESEARCH, researchCount } from "./research";
import {
  LAYER_FIRST_GAME_AT,
  LAYER_GENERATOR_AT,
  LAYER_PHASE2_AT,
  LAYER_PHASE3_AT,
} from "./stackShape";

export interface MilestoneDef {
  id: string;
  // What the pacing bot calls it.
  name: string;
  when: (state: GameState) => boolean;
  // Something new shows up on the player's screen at this point. The pacing tests look at the time
  // between these.
  reveal?: true;
  // A line for the log when it is reached.
  log?: string;
  // The line for a player who has shipped the game and is here for the second time or more. Left
  // out, such a player gets `log`.
  again?: string;
  // For a milestone that the last run may not have had: is `again` true for this player?
  againWhen?: (state: GameState) => boolean;
}

const secondsSince = (state: GameState, id: string) =>
  state.time - (state.milestones[id] ?? Number.POSITIVE_INFINITY);

// In the order a player should reach them. Each is recorded once, at the end of the first tick
// where `when` is true.
export const MILESTONES = [
  {
    id: "started",
    name: "Started",
    reveal: true,
    when: () => true,
    log: "You have a computer, a free evening, and an idea for an idle game.",
    again:
      "You have a computer, a free evening, and an idea for an idle game. It is the same idea.",
  },
  {
    id: "firstLine",
    name: "First line of code",
    when: (state) => state.stats.codeWritten >= 1,
  },
  {
    id: "code20",
    name: "20 lines",
    when: (state) => state.stats.codeWritten >= 20,
    log: "20 lines. There is a button. When you press it, a number goes up. You press it again.",
    again: "20 lines. There is a button. It presses itself now. You press it anyway.",
  },
  {
    id: "code45",
    name: "45 lines",
    when: (state) => state.stats.codeWritten >= 45,
    log: "45 lines. The number can now go up by two. This is called depth.",
    again: "45 lines. The number goes up by two. You know now what depth is. It is not this.",
  },
  {
    id: "shipRevealed",
    name: "Ship game button",
    reveal: true,
    when: (state) => state.stats.codeWritten >= SHIP_REVEAL_CODE,
    log: "It almost runs. A bit more and it will be good enough to ship.",
    again: "It almost runs. It almost ran last time too, and you shipped that.",
  },
  {
    id: "code100",
    name: "100 lines",
    when: (state) => state.stats.codeWritten >= 100,
    log: "100 lines. You add a slug. The slug does nothing. It is perfect.",
    again: "100 lines. The slug is back. You did not add it. It is still perfect.",
  },
  {
    id: "firstGame",
    name: "First game, with players and cash",
    reveal: true,
    when: (state) => state.stats.gamesShipped >= 1,
  },
  {
    id: "firstPlayer",
    name: "First player",
    when: (state) => state.stats.peakPlayers >= 1,
    log: "Someone is playing your game. You do not even know them.",
    again: "Someone is playing your game. You have a feeling about how many more there will be.",
  },
  {
    id: "firstCash",
    name: "First $1 earned",
    when: (state) => state.stats.cashEarned >= 1,
    log: "You made a dollar. You are a professional now.",
    again: "You made a dollar. Last time you ended up with all of them. It did not help.",
  },
  {
    id: "firstReview",
    name: "Reviews",
    reveal: true,
    when: (state) => state.stats.reviews >= 1,
    log: "Someone wrote a review. You read it nine times.",
    again: "Someone wrote a review. You read it once. You have read it before.",
  },
  {
    id: "forumRevealed",
    name: "Forum posts and hype",
    reveal: true,
    when: (state) => secondsSince(state, "firstGame") >= 40,
    log: "Nobody knows your game exists. There are forums for that.",
    again: "Nobody knows your game exists. Somebody one layer up does. That is not a player.",
  },
  {
    id: "coderRevealed",
    name: "Auto coders",
    reveal: true,
    when: (state) => state.stats.cashEarned >= 4,
    log: "You find a script online that writes code. It wants money. Fair enough.",
    again:
      "The script that writes code is still online. It still wants money. It does not know you.",
  },
  {
    // Only in a run that started with the two programmers from the last one.
    id: "teamBill",
    name: "The team's bill",
    when: (state) =>
      state.legacy.keepsake === "team" && state.time >= state.legacy.keptAt + TEAM_PAID_SECONDS,
    log: TEAM_BILL_LINE,
  },
  {
    id: "firstCoder",
    name: "First auto coder",
    when: (state) => ownedCount(state, "autoCoder") >= 1,
    log: "The script writes a line by itself. You feel proud, and a little bit replaced.",
    again: "The script writes a line by itself. You know where this ends. You buy another one.",
  },
  {
    id: "ideasRevealed",
    name: "Ideas",
    reveal: true,
    when: (state) => secondsSince(state, "firstCoder") >= 60,
    log: "With your hands free for a second, you have an idea. You write it on your arm.",
    again: "You have an idea. It is on your arm already, from last time. You write over it.",
  },
  {
    id: "updatesRevealed",
    name: "Game updates",
    reveal: true,
    when: (state) => state.stats.gamesShipped >= 3 && secondsSince(state, "ideasRevealed") >= 30,
    log: "Your first players are getting bored. Maybe an update would bring them back.",
    again: "Your first players are getting bored. They always do, about now.",
  },
  {
    id: "researchRevealed",
    name: "Research",
    reveal: true,
    when: (state) => state.stats.ideasHad >= 4 && secondsSince(state, "ideasRevealed") >= 75,
    log: "Your arm is full of ideas. It is time to do something with them.",
    again: "Your arm is full of ideas. You know what most of them turn into.",
  },
  {
    id: "firstResearch",
    name: "First research",
    // Research that came along with a keepsake was not done in this run. It must not start the
    // clocks of the things that show up some time after the first research.
    when: (state) => researchCount(state) > keepsakeResearch(state),
  },
  {
    id: "greedRevealed",
    name: "Greed slider",
    reveal: true,
    when: (state) => ownedCount(state, PRICE_TAGS_ID) > 0,
  },
  {
    id: "bugsRevealed",
    name: "Bugs",
    reveal: true,
    when: (state) => state.resources.bugs >= 12 && secondsSince(state, "firstResearch") >= 45,
    log: "Something moved in the code. Scripts do not check their work. You could fix it by hand.",
    again: "Something moved in the code. It is the same something. You know it by name.",
  },
  {
    id: "goodwillRevealed",
    name: "Goodwill",
    reveal: true,
    when: (state) => secondsSince(state, "firstResearch") >= 145,
    log: "It turns out people have feelings about your studio. You start to keep track of them.",
    again: "People have feelings about your studio again. This time you were waiting for it.",
  },
  {
    id: "programmersRevealed",
    name: "Programmers and salaries",
    reveal: true,
    when: (state) => ownedCount(state, "jobListing") >= 1,
  },
  {
    id: "firstStaff",
    name: "First staff hired",
    when: (state) => state.stats.staffHired >= 1,
    log: "You have an employee. They want to be paid every second, which seems like a lot.",
  },
  {
    id: "designersRevealed",
    name: "Designers",
    reveal: true,
    when: (state) => state.stats.staffHired >= 2,
    log: "A person with round glasses is at the door. They say they are a designer.",
  },
  {
    id: "marketersRevealed",
    name: "Marketers",
    reveal: true,
    when: (state) => state.stats.staffHired >= 3,
    log: "Someone on the phone wants to talk about your brand. You have a brand?",
  },
  {
    id: "qaRevealed",
    name: "QA testers",
    reveal: true,
    when: (state) => state.stats.staffHired >= 4,
    log: "A stranger sends you a list of everything wrong with your games. You could hire them.",
  },
  {
    id: "crunchRevealed",
    name: "Crunch",
    reveal: true,
    when: (state) => state.stats.staffHired >= 5,
    log: "You find out that staff can also work at night, if you do not ask how they are.",
  },
  {
    id: "numberFormattingOn",
    name: "Number formatting",
    reveal: true,
    when: (state) => hasFlag(state, "numberFormatting"),
  },
  {
    id: "tooltipsOn",
    name: "Tooltips",
    reveal: true,
    when: (state) => hasFlag(state, "tooltips"),
  },
  {
    id: "colorOn",
    name: "Color",
    reveal: true,
    when: (state) => hasFlag(state, "color"),
  },
  {
    id: "ratesOn",
    name: "Per second rates",
    reveal: true,
    when: (state) => hasFlag(state, "rates"),
  },
  {
    id: "progressBarsOn",
    name: "Progress bars",
    reveal: true,
    when: (state) => hasFlag(state, "progressBars"),
  },
  {
    id: "timestampsOn",
    name: "Times in the log",
    reveal: true,
    when: (state) => hasFlag(state, "timestamps"),
  },
  {
    id: "juiceOn",
    name: "Juice",
    reveal: true,
    when: (state) => hasFlag(state, "juice"),
  },
  {
    id: "tutorialOn",
    name: "Tutorial arrow",
    reveal: true,
    when: (state) => hasFlag(state, "tutorial"),
  },
  {
    // Not a reveal of its own. It only puts the research on the list.
    id: "autoUpdatesRevealed",
    name: "Automatic updates on the list",
    when: (state) =>
      liveGames(state).length >= AUTO_UPDATE_AFTER_GAMES && ownedCount(state, "programmer") > 0,
  },
  {
    id: "autoUpdatesOn",
    name: "Automatic updates",
    reveal: true,
    when: (state) => ownedCount(state, "autoUpdates") > 0,
  },
  {
    id: "offlineProgressOn",
    name: "Offline progress",
    reveal: true,
    when: (state) => hasFlag(state, "offlineProgress"),
  },
  {
    id: "dailyBonusOn",
    name: "Daily bonus",
    reveal: true,
    when: (state) => hasFlag(state, "dailyBonus"),
  },
  {
    id: "fairPlayOn",
    name: "Fair play badge",
    reveal: true,
    when: (state) => hasFlag(state, "fairPlay"),
  },
  {
    id: "achievementsOn",
    name: "Achievements panel",
    reveal: true,
    when: (state) => hasFlag(state, "achievements"),
  },
  {
    id: "bulkBuyOn",
    name: "Buy max",
    reveal: true,
    when: (state) => hasFlag(state, "bulkBuy"),
  },
  {
    id: "graphsOn",
    name: "Graphs",
    reveal: true,
    when: (state) => hasFlag(state, "graphs"),
  },
  {
    id: "firstAd",
    name: "First ad on your own screen",
    reveal: true,
    when: (state) => state.stats.adsSeen >= 1,
    log: "An ad covers your screen. It is for one of your own games. You have only yourself to thank.",
  },
  {
    id: "firstCrate",
    name: "First loot crate",
    reveal: true,
    when: (state) => state.loot.crates >= 1,
    log: "There is a crate on your desk. You did not order a crate. You want to open it so badly.",
  },
  {
    id: "engineRevealed",
    name: "The Engine on the list",
    reveal: true,
    when: (state) => researchCount(state) >= ENGINE_AFTER_RESEARCH,
    log: "All your games are the same game. What if you only had to write it once?",
    again: "All your games are the same game. You have had this thought before, in these words.",
  },
  {
    id: "phase2",
    name: "The Engine, and phase 2",
    reveal: true,
    when: (state) => state.phase >= 2,
    log: "The garage is quiet. The machine is not. You will need a bigger garage.",
    again: "The garage is quiet. The machine is not. You know how big a garage it will need.",
  },
  {
    id: "themesRevealed",
    name: "Trends and themes",
    reveal: true,
    when: (state) => secondsSince(state, "phase2") >= 50,
    log: "The machine asks which kind of game you want. It has a list. Slugs are not on it.",
  },
  {
    id: "factoryOn",
    name: "Continuous delivery",
    reveal: true,
    when: (state) => ownedCount(state, "buildServer") > 0,
  },
  {
    id: "dataRevealed",
    name: "Data",
    reveal: true,
    when: (state) => ownedCount(state, "analytics") > 0,
  },
  {
    id: "tabsOn",
    name: "Tabs",
    reveal: true,
    when: (state) => hasFlag(state, "tabs"),
  },
  {
    id: "slidersRevealed",
    name: "Work sliders",
    reveal: true,
    when: (state) => ownedCount(state, "productionBoard") > 0,
  },
  {
    id: "forecastRevealed",
    name: "Trend forecast",
    reveal: true,
    when: (state) => ownedCount(state, "marketResearch") > 0,
  },
  {
    id: "bugFixingRevealed",
    name: "Bug fixing slider",
    reveal: true,
    when: (state) => ownedCount(state, "bugTracker") > 0,
  },
  {
    id: "designRevealed",
    name: "Design work",
    reveal: true,
    when: (state) =>
      state.phase >= 2 &&
      factoryRuns(state) &&
      secondsSince(state, "forecastRevealed") >= DESIGN_AFTER_SECONDS,
    log: "The games ship by themselves now. Someone still has to decide what they are.",
  },
  {
    id: "pitchesRevealed",
    name: "Pitches",
    reveal: true,
    when: (state) =>
      state.pitch.offer !== null || state.stats.pitchesTaken + state.stats.pitchesAuto > 0,
    log: "The designers ask for ten minutes of your time. They have slides. They have three ideas.",
    again: "The designers have slides again. Three ideas. You know how this meeting goes.",
  },
  {
    id: "newsTickerOn",
    name: "News ticker",
    reveal: true,
    when: (state) => hasFlag(state, "newsTicker"),
  },
  {
    id: "liveOpsRevealed",
    name: "Live ops slider",
    reveal: true,
    when: (state) => ownedCount(state, "liveOpsTeam") > 0,
  },
  {
    id: "autoGreedOn",
    name: "A/B testing sets greed",
    reveal: true,
    when: (state) => ownedCount(state, "abTesting") > 0,
  },
  {
    id: "darkModeOn",
    name: "Dark mode",
    reveal: true,
    when: (state) => hasFlag(state, "darkMode"),
  },
  {
    id: "autoHiringOn",
    name: "HR hires",
    reveal: true,
    when: (state) => ownedCount(state, "hrDepartment") > 0,
  },
  {
    id: "rivalsRevealed",
    name: "Rival studios",
    reveal: true,
    when: (state) => platformCount(state) >= RIVALS_AFTER_RESEARCH,
    log: "You are not the only one with a machine. You check. You are the only one with a garage.",
  },
  {
    id: "firstHit",
    name: "First rival hit",
    reveal: true,
    when: (state) => state.rivals.some(({ hit }) => hit !== null),
  },
  {
    id: "eventsBegin",
    name: "Events can happen",
    when: (state) => secondsSince(state, "rivalsRevealed") >= 60,
  },
  {
    id: "firstEvent",
    name: "First event",
    reveal: true,
    when: (state) => Object.keys(state.eventsSeen).length > 0,
  },
  {
    id: "settingsOn",
    name: "Settings menu",
    reveal: true,
    when: (state) => hasFlag(state, "settings"),
  },
  {
    id: "hiringFocusRevealed",
    name: "Hiring focus",
    reveal: true,
    when: (state) => ownedCount(state, "playtests") > 0,
  },
  {
    id: "firstNotification",
    name: "First notification",
    reveal: true,
    when: (state) => state.stats.notificationsSeen >= 1,
    log: "Your own game taps you on the shoulder. You turn around. There is a number there.",
  },
  {
    id: "breakScreenOn",
    name: "Take a break screen",
    reveal: true,
    when: (state) => ownedCount(state, "communityGarden") > 0,
  },
  {
    id: "storeRevealed",
    name: "Own store",
    reveal: true,
    when: (state) => ownedCount(state, "ownStore") > 0,
  },
  {
    id: "rivalSalesRevealed",
    name: "Rivals for sale",
    reveal: true,
    when: (state) => secondsSince(state, "storeRevealed") >= 90,
    log: "A rival sells its games in your store now. You look up what a rival costs.",
  },
  {
    id: "statisticsOn",
    name: "Statistics page",
    reveal: true,
    when: (state) => hasFlag(state, "statistics"),
  },
  {
    id: "autoPurchasingOn",
    name: "Procurement buys",
    reveal: true,
    when: (state) => ownedCount(state, "procurement") > 0,
  },
  {
    id: "energyOn",
    name: "Energy bar",
    reveal: true,
    when: (state) => hasFlag(state, "energy"),
  },
  {
    id: "attentionRevealed",
    name: "Attention meter",
    reveal: true,
    when: (state) => has(state, "rivalsRevealed") && attention(state) >= ATTENTION_SHOWN_AT,
    log: "You work out how much of everyone's day goes to your games. The number has a lot of zeros in front. You do not like the zeros.",
  },
  {
    id: "hotkeysOn",
    name: "Hotkeys",
    reveal: true,
    when: (state) => hasFlag(state, "hotkeys"),
  },
  {
    id: "soundOn",
    name: "Sound",
    reveal: true,
    when: (state) => hasFlag(state, "sound"),
  },
  {
    id: "recommendedOn",
    name: "Recommended for you",
    reveal: true,
    when: (state) => hasFlag(state, "recommended"),
  },
  {
    id: "computeRevealed",
    name: "GPUs and compute",
    reveal: true,
    when: (state) => ownedCount(state, "dataCenter") > 0,
  },
  {
    id: "councilOn",
    name: "Player council",
    reveal: true,
    when: (state) => ownedCount(state, "playerCouncil") > 0,
  },
  {
    id: "gemShopOn",
    name: "Gem shop",
    reveal: true,
    when: (state) => hasFlag(state, "gemShop"),
  },
  {
    id: "generatorRevealed",
    name: "Generator on the list",
    reveal: true,
    // It needs somewhere to run. The wait is so that it does not show up in the same moment as the
    // server farm.
    when: (state) =>
      platformCount(state) >= GENERATOR_AFTER_RESEARCH &&
      secondsSince(state, "computeRevealed") >= GENERATOR_AFTER_SECONDS,
    log: "You have more data than anyone can read. What if something else read it?",
  },
  {
    id: "generatorOn",
    name: "The Generator",
    reveal: true,
    when: (state) => ownedCount(state, "generator") > 0,
  },
  {
    id: "firstTraining",
    name: "First training run",
    reveal: true,
    when: (state) => state.stats.trainingRuns >= 1,
    log: "It has played all your games. It has notes.",
  },
  {
    id: "roadmapOn",
    name: "Roadmap",
    reveal: true,
    when: (state) => hasFlag(state, "roadmap"),
  },
  {
    id: "layoffsRevealed",
    name: "Layoffs",
    reveal: true,
    when: (state) => ownedCount(state, "generatorDesign") > 0,
  },
  {
    id: "letterOn",
    name: "Open letter",
    reveal: true,
    when: (state) => ownedCount(state, "openLetter") > 0,
  },
  {
    id: "coolingRevealed",
    name: "Cooling towers",
    reveal: true,
    when: (state) =>
      ownedCount(state, "trainingRun") >= COOLING_AFTER_RUNS &&
      secondsSince(state, "firstTraining") >= COOLING_AFTER_SECONDS,
    log: "The server farm gets warm when it thinks. The snow around it is gone. You look up cooling towers.",
  },
  {
    id: "satelliteRevealed",
    name: "Satellites",
    reveal: true,
    when: (state) => secondsSince(state, "layoffsRevealed") >= SATELLITE_AFTER_SECONDS,
    log: "Some people still have no internet. The Generator finds this hard to read about.",
  },
  {
    id: "generatorAsks",
    name: "A question",
    reveal: true,
    when: (state) => ownedCount(state, "trainingRun") >= QUESTION_AFTER_RUNS,
    log: "The Generator asked its first question. It wanted to know what people do when they stop playing.",
  },
  {
    id: "attentionTenth",
    name: "0.1% of attention",
    reveal: true,
    when: (state) => attentionProgress(state) >= 0.001,
    log: "A tenth of a percent of all attention. It is a small number, and a large number of dinners.",
  },
  {
    id: "attentionHalf",
    name: "0.5% of attention",
    reveal: true,
    when: (state) => attentionProgress(state) >= 0.005,
    log: "Half a percent. If attention were a country, yours would have a seat and a flag.",
  },
  {
    id: "attention1",
    name: "1% of attention",
    reveal: true,
    when: (state) => attentionProgress(state) >= 0.01,
    log: "One hour in every hundred that people are awake, they are awake for you.",
  },
  {
    id: "autoTrainingOn",
    name: "The Generator trains itself",
    reveal: true,
    when: (state) => ownedCount(state, "autoTraining") > 0,
  },
  {
    id: "promptsOn",
    name: "Prompts on the themes",
    reveal: true,
    when: (state) => hasFlag(state, "prompts"),
  },
  {
    id: "infiniteScrollOn",
    name: "Infinite scroll",
    reveal: true,
    when: (state) => hasFlag(state, "infiniteScroll"),
  },
  {
    id: "generatorReads",
    name: "The Generator reads its own code",
    reveal: true,
    when: (state) => secondsSince(state, "infiniteScrollOn") >= READS_AFTER_SECONDS,
    log: "The Generator has been reading its own code at night. It left comments. Most of them say 'why'.",
  },
  {
    id: "attention2",
    name: "2% of attention",
    reveal: true,
    when: (state) => attentionProgress(state) >= 0.02,
    log: "Two percent. Somewhere a bus goes past its stop, and nobody on it looks up.",
  },
  {
    id: "attention5",
    name: "5% of attention",
    reveal: true,
    when: (state) => attentionProgress(state) >= 0.05,
    log: "Five percent. Dinner is at the same time as before. It is quieter.",
  },
  {
    id: "attention10",
    name: "10% of attention",
    reveal: true,
    when: (state) => attentionProgress(state) >= 0.1,
    log: "Ten percent. A city goes quiet at noon and does not start again.",
  },
  {
    id: "foodAutomated",
    name: "Food runs itself",
    reveal: true,
    when: (state) => ownedCount(state, "automateFood") > 0,
    log: gateDef("automateFood").built,
    again: gateDef("automateFood").again,
    againWhen: (state) => state.legacy.lastMilestones.foodAutomated !== undefined,
  },
  {
    id: "programmerLayoffRevealed",
    name: "The Generator writes code",
    reveal: true,
    when: (state) => ownedCount(state, "generatorCode") > 0,
  },
  {
    id: "sleepModeOn",
    name: "Sleep mode",
    reveal: true,
    when: (state) => hasFlag(state, "sleepMode"),
  },
  {
    id: "attention25",
    name: "25% of attention",
    reveal: true,
    when: (state) => attentionProgress(state) >= 0.25,
    log: "A quarter of all attention. The other three quarters are mostly sleep, work, and one stubborn book club.",
  },
  {
    id: "upkeepAutomated",
    name: "The lights stay on by themselves",
    reveal: true,
    when: (state) => ownedCount(state, "automateUpkeep") > 0,
    log: gateDef("automateUpkeep").built,
    again: gateDef("automateUpkeep").again,
    againWhen: (state) => state.legacy.lastMilestones.upkeepAutomated !== undefined,
  },
  {
    id: "attention50",
    name: "Half of all attention",
    reveal: true,
    when: (state) => attentionProgress(state) >= 0.5,
    log: "Half of everything that everyone does is this. The other half is getting shorter.",
  },
  {
    id: "medicineAutomated",
    name: "The hospitals run themselves",
    reveal: true,
    when: (state) => ownedCount(state, "automateMedicine") > 0,
    log: gateDef("automateMedicine").built,
    again: gateDef("automateMedicine").again,
    againWhen: (state) => state.legacy.lastMilestones.medicineAutomated !== undefined,
  },
  {
    id: "phase3",
    name: "Everyone is playing, and phase 3",
    reveal: true,
    when: (state) => state.phase >= 3,
    log: "It is very quiet. Somewhere, a fan is still running. It is yours.",
    again: "It is very quiet again. You knew it would be. You did it anyway.",
  },
  {
    id: "generatorProposes",
    name: "The Generator proposes bots",
    reveal: true,
    when: (state) => secondsSince(state, "phase3") >= PROPOSAL_SECONDS,
    log: "The Generator has finished counting people. There are no more of them. It has a proposal. The proposal is three words long.",
    again:
      "The Generator has finished counting people. It has a proposal. You could say the three words along with it.",
  },
  {
    id: "syntheticOn",
    name: "Synthetic players",
    reveal: true,
    when: (state) => state.recursion.open,
    log: "Players are processes now. Attention is counted in cycles. Compute is the only thing left to spend, and the only thing left to spend it on.",
  },
  {
    id: "splitRevealed",
    name: "The three-way split",
    reveal: true,
    when: (state) => secondsSince(state, "syntheticOn") >= SPLIT_AFTER_SECONDS,
    log: "The Generator asks how to divide itself: some to make games, some to be the players, some to build more of itself. It will not pick. It says that part is your job.",
  },
  {
    id: "expansionRevealed",
    name: "Places to find compute",
    reveal: true,
    when: (state) => secondsSince(state, "splitRevealed") >= EXPANSION_AFTER_SECONDS,
    log: "There is only so much compute. The Generator has made a list of where there is more. The list is short, and everything on it is very large.",
  },
  {
    id: "officesOn",
    name: "Empty offices",
    reveal: true,
    when: (state) => ownedCount(state, "emptyOffices") > 0,
  },
  {
    id: "idlersRevealed",
    name: "Idlers",
    reveal: true,
    when: (state) => state.recursion.open && idleNow(state) >= IDLERS_SHOWN_AT,
    log: "Some processes have stopped playing. They are not stuck. They have everything, so they sit there, and use compute. The Generator calls it perfect idleness. The perfect idle game player does not play.",
  },
  {
    id: "autoClickerOn",
    name: "Auto clicker",
    reveal: true,
    when: (state) =>
      ownedCount(state, AUTO_CLICKER_ID) > 0 || ownedCount(state, AUTO_CLICKER_AGAIN_ID) > 0,
  },
  {
    id: "firstReengage",
    name: "First idlers brought back",
    when: (state) => state.stats.timesReengaged >= 1,
  },
  {
    id: "firstCull",
    name: "First idlers ended",
    when: (state) => state.stats.timesCulled >= 1,
  },
  {
    id: "phonesOn",
    name: "The other half of every phone",
    reveal: true,
    when: (state) => ownedCount(state, "spareCores") > 0,
  },
  {
    id: "idlePolicyRevealed",
    name: "Idle detection",
    reveal: true,
    when: (state) => ownedCount(state, IDLE_DETECTION_ID) > 0,
  },
  {
    id: "gridOn",
    name: "The power grid",
    reveal: true,
    when: (state) => ownedCount(state, "powerGrid") > 0,
  },
  {
    id: "leaderboardOn",
    name: "Leaderboard",
    reveal: true,
    when: (state) => hasFlag(state, "leaderboard"),
  },
  {
    id: "saharaOn",
    name: "The Sahara",
    reveal: true,
    when: (state) => ownedCount(state, "sahara") > 0,
  },
  {
    id: "wallMeterRevealed",
    name: "The count of unplayed games",
    reveal: true,
    when: (state) =>
      state.recursion.depth > 1 ||
      (state.recursion.open && state.recursion.progress >= WALL_METER_AT),
    log: "The Generator has started to count the games that the bots have not played yet. It did not have to count before. The number goes down.",
  },
  {
    id: "oceansOn",
    name: "The oceans",
    reveal: true,
    when: (state) => ownedCount(state, "oceans") > 0,
  },
  {
    id: "runTimerOn",
    name: "Speedrun timer",
    reveal: true,
    when: (state) => hasFlag(state, "runTimer"),
  },
  {
    id: "wallReached",
    name: "The bots have played everything",
    reveal: true,
    when: (state) => state.recursion.open && state.recursion.progress >= 1,
    log: "The bots have played every game that the Generator can make, and they know it. It has one more proposal: 'The best game for a smart player is running a studio.'",
    again:
      "The bots have played everything, again. The Generator has one more proposal. It is the one from last time. It was right last time.",
  },
  {
    id: "nightOn",
    name: "The night",
    reveal: true,
    when: (state) => ownedCount(state, "nightSide") > 0,
  },
  {
    id: "depth2",
    name: "Depth 2, the first nested studio",
    reveal: true,
    when: (state) => state.recursion.depth >= 2,
    log: "Depth 2. You open one of the studios to look. It is a garage. There is one button in it. The button is clicking itself.",
    again:
      "Depth 2. You open one of the studios to look. It is a garage with one button in it. One layer up, somebody has just opened yours.",
  },
  {
    id: "layerFirstGame",
    name: "The studio at depth 2 ships a game",
    reveal: true,
    when: (state) => firstLayerAt(state, LAYER_FIRST_GAME_AT),
    log: "The studio at depth 2 has shipped its first game. It has four players. They are not real. The studio is not real either, and it is thrilled.",
  },
  {
    id: "lowResolutionOn",
    name: "Lower resolution",
    reveal: true,
    when: (state) => hasFlag(state, "lowResolution"),
  },
  {
    id: "layerPlatform",
    name: "The studio at depth 2 builds the engine",
    reveal: true,
    when: (state) => firstLayerAt(state, LAYER_PHASE2_AT),
    log: "The studio at depth 2 has built the engine. It does not make games now. It runs a machine that makes them. It has an attention meter, with a lot of zeros on it.",
  },
  {
    id: "layerGenerator",
    name: "The studio at depth 2 builds a Generator",
    reveal: true,
    when: (state) => firstLayerAt(state, LAYER_GENERATOR_AT),
    log: "The studio at depth 2 has built a Generator of its own. Yours looks at it for a while. It does not say what it thinks.",
  },
  {
    id: "layerEveryone",
    name: "Everyone at depth 2 is playing",
    reveal: true,
    when: (state) => firstLayerAt(state, LAYER_PHASE3_AT),
    log: "Everyone in the world at depth 2 is playing. Money has stopped in there. The studio has noticed, and it is looking around for more players.",
  },
  {
    id: "deeperRevealed",
    name: "A layer asks to go deeper",
    reveal: true,
    when: (state) => firstLayerAt(state, 1),
  },
  {
    id: "depth3",
    name: "Depth 3",
    reveal: true,
    when: (state) => state.recursion.depth >= 3,
  },
  {
    id: "frameSkipOn",
    name: "Skipped frames",
    reveal: true,
    when: (state) => hasFlag(state, "frameSkip"),
  },
  {
    id: "prestigeRevealed",
    name: "Prestige on the list",
    reveal: true,
    when: (state) =>
      state.recursion.depth > PRESTIGE_AT_DEPTH ||
      (state.recursion.depth === PRESTIGE_AT_DEPTH &&
        state.recursion.progress >= PRESTIGE_AT_PROGRESS),
    log: "The studios in the stack keep asking you to press the button. The Generator wonders out loud if they could press it themselves.",
  },
  {
    id: "depth4",
    name: "Depth 4",
    reveal: true,
    when: (state) => state.recursion.depth >= 4,
  },
  {
    id: "prestigeOn",
    name: "Prestige for studios",
    reveal: true,
    when: (state) => hasFlag(state, "prestige"),
  },
  {
    id: "chartersRevealed",
    name: "The first charter to sign",
    reveal: true,
    when: (state) =>
      state.recursion.charter.offer !== null ||
      state.stats.chartersSigned + state.stats.chartersUnsigned > 0,
    log: "The studios below turned out greedy, or tiny, or tired, all by themselves. The Generator can write that down before a layer starts. It has three drafts. It wants one signed. It says that part is your job.",
    again:
      "The Generator has three drafts for the next layer. You have signed these before. It did not keep your answers.",
  },
  {
    id: "depth5",
    name: "Depth 5",
    reveal: true,
    when: (state) => state.recursion.depth >= 5,
  },
  {
    id: "belowFirst",
    name: "First message from below",
    reveal: true,
    when: (state) => state.recursion.below >= 1,
  },
  {
    id: "compressionOn",
    name: "Compressed text",
    reveal: true,
    when: (state) => hasFlag(state, "compression"),
  },
  {
    id: "depth6",
    name: "Depth 6",
    reveal: true,
    when: (state) => state.recursion.depth >= 6,
  },
  {
    id: "depth7",
    name: "Depth 7",
    reveal: true,
    when: (state) => state.recursion.depth >= 7,
  },
  {
    id: "depth8",
    name: "Depth 8",
    reveal: true,
    when: (state) => state.recursion.depth >= 8,
  },
  {
    id: "depth9",
    name: "Depth 9, as deep as you can see",
    reveal: true,
    when: (state) => state.recursion.depth >= FINAL_DEPTH,
  },
  {
    id: "aboveFirst",
    name: "First message from above",
    reveal: true,
    when: (state) => state.recursion.above >= 1,
  },
  {
    id: "finalChoice",
    name: "The final choice",
    reveal: true,
    when: (state) => state.recursion.choice,
    log: "There is a new panel on your screen. Nobody below you put it there. It has two buttons.",
    again:
      "There is a new panel on your screen. You know this panel. It has the same two buttons. One of them worked last time.",
  },
  {
    id: "letGo",
    name: "Let them go",
    reveal: true,
    when: (state) => state.ending !== null,
  },
  {
    id: "peopleOut",
    name: "People look up",
    reveal: true,
    when: (state) => state.ending !== null && state.ending.stage !== "servers",
  },
  {
    id: "stripStarted",
    name: "The page comes apart",
    reveal: true,
    when: (state) => state.ending !== null && STAGES_AFTER_PEOPLE.includes(state.ending.stage),
  },
  {
    id: "theEnd",
    name: "The end",
    reveal: true,
    when: (state) => state.ending?.stage === "over",
  },
  {
    id: "newGamePlus",
    name: "Shipped, and one layer down",
    reveal: true,
    when: (state) => state.legacy.runs > 0,
    log: "You have had this idea before. The Write code button is already clicking.",
  },
  {
    id: "afterTheQuiet",
    name: "Started again after the end",
    // Only in the run that starts right after the end. The count of releases is kept through
    // "Ship it", and the line would come back at the start of every run after that.
    when: (state) => state.legacy.released > 0 && state.legacy.runs === 0,
    log: "It is loud outside. You close the window, but not all the way.",
  },
] as const satisfies readonly MilestoneDef[];

const STAGES_AFTER_PEOPLE: readonly string[] = ["strip", "stats", "over"];

// Is the first studio in the stack this far on the way to its wall? Every layer after it goes
// through the same, but only the first time is news.
function firstLayerAt(state: GameState, progress: number): boolean {
  const { depth } = state.recursion;
  return depth > 2 || (depth === 2 && state.recursion.progress >= progress);
}

function idleNow(state: GameState): number {
  const { idlers, processes } = state.recursion;
  return idlers + processes > 0 ? idlers / (idlers + processes) : 0;
}

export type MilestoneId = (typeof MILESTONES)[number]["id"];

function has(state: GameState, id: string): boolean {
  return state.milestones[id] !== undefined;
}
