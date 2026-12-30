import { ONE_OFFS, REPEATABLES } from "./content";
import { LEGACY_RUNS_COUNTED, LEGACY_SPEED_PER_RUN } from "./content/legacy";
import { coveredSalary } from "./keepsakes";
import { type GameState, ownedCount } from "./state";

// Rates and multipliers worked out from what the player owns. They are never saved, so changing a
// number in a content table also changes games that are already in progress. What also depends on
// crunch, greed, goodwill, and so on is in rates.ts.
//
// Purchase effects run in table order, and the order must not matter. So an effect may only add to a
// field with "Per" in its name, and may only multiply a field that ends in "Mult".
export interface Derived {
  codePerClick: number;
  // The share of one second of the studio's code that each click adds.
  codeSharePerClick: number;
  // From scripts. The staff ones below stop when salaries are not paid.
  codePerSecond: number;
  hypePerSecond: number;
  staffCodePerSecond: number;
  staffIdeasPerSecond: number;
  staffHypePerSecond: number;
  staffFixesPerSecond: number;
  salaryPerSecond: number;
  // Added to the stars of every game.
  starsPerGame: number;
  // Added to the point that goodwill drifts toward.
  goodwillPerResearch: number;
  codeMult: number;
  ideasMult: number;
  hypeMult: number;
  bugMult: number;
  playersMult: number;
  churnMult: number;
  cashMult: number;
  gameCostMult: number;
  updateCostMult: number;
  greedToleranceMult: number;
  quitMult: number;
  // From here on, phase 2. From the Generator.
  generatorCodePerSecond: number;
  computePerSecond: number;
  // The share of what other studios sell in the player's store.
  storeCutPerSale: number;
  // How much pull each line in the portfolio gives.
  factoryMult: number;
  // How fast games in the portfolio get old.
  fadeMult: number;
  // How much the engine learns from each line.
  engineMult: number;
  dataMult: number;
  computeMult: number;
  // How much design work the designers get out of their ideas.
  designMult: number;
  // The design work that the Generator does for each line of code, whoever wrote the line.
  generatorDesignPerLine: number;
  generatorDesignMult: number;
  // From here on, phase 3. From the places where the Generator finds more compute.
  expansionMult: number;
  // What each layer of the stack costs to run, next to what it would without research.
  overheadMult: number;
  // How fast the bots get bored.
  boredomMult: number;
  // What a bot that plays is worth.
  engagementMult: number;
  // Clicks that the page makes by itself, on top of what earlier runs left. See autoClickRate().
  autoClicksPerSecond: number;
}

const PURCHASES = [...ONE_OFFS, ...REPEATABLES];

// How much faster everything is made after the game was shipped, as a multiplier.
export function legacySpeed(state: GameState): number {
  return 1 + LEGACY_SPEED_PER_RUN * Math.min(LEGACY_RUNS_COUNTED, state.legacy.runs);
}

export function derive(state: GameState): Derived {
  const derived: Derived = {
    codePerClick: 1,
    codeSharePerClick: 0,
    codePerSecond: 0,
    hypePerSecond: 0,
    staffCodePerSecond: 0,
    staffIdeasPerSecond: 0,
    staffHypePerSecond: 0,
    staffFixesPerSecond: 0,
    salaryPerSecond: 0,
    starsPerGame: 0,
    goodwillPerResearch: 0,
    codeMult: 1,
    ideasMult: 1,
    hypeMult: 1,
    bugMult: 1,
    playersMult: 1,
    churnMult: 1,
    cashMult: 1,
    gameCostMult: 1,
    updateCostMult: 1,
    greedToleranceMult: 1,
    quitMult: 1,
    generatorCodePerSecond: 0,
    computePerSecond: 0,
    storeCutPerSale: 0,
    factoryMult: 1,
    fadeMult: 1,
    engineMult: 1,
    dataMult: 1,
    computeMult: 1,
    designMult: 1,
    generatorDesignPerLine: 0,
    generatorDesignMult: 1,
    expansionMult: 1,
    overheadMult: 1,
    boredomMult: 1,
    engagementMult: 1,
    autoClicksPerSecond: 0,
  };
  for (const def of PURCHASES) {
    const count = ownedCount(state, def.id);
    if (count > 0) {
      def.effect?.(derived, count);
    }
  }
  // Not an effect of anything that is owned: for a while, the two who came along are paid from
  // above.
  derived.salaryPerSecond = Math.max(0, derived.salaryPerSecond - coveredSalary(state));
  // A game that was shipped before runs faster all the way through. The rest of what is left of
  // earlier runs is in endings.ts.
  const speed = legacySpeed(state);
  if (speed !== 1) {
    derived.codeMult *= speed;
    derived.cashMult *= speed;
    derived.ideasMult *= speed;
    derived.dataMult *= speed;
    derived.computeMult *= speed;
    derived.expansionMult *= speed;
  }
  return derived;
}
