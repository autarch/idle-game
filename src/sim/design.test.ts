import { describe, expect, it } from "vitest";
import { phase2State, runFor } from "../../tests/helpers";
import { applyCommand, canApply } from "./commands";
import { HIRING_FOCUS_IDS, type HiringFocus } from "./content/automation";
import {
  DESIGN_PULL_MAX,
  DESIGN_PULL_MIN,
  DESIGN_STARS,
  GENERATOR_DESIGN_COVERAGE,
} from "./content/design";
import { THEME_IDS } from "./content/ids";
import { PLATFORM_RESEARCH } from "./content/platform";
import {
  designCoverage,
  designEffects,
  designInfo,
  designNow,
  designRate,
  portfolioRatingTarget,
  pullPerLine,
  themePrompt,
} from "./platform";
import { recommendedResearch } from "./purchases";
import { codeRate, ideaRate } from "./rates";
import { type GameState, ownedCount } from "./state";
import { MAX_STEP } from "./tick";

// A studio in phase 2 with the factory running, and as many programmers and designers as asked.
function studio(programmer: number, designer: number): GameState {
  const state = phase2State();
  for (const id of ["buildServer", "analytics", "productionBoard"]) {
    state.owned[id] = 1;
  }
  Object.assign(state.owned, { programmer, designer });
  state.resources.cash = 1e12;
  for (const id of THEME_IDS) {
    Object.assign(state.portfolio.themes[id], { stock: 1000, players: 20_000, flood: 1 / 6 });
  }
  return state;
}

describe("what design does", () => {
  it("leaves a game as it was when the design is just enough", () => {
    expect(designEffects(1).pullMult).toBeCloseTo(1);
    expect(designEffects(1).stars).toBeCloseTo(0);
  });

  it("makes games better with more of it, and less so each time", () => {
    const steps = [0, 0.5, 1, 1.5, 2, 3, 5, 10].map((coverage) => designEffects(coverage));
    for (let i = 1; i < steps.length; i++) {
      expect(steps[i]?.pullMult).toBeGreaterThan(steps[i - 1]?.pullMult ?? Infinity);
      expect(steps[i]?.stars).toBeGreaterThan(steps[i - 1]?.stars ?? Infinity);
    }
    const gain = (from: number) => designEffects(from + 1).pullMult - designEffects(from).pullMult;
    expect(gain(1)).toBeGreaterThan(gain(2) * 1.5);
    expect(gain(2)).toBeGreaterThan(gain(4) * 1.5);
  });

  it("stays between its limits", () => {
    expect(designEffects(0)).toEqual({ pullMult: DESIGN_PULL_MIN, stars: -DESIGN_STARS });
    const most = designEffects(1e9);
    expect(most.pullMult).toBeCloseTo(DESIGN_PULL_MAX);
    expect(most.stars).toBeCloseTo(DESIGN_STARS);
    expect(designEffects(Infinity).pullMult).toBeCloseTo(DESIGN_PULL_MAX);
  });
});

