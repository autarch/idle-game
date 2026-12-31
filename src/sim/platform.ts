import {
  DESIGN_PER_LINE,
  DESIGN_PULL_MAX,
  DESIGN_PULL_MIN,
  DESIGN_SHARPNESS,
  DESIGN_STARS,
} from "./content/design";
import {
  CEILING_SHARPNESS,
  CROWD_PULL_PER_SECOND,
  DATA_EXPONENT,
  DATA_PER_PLAYER,
  ENGINE_EXPONENT,
  ENGINE_LINES,
  HUMANS,
  LINES_PER_GAME,
  RIVAL_CASH_PER_PLAYER,
  STOCK_PER_LINE,
} from "./content/factory";
import { PLAYERS_PER_SECOND } from "./content/games";
import {
  LAYOFF_COMPUTE_MULT,
  LAYOFF_DATA_MULT,
  LAYOFFS,
  type LayoffDef,
} from "./content/generator";
import { STAFF_IDS, type StaffId, THEME_IDS, type ThemeId } from "./content/ids";
import {
  GEM_PACK_INCOME_SECONDS,
  GEM_PACK_MIN_CASH,
  type GemItemDef,
} from "./content/platformDarkPatterns";
import {
  HARDWARE_EXPONENT,
  HARDWARE_FLOOR,
  QUIET_DATA_PER_SECOND,
  RECURSION_COMPUTE,
} from "./content/recursion";
import {
  BOUGHT_PLAYERS_KEPT,
  CLONE_INCOME_SECONDS,
  HIT_PULL,
  RIVAL_HARM,
  RIVAL_PRICE_SECONDS,
  RIVAL_STYLES,
  type RivalStyle,
} from "./content/rivals";
import { DESIGNER_IDEAS_PER_SECOND, PROGRAMMER_LINES_PER_SECOND } from "./content/staff";
import {
  FLOOD_EXPONENT,
  FLOOD_HARM,
  FORECAST_SECONDS,
  FORECAST_STEP_SECONDS,
  SLOW_WAVE_SIZE,
  THEME_PROMPTS,
  THEMES,
  WAVE_SIZE,
} from "./content/themes";
import { type Derived, derive } from "./derived";
import {
  autoClickLines,
  boostMult,
  codeParts,
  codeRate,
  designerIdeaRate,
  factoryRuns,
  gateReach,
  ideaParts,
  incomeRate,
  jobShare,
  portfolioPlayers,
  ratingParts,
  ratingPlayersMult,
  referenceIncome,
  storeRate,
  studioChurn,
  studioHealth,
  studioPlayersMult,
  totalPlayers,
} from "./rates";
import {
  type AutomationId,
  type GameState,
  hasFlag,
  type OpenEvent,
  ownedCount,
  type Rival,
  reached,
} from "./state";
import { fill } from "./text";

// The UI looks for it here, next to the rest of the factory.
export { fadeRate } from "./rates";

// The formulas of phase 2. They work like the ones in rates.ts: the systems and the UI both use
// them, and derive(state) can be passed in if you need several.

const TURN = 2 * Math.PI;

// 1 is normal. It only depends on the time, so the future is as easy to work out as the present.
export function themeDemand(state: GameState, theme: ThemeId, at = state.time): number {
  const { period, phase, slowPeriod, slowPhase } = state.waves[theme];
  return (
    1 +
    WAVE_SIZE * Math.sin(TURN * (at / period + phase)) +
    SLOW_WAVE_SIZE * Math.sin(TURN * (at / slowPeriod + slowPhase))
  );
}

// How much of the demand is left when the player has flooded the theme, from 1 down.
export function floodMult(state: GameState, theme: ThemeId): number {
  return 1 - FLOOD_HARM * state.portfolio.themes[theme].flood ** FLOOD_EXPONENT;
}

export const openRivals = (state: GameState): Rival[] =>
  state.rivals.filter(({ status }) => status === "open");

// How much of the demand the rivals in this theme leave for the player, from 1 down.
export function rivalMult(state: GameState, theme: ThemeId): number {
  const own = state.portfolio.themes[theme].players;
  let mult = 1;
  for (const rival of state.rivals) {
    if (rival.status === "open" && rival.theme === theme) {
      const pull = rival.players * (rival.hit === null ? 1 : HIT_PULL);
      mult *= 1 - (RIVAL_HARM * pull) / (pull + own + 1);
    }
  }
  return mult;
}