describe("designers and programmers", () => {
  it("does nothing until the factory runs", () => {
    const state = studio(40, 0);
    state.owned.buildServer = 0;
    expect(designNow(state)).toEqual({ pullMult: 1, stars: 0 });
    expect(designInfo(state).counts).toBe(false);
  });

  it("makes design work out of the ideas that designers have, and not the crowd's", () => {
    const state = studio(40, 20);
    expect(designRate(state)).toBeGreaterThan(0);
    expect(designRate(state)).toBeLessThan(ideaRate(state));
    const before = designRate(state);
    for (const id of THEME_IDS) {
      state.portfolio.themes[id].players *= 100;
    }
    expect(ideaRate(state)).toBeGreaterThan(before * 2);
    expect(designRate(state)).toBe(before);
  });

  it("gives better games and more stars with more designers", () => {
    const few = studio(40, 5);
    const many = studio(40, 40);
    expect(designCoverage(few)).toBeLessThan(1);
    expect(designCoverage(many)).toBeGreaterThan(1);
    expect(pullPerLine(many)).toBeGreaterThan(pullPerLine(few) * 1.3);
    expect(portfolioRatingTarget(many)).toBeGreaterThan(portfolioRatingTarget(few) + 0.2);
  });

  it("lets the stars sag when there is more code than design", () => {
    const state = studio(20, 10);
    const stars = portfolioRatingTarget(state);
    const pull = pullPerLine(state);
    state.owned.programmer = 120;
    expect(portfolioRatingTarget(state)).toBeLessThan(stars - 0.1);
    expect(pullPerLine(state)).toBeLessThan(pull);
    // More code is still more games. It is the games that are worse.
    expect(codeRate(state) * pullPerLine(state)).toBeGreaterThan(pull * 20 * 8);
  });

  it("is hurt by crunch, which costs ideas", () => {
    const state = studio(40, 20);
    const coverage = designCoverage(state);
    state.crunch = true;
    expect(designCoverage(state)).toBeLessThan(coverage);
  });

  it("says what one more of each would add, and gets it right", () => {
    const state = studio(60, 12);
    const info = designInfo(state);
    expect(info.counts).toBe(true);
    expect(info.rate).toBeCloseTo(designRate(state));
    expect(info.coverage).toBeCloseTo(info.rate / info.needed);
    expect(info.gainPerDesigner).toBeGreaterThan(0);
    expect(info.gainPerProgrammer).toBeGreaterThan(0);
    expect(info.starsPerDesigner).toBeGreaterThan(0);
    expect(info.starsPerProgrammer).toBeLessThan(0);

    const made = (each: GameState) => codeRate(each) * pullPerLine(each);
    const now = made(state);
    state.owned.designer = 13;
    expect(made(state) / now - 1).toBeCloseTo(info.gainPerDesigner, 8);
    state.owned.designer = 12;
    state.owned.programmer = 61;
    expect(made(state) / now - 1).toBeCloseTo(info.gainPerProgrammer, 8);
  });

  it("makes each of them the better hire some of the time", () => {
    const starved = designInfo(studio(100, 5));
    const flooded = designInfo(studio(10, 60));
    expect(starved.gainPerDesigner).toBeGreaterThan(starved.gainPerProgrammer);
    expect(flooded.gainPerProgrammer).toBeGreaterThan(flooded.gainPerDesigner);
  });
});

describe("research for design", () => {
  it("has ideas to pay for all through phase 2", () => {
    const withIdeas = PLATFORM_RESEARCH.map((def, index) => ({ def, index })).filter(
      ({ def }) => (def.cost.ideas ?? 0) > 0,
    );
    expect(withIdeas.length).toBeGreaterThanOrEqual(8);
    const share = (index: number) => index / PLATFORM_RESEARCH.length;
    // Some early, some in the middle, some late, and each costs more than the one before.
    expect(withIdeas.some(({ index }) => share(index) < 0.34)).toBe(true);
    expect(withIdeas.some(({ index }) => share(index) > 0.34 && share(index) < 0.67)).toBe(true);
    expect(withIdeas.some(({ index }) => share(index) > 0.67)).toBe(true);
    const costs = withIdeas.map(({ def }) => def.cost.ideas ?? 0);
    expect(costs).toEqual(costs.toSorted((a, b) => a - b));
  });

  it.each(["styleGuide", "playtests", "artDirection", "gameJam"])(
    "%s gets more design out of the same designers",
    (id) => {
      const state = studio(60, 20);
      const before = designRate(state);
      state.owned[id] = 1;
      expect(designRate(state)).toBeGreaterThan(before * 1.2);
    },
  );
});