// What a game in this theme is worth to the player right now, next to a normal one. This is the
// number to chase.
export function themeAppeal(state: GameState, theme: ThemeId): number {
  return themeDemand(state, theme) * floodMult(state, theme) * rivalMult(state, theme);
}

export interface ForecastPoint {
  // Seconds from now.
  in: number;
  demand: number;
}

// Demand from now on, before flooding. Empty until the player has market research.
export function themeForecast(state: GameState, theme: ThemeId): ForecastPoint[] {
  if (ownedCount(state, "marketResearch") === 0) {
    return [];
  }
  const points: ForecastPoint[] = [];
  for (let ahead = 0; ahead <= FORECAST_SECONDS; ahead += FORECAST_STEP_SECONDS) {
    points.push({ in: ahead, demand: themeDemand(state, theme, state.time + ahead) });
  }
  return points;
}

export const targetedThemes = (state: GameState): ThemeId[] =>
  THEME_IDS.filter((id) => state.portfolio.themes[id].target);

// How much better the engine makes each new game.
export function engineQuality(state: GameState): number {
  return (1 + state.portfolio.engine / ENGINE_LINES) ** ENGINE_EXPONENT;
}

// The studio's own code goes straight into the factory, so there is no pile of it to look at.
export const codeIsWork = (state: GameState): boolean => state.phase >= 2 && factoryRuns(state);

// From here on, design. The ideas that the designers have are the design of what the factory ships.
// The more of it there is for each line of code, the better the games, with less and less gained
// from each bit more.

// Design work per second, from the designers and from the Generator, once it has learned how.
export interface DesignParts {
  // What the designers have in ideas each second, and what research makes of that.
  designers: number;
  research: number;
  // The Generator does a fixed amount for each line that is written.
  generator: number;
}

export function designParts(state: GameState, derived = derive(state)): DesignParts {
  return {
    designers: designerIdeaRate(state, derived),
    research: derived.designMult,
    generator:
      codeRate(state, derived) * derived.generatorDesignPerLine * derived.generatorDesignMult,
  };
}

export function designRate(state: GameState, derived = derive(state)): number {
  const { designers, research, generator } = designParts(state, derived);
  return designers * research + generator;
}

// The design work per second that the code being written asks for.
export function designNeed(state: GameState, derived = derive(state)): number {
  return codeRate(state, derived) * DESIGN_PER_LINE;
}

// How much of that need is met. 1 is a normal game. It is 1 when nothing is being written.
const coverageOf = (design: number, need: number): number =>
  need > 0 ? design / need : design > 0 ? Infinity : 1;

export function designCoverage(state: GameState, derived = derive(state)): number {
  return coverageOf(designRate(state, derived), designNeed(state, derived));
}

export interface DesignEffects {
  // What each line of new games is worth, next to a normal one.
  pullMult: number;
  // Added to the stars of the portfolio. It is below 0 with too little design.
  stars: number;
}

const NO_DESIGN_EFFECTS: DesignEffects = { pullMult: 1, stars: 0 };

// What a coverage does to the games. This is the whole curve, for the UI to draw if it wants to.
export function designEffects(coverage: number): DesignEffects {
  // From 0 with no design up to 1 with all the design a game can use. It is a half at a coverage
  // of 1, so that a normal game stays a normal game.
  const reach = 1 - 1 / (Math.max(0, coverage) ** DESIGN_SHARPNESS + 1);
  return {
    pullMult: DESIGN_PULL_MIN + (DESIGN_PULL_MAX - DESIGN_PULL_MIN) * reach,
    stars: DESIGN_STARS * (2 * reach - 1),
  };
}

// What design does to the studio's games right now. Nothing, until the factory runs.
export function designNow(state: GameState, derived = derive(state)): DesignEffects {
  return codeIsWork(state) ? designEffects(designCoverage(state, derived)) : NO_DESIGN_EFFECTS;
}

// Everything the screen needs to show design work, and what more of it would do.
export interface DesignInfo {
  // False until the factory runs. Then design does nothing, and the rest is what it would do.
  counts: boolean;
  // Design work per second, and where it comes from.
  rate: number;
  fromDesigners: number;
  fromGenerator: number;
  // What the code being written asks for, per second.
  needed: number;
  coverage: number;
  effects: DesignEffects;
  // How much more the factory would make with one more designer, and with one more programmer, as
  // a share: 0.01 is 1% more. It counts the lines and how good they are, and not the stars.
  gainPerDesigner: number;
  gainPerProgrammer: number;
  // The stars that one more of each would add. A programmer takes some away, since there is more
  // code to design for.
  starsPerDesigner: number;
  starsPerProgrammer: number;
}