describe("the Generator as designer", () => {
  it("covers the code however much there is, so the designers add little", () => {
    const state = studio(60, 5);
    expect(designCoverage(state)).toBeLessThan(1);
    state.owned.generatorDesign = 1;
    expect(designCoverage(state)).toBeGreaterThanOrEqual(GENERATOR_DESIGN_COVERAGE);
    const withDesigners = pullPerLine(state);
    state.owned.programmer = 600;
    expect(designCoverage(state)).toBeGreaterThanOrEqual(GENERATOR_DESIGN_COVERAGE);

    // The trade: the games are better than the designers made them, and the designers are worth
    // very little now. Letting them go costs a bit of quality, and their ideas.
    state.owned.programmer = 60;
    const ideas = ideaRate(state);
    state.owned.designer = 0;
    expect(pullPerLine(state)).toBeGreaterThan(withDesigners * 0.93);
    expect(pullPerLine(state)).toBeLessThan(withDesigners);
    expect(ideaRate(state)).toBeLessThan(ideas);
    expect(designInfo(state).fromGenerator).toBeCloseTo(designRate(state));
  });

  it("is a step up from a studio that kept up with its code", () => {
    const state = studio(60, 30);
    const before = pullPerLine(state);
    state.owned.generatorDesign = 1;
    expect(pullPerLine(state)).toBeGreaterThan(before * 1.1);
  });

  it("does twice the design with a prompt library, and shows its prompts", () => {
    const state = studio(60, 0);
    state.owned.generatorDesign = 1;
    const before = designRate(state);
    expect(themePrompt(state, "cats")).toBeUndefined();
    state.owned.promptLibrary = 1;
    state.flags.prompts = true;
    expect(designRate(state)).toBeCloseTo(before * 2);
    const prompts = THEME_IDS.map((id) => themePrompt(state, id));
    expect(prompts.every((prompt) => prompt !== undefined && !prompt.includes("{"))).toBe(true);
    expect(new Set(prompts).size).toBe(THEME_IDS.length);
    expect(themePrompt(state, "cats")).toContain("cats");
    // It changes with the Generator, and not from one look to the next.
    expect(themePrompt(state, "cats")).toBe(prompts[0]);
    state.owned.trainingRun = 1;
    expect(themePrompt(state, "cats")).not.toBe(prompts[0]);
  });
});

describe("hiring focus", () => {
  function hired(focus: HiringFocus): GameState {
    const state = studio(4, 4);
    Object.assign(state.owned, { hrDepartment: 1, marketer: 2, qa: 2 });
    // A lot of players, so that salaries are not what stops HR.
    for (const id of THEME_IDS) {
      state.portfolio.themes[id].players = 5e7;
    }
    applyCommand(state, { type: "setHiringFocus", focus });
    runFor(state, 600, MAX_STEP);
    return state;
  }

  it("needs playtests", () => {
    const state = studio(4, 4);
    state.owned.hrDepartment = 1;
    delete state.milestones.hiringFocusRevealed;
    expect(canApply(state, { type: "setHiringFocus", focus: "designers" })).toBe(false);
    state.milestones.hiringFocusRevealed = 0;
    expect(canApply(state, { type: "setHiringFocus", focus: "designers" })).toBe(true);
    expect(canApply(state, { type: "setHiringFocus", focus: "balanced" })).toBe(false);
    expect(canApply(state, { type: "setHiringFocus", focus: "astronauts" as HiringFocus })).toBe(
      false,
    );
  });

  it("makes HR hire more of what the player asked for", () => {
    const [programmers, balanced, designers] = HIRING_FOCUS_IDS.map(hired);
    const ratio = (state: GameState | undefined) =>
      state === undefined ? 0 : ownedCount(state, "designer") / ownedCount(state, "programmer");
    expect(ratio(programmers)).toBeLessThan(ratio(balanced) * 0.6);
    expect(ratio(designers)).toBeGreaterThan(ratio(balanced) * 1.6);
    // And that shows in the games.
    const coverage = (state: GameState | undefined) =>
      state === undefined ? 0 : designCoverage(state);
    expect(coverage(designers)).toBeGreaterThan(coverage(programmers) * 2);
  });
});

describe("recommended for you", () => {
  it("is nothing without the research", () => {
    expect(recommendedResearch(studio(4, 4))).toBeUndefined();
  });

  it("is something the player can buy, or the one they are closest to", () => {
    const state = studio(4, 4);
    state.flags.recommended = true;
    Object.assign(state.resources, { data: 0, ideas: 0, cash: 0 });
    const far = recommendedResearch(state);
    expect(far).toBeDefined();
    Object.assign(state.resources, { data: 1e9, ideas: 1e9, cash: 1e12 });
    const near = recommendedResearch(state);
    expect(near).toBeDefined();
    expect(canApply(state, { type: "buyOneOff", id: near ?? "" })).toBe(true);
    // It does not point at something that is already owned, or not on the list.
    applyCommand(state, { type: "buyOneOff", id: near ?? "" });
    expect(recommendedResearch(state)).not.toBe(near);
  });
});