export function designInfo(state: GameState, derived: Derived = derive(state)): DesignInfo {
  const parts = designParts(state, derived);
  const code = codeParts(state, derived);
  const ideas = ideaParts(state, derived);
  const lines = codeRate(state, derived);
  const rate = designRate(state, derived);
  const effects = designEffects(coverageOf(rate, lines * DESIGN_PER_LINE));
  // What one more person would add, with the research, the crunch, and the pay of right now.
  const moreDesign =
    DESIGNER_IDEAS_PER_SECOND * ideas.research * ideas.paid * ideas.crunch * parts.research;
  const moreLines =
    PROGRAMMER_LINES_PER_SECOND *
    state.staffPaidShare *
    code.research *
    code.crunch *
    (code.boosts * code.studios);
  const generatorPerLine = derived.generatorDesignPerLine * derived.generatorDesignMult;
  const withDesigner = designEffects(coverageOf(rate + moreDesign, lines * DESIGN_PER_LINE));
  const withProgrammer = designEffects(
    coverageOf(rate + moreLines * generatorPerLine, (lines + moreLines) * DESIGN_PER_LINE),
  );
  const made = lines * effects.pullMult;
  return {
    counts: codeIsWork(state),
    rate,
    fromDesigners: parts.designers * parts.research,
    fromGenerator: parts.generator,
    needed: lines * DESIGN_PER_LINE,
    coverage: coverageOf(rate, lines * DESIGN_PER_LINE),
    effects,
    gainPerDesigner: effects.pullMult > 0 ? withDesigner.pullMult / effects.pullMult - 1 : 0,
    gainPerProgrammer: made > 0 ? ((lines + moreLines) * withProgrammer.pullMult) / made - 1 : 0,
    starsPerDesigner: withDesigner.stars - effects.stars,
    starsPerProgrammer: withProgrammer.stars - effects.stars,
  };
}

// The pull that one line of work on new games adds.
export function pullPerLine(state: GameState, derived = derive(state)): number {
  return (
    STOCK_PER_LINE * derived.factoryMult * engineQuality(state) * designNow(state, derived).pullMult
  );
}

// New games per second.
export function releaseRate(state: GameState, derived = derive(state)): number {
  const lines = codeRate(state, derived) + autoClickLines(state, derived);
  return (lines * jobShare(state, "newGames")) / LINES_PER_GAME;
}

// Every game the studio ever shipped, by hand and by machine.
export function gamesShippedTotal(state: GameState): number {
  const { themes } = state.portfolio;
  const byMachine = THEME_IDS.reduce((sum, id) => sum + themes[id].shipped, 0);
  // Rounded once at the end, since a small batch is less than one game for each theme. The small
  // number is there because six sixths of a game can add up to a little less than one.
  return state.stats.gamesShipped + Math.floor(byMachine + 1e-6);
}

// Every update the studio ever shipped. In phase 2 that is the work of live ops, counted in games.
export function updatesShippedTotal(state: GameState): number {
  return state.stats.updatesShipped + Math.floor(state.portfolio.updates + 1e-6);
}

// How many players each theme is heading for. There are only so many people, so when all the themes
// together ask for more than that, each gets less.
export function settledPlayers(state: GameState, derived = derive(state)): Record<ThemeId, number> {
  const perPull =
    (PLAYERS_PER_SECOND *
      ratingPlayersMult(state.portfolio.rating) *
      studioPlayersMult(state, derived)) /
    studioChurn(state, derived);
  const settled = {} as Record<ThemeId, number>;
  let wanted = 0;
  // The games of bought studios hold their own players. Research and hype did not bring those,
  // so they do not count twice, and the stars, the greed, the bugs, and the name of the studio do.
  const health = studioHealth(state, derived);
  for (const id of THEME_IDS) {
    const own = perPull * state.portfolio.themes[id].stock;
    settled[id] = (own + boughtPlayers(state, id) * health) * themeAppeal(state, id);
    wanted += settled[id];
  }
  const share = wanted / HUMANS;
  const room = (1 + share ** CEILING_SHARPNESS) ** (-1 / CEILING_SHARPNESS);
  // A gate that is not built holds them all below its level, however much the games could pull.
  // The old games of the garage have a few of the players, and those count too.
  const reach = Math.max(0, gateReach(state) - (totalPlayers(state) - portfolioPlayers(state)));
  const held = Math.min(1, reach / (wanted * room || 1));
  for (const id of THEME_IDS) {
    settled[id] *= room * held;
  }
  return settled;
}

// The share of the way to settledPlayers() that players move each second.
export function settleRate(state: GameState, derived = derive(state)): number {
  return studioChurn(state, derived) + (CROWD_PULL_PER_SECOND * portfolioPlayers(state)) / HUMANS;
}

// The stars that the portfolio is heading for. Design only counts here, since the games from the
// garage were designed when they shipped.
export function portfolioRatingTarget(state: GameState, derived = derive(state)): number {
  const { base, research, greed, bugs, goodwill } = ratingParts(state, derived);
  const design = designNow(state, derived).stars;
  return Math.min(5, Math.max(1, base + research + greed + bugs + goodwill + design));
}

// How well the studio's games fit what people want right now. 1 is normal. It moves data, so that a
// player who follows the trends also learns faster, and not only sells more. It goes by the games
// and not by the players, since players find the hot themes by themselves and would hide the
// difference.
export function trendMult(state: GameState): number {
  const { themes } = state.portfolio;
  const stock = THEME_IDS.reduce((sum, id) => sum + themes[id].stock, 0);
  if (stock <= 0) {
    return 1;
  }
  const wanted = (id: ThemeId) => themeDemand(state, id) * floodMult(state, id);
  return THEME_IDS.reduce((sum, id) => sum + themes[id].stock * wanted(id), 0) / stock;
}

// What feeds into data. The first is what the players give, and the rest multiply it.
export interface DataParts {
  players: number;
  // Research, and what the Generator has learned in its training runs.
  research: number;
  layoffs: number;
  trend: number;
}

export function dataParts(state: GameState, derived = derive(state)): DataParts {
  return {
    players: DATA_PER_PLAYER * totalPlayers(state) ** DATA_EXPONENT,
    research: derived.dataMult,
    layoffs: LAYOFF_DATA_MULT ** Object.keys(state.laidOff).length,
    trend: trendMult(state),
  };
}

// The data that comes in whatever the players do, or 0. Everyone is playing and the Generator
// watches all of them, with analytics or without.
export const quietData = (state: GameState): number =>
  state.phase === 3 ? QUIET_DATA_PER_SECOND : 0;

export function dataRate(state: GameState, derived = derive(state)): number {
  // The bots are made of everything there is to know about people. After that there is nothing new.
  if (state.recursion.open) {
    return 0;
  }
  const { players, research, layoffs, trend } = dataParts(state, derived);
  const rate = ownedCount(state, "analytics") === 0 ? 0 : players * research * layoffs * trend;
  return Math.max(rate, quietData(state));
}

// What feeds into the compute that the hardware of phase 2 makes.
export interface HardwareParts {
  machines: number;
  // Research, training runs, and cooling.
  research: number;
  layoffs: number;
  boosts: number;
}

export function hardwareParts(state: GameState, derived = derive(state)): HardwareParts {
  return {
    machines: derived.computePerSecond,
    research: derived.computeMult,
    layoffs: LAYOFF_COMPUTE_MULT ** Object.keys(state.laidOff).length,
    boosts: boostMult(state, "compute"),
  };
}

// What the hardware of phase 2 makes.
export function hardwareRate(state: GameState, derived = derive(state)): number {
  const { machines, research, layoffs, boosts } = hardwareParts(state, derived);
  return machines * research * layoffs * boosts;
}

// What the Generator makes of the hardware once there are bots. It builds all of it again, which
// brings what different players had closer together, and then it adds the places it found.
export interface RebuildParts {
  // What the hardware makes, or the least that it counts as.
  counted: number;
  // What the Generator makes of that.
  rebuilt: number;
  places: number;
}

export function rebuildParts(state: GameState, derived = derive(state)): RebuildParts {
  const counted = Math.max(hardwareRate(state, derived), HARDWARE_FLOOR);
  const rebuilt = RECURSION_COMPUTE * (counted / RECURSION_COMPUTE) ** HARDWARE_EXPONENT;
  return { counted, rebuilt, places: derived.expansionMult };
}

// All the compute there is each second. In phase 3 this is what the three sliders share out.
export function computeRate(state: GameState, derived = derive(state)): number {
  if (!state.recursion.open) {
    return hardwareRate(state, derived);
  }
  if (state.ending !== null) {
    return 0;
  }
  const { rebuilt, places } = rebuildParts(state, derived);
  return rebuilt * places;
}

// From the games and the store, before salaries.
export function platformIncome(state: GameState, derived = derive(state)): number {
  return incomeRate(state, derived) + storeRate(state, derived);
}

// Each chore needs its research. After that the player can switch it off and on.
export const AUTOMATION_RESEARCH: Readonly<Record<AutomationId, string>> = {
  greed: "abTesting",
  hiring: "hrDepartment",
  purchasing: "procurement",
  training: "autoTraining",
};

export function automationUnlocked(state: GameState, id: AutomationId): boolean {
  return ownedCount(state, AUTOMATION_RESEARCH[id]) > 0;
}

// Playtests put the switch on the screen. It does something once HR does the hiring.
export const hiringFocusUnlocked = (state: GameState): boolean =>
  reached(state, "hiringFocusRevealed");

export function automationOn(state: GameState, id: AutomationId): boolean {
  return automationUnlocked(state, id) && state.automation[id];
}

export function rivalStyle(rival: Rival): RivalStyle {
  return RIVAL_STYLES.find(({ id }) => id === rival.style) ?? (RIVAL_STYLES[0] as RivalStyle);
}

export function rivalPrice(rival: Rival): number {
  return Math.ceil(rival.players * RIVAL_CASH_PER_PLAYER * RIVAL_PRICE_SECONDS);
}

// The players that the games of bought studios hold in this theme, in a plain studio.
export function boughtPlayers(state: GameState, theme: ThemeId): number {
  let players = 0;
  for (const rival of state.rivals) {
    if (rival.status === "bought" && rival.theme === theme) {
      players += rival.held;
    }
  }
  return players;
}

// The players who come over when this rival is bought. Their games come with them, and the people
// who made those games keep them going, so the players stay (rival.held, settledPlayers). Without
// the games they have nothing to stay for, and they are gone within a minute or two.
//
// This must not depend on how the studio is doing at the moment of the buy. It once did: the
// games were sized to hold these players in the studio as it was, so a studio that let its bugs
// pile up for a minute first got twice the games, for good.
export function rivalBuy(state: GameState, rival: Rival): number {
  // Each rival can grow to all the people the player does not have, so three of them can add up
  // to more people than there are.
  const free = Math.max(0, HUMANS - totalPlayers(state));
  return Math.min(rival.players * BOUGHT_PLAYERS_KEPT, free);
}

export function cloneCost(state: GameState, derived = derive(state)): number {
  return Math.ceil(referenceIncome(state, derived) * CLONE_INCOME_SECONDS);
}

// The cash that a choice costs, or 0 if it is free. Like every price that is counted in seconds of
// income, it goes by referenceIncome(), which does not move with the greed slider.
export function secondsOfIncome(state: GameState, seconds = 0, derived = derive(state)): number {
  return Math.ceil(referenceIncome(state, derived) * seconds);
}

export function eventSecondsLeft(state: GameState, event: OpenEvent): number {
  return Math.max(0, event.answerBy - state.time);
}

export function layoffFor(id: StaffId): LayoffDef | undefined {
  return LAYOFFS.find((layoff) => layoff.id === id);
}

export function canLayOff(state: GameState, id: StaffId): boolean {
  const layoff = layoffFor(id);
  return (
    state.phase === 2 &&
    STAFF_IDS.includes(id) &&
    layoff !== undefined &&
    ownedCount(state, layoff.after) > 0 &&
    state.laidOff[id] === undefined
  );
}

export function gemPackPrice(state: GameState, derived = derive(state)): number {
  return Math.max(
    GEM_PACK_MIN_CASH,
    Math.ceil(referenceIncome(state, derived) * GEM_PACK_INCOME_SECONDS),
  );
}

export function canBuyGemItem(state: GameState, item: GemItemDef): boolean {
  return (
    hasFlag(state, "gemShop") &&
    state.phase === 2 &&
    state.loot.gems >= item.gems &&
    // There is nothing to fill for a player who has no energy bar.
    (item.gives.energy === undefined || hasFlag(state, "energy"))
  );
}

// The prompt that the Generator makes the games of a theme from. Nothing without the flag.
export function themePrompt(state: GameState, id: ThemeId): string | undefined {
  if (!hasFlag(state, "prompts")) {
    return undefined;
  }
  // No random draw: which one it is follows from the theme and the training runs, so it changes
  // when the Generator does and not when the page is drawn.
  const index = THEME_IDS.indexOf(id) * 3 + ownedCount(state, "trainingRun");
  const prompt = THEME_PROMPTS[index % THEME_PROMPTS.length] ?? "";
  return fill(prompt, { noun: THEMES[id].noun });
}
