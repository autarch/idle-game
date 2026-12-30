import type { Command } from "../src/sim/commands";
import type { HiringFocus } from "../src/sim/content/automation";
import { EVENTS_BY_ID } from "../src/sim/content/events";
import { PLATFORM_DARK_PATTERN_IDS, THEME_IDS, type ThemeId } from "../src/sim/content/ids";
import { PLATFORM_RESEARCH } from "../src/sim/content/platform";
import { GEM_ITEMS } from "../src/sim/content/platformDarkPatterns";
import { RESEARCH } from "../src/sim/content/research";
import { BULK_BUY_COUNT } from "../src/sim/content/work";
import { reached } from "../src/sim/milestones";
import {
  automationOn,
  automationUnlocked,
  canBuyGemItem,
  designInfo,
  floodMult,
  gemPackPrice,
  openRivals,
  platformIncome,
  rivalMult,
  rivalPrice,
  themeAppeal,
  themeForecast,
} from "../src/sim/platform";
import { factoryRuns, jobUnlocked } from "../src/sim/rates";
import { type GameState, hasFlag, JOB_IDS, type JobId, ownedCount } from "../src/sim/state";

// How a pretend player plays phase 2. The parts about hiring, greed, and clicks are the same as in
// phase 1 and live in policies.ts.
export interface PlatformOptions {
  // "chase" goes for the themes that are about to do well. "ignore" leaves all of them on.
  // "one" picks the first theme and never looks again.
  trends: "chase" | "ignore" | "one";
  // Seconds between looks at the trends.
  trendsEvery: number;
  // Shares for the sliders. Sliders that are still locked count as 0.
  allocation: Record<JobId, number>;
  cloneHits: boolean;
  buyRivals: boolean;
  layOff: boolean;
  // Picks an answer for each event, or lets them all time out.
  answerEvents: boolean;
  // What gets hired more of: programmers for more games, designers for better ones. "tuned" looks
  // at the design panel and hires what the studio is short of.
  hiring: HiringFocus | "tuned";
}

export const BALANCED: Record<JobId, number> = {
  newGames: 50,
  liveOps: 15,
  engine: 20,
  bugFixing: 15,
};

// A player who watches the design panel hires designers when the design falls short of the code,
// and programmers when there is twice as much design as the code needs.
const TUNED_COVERAGE = { low: 1, high: 2 };

// What a player with this setting wants more of at this moment.
export function hiringFocus(state: GameState, hiring: PlatformOptions["hiring"]): HiringFocus {
  if (hiring !== "tuned") {
    return hiring;
  }
  const info = designInfo(state);
  if (!info.counts) {
    return "balanced";
  }
  if (info.coverage < TUNED_COVERAGE.low) {
    return "designers";
  }
  return info.coverage > TUNED_COVERAGE.high ? "programmers" : "balanced";
}

const THEMES_AT_ONCE = 2;
// Only look this far ahead, since a game made now is mostly forgotten after that.
const LOOK_AHEAD_SECONDS = 150;

// What a player who thinks about it would pick. Anything not listed gets the free answer.
const ANSWERS: Readonly<Record<string, readonly string[]>> = {
  reviewBomb: ["apologize", "wait"],
  lootBoxHearing: ["testify"],
  boycott: ["listen"],
  featured: ["accept"],
  fanArt: ["hire", "thank"],
  streamer: ["pay", "decline"],
  dataLeak: ["tellPlayers"],
  unionLetter: ["agree"],
  generatorQuestion: ["people"],
};

function bestThemes(state: GameState): ThemeId[] {
  const value = (id: ThemeId) => {
    const ahead = themeForecast(state, id).filter((point) => point.in <= LOOK_AHEAD_SECONDS);
    if (ahead.length === 0) {
      return themeAppeal(state, id);
    }
    const demand = ahead.reduce((sum, point) => sum + point.demand, 0) / ahead.length;
    // Flooding from the past matters less than demand from now on, since it wears off.
    return demand * Math.sqrt(floodMult(state, id)) * rivalMult(state, id);
  };
  return THEME_IDS.toSorted((a, b) => value(b) - value(a)).slice(0, THEMES_AT_ONCE);
}

function chooseThemes(themes: readonly ThemeId[]): Command[] {
  // Turn the new ones on first, since the last one that is on can not be turned off.
  return [
    ...themes.map((id) => ({ type: "setThemeTarget", id, on: true }) as const),
    ...THEME_IDS.filter((id) => !themes.includes(id)).map(
      (id) => ({ type: "setThemeTarget", id, on: false }) as const,
    ),
  ];
}

function research(state: GameState, darkPatterns: boolean): Command[] {
  const skip: readonly string[] = darkPatterns ? [] : PLATFORM_DARK_PATTERN_IDS;
  return PLATFORM_RESEARCH.filter(
    ({ id, visibleWhen }) =>
      ownedCount(state, id) === 0 && !skip.includes(id) && visibleWhen(state),
  )
    .toSorted((a, b) => (a.cost.data ?? 0) - (b.cost.data ?? 0))
    .map(({ id }) => ({ type: "buyOneOff", id }));
}

function setAllocation(state: GameState, wanted: Record<JobId, number>): Command[] {
  if (!factoryRuns(state) || !reached(state, "slidersRevealed")) {
    return [];
  }
  const shares = { ...wanted };
  for (const job of JOB_IDS) {
    shares[job] = jobUnlocked(state, job) ? wanted[job] : 0;
  }
  if (JOB_IDS.every((job) => shares[job] === 0)) {
    shares.newGames = 1;
  }
  const total = JOB_IDS.reduce((sum, job) => sum + shares[job], 0);
  const same = JOB_IDS.every(
    (job) => Math.abs(state.allocation[job] - (100 * shares[job]) / total) < 0.01,
  );
  return same ? [] : [{ type: "setAllocation", shares }];
}

function dealWithRivals(state: GameState, options: PlatformOptions): Command[] {
  const commands: Command[] = [];
  for (const rival of openRivals(state)) {
    if (options.cloneHits && rival.hit !== null) {
      commands.push({ type: "cloneHit", id: rival.id });
    }
    const cheap = rivalPrice(rival) < platformIncome(state) * 300;
    if (options.buyRivals && (cheap || rivalPrice(rival) < state.resources.cash * 0.6)) {
      commands.push({ type: "buyRival", id: rival.id });
    }
  }
  return commands;
}

function answer(state: GameState): Command[] {
  const event = state.event === null ? undefined : EVENTS_BY_ID.get(state.event.event);
  // The runner skips the ones that cost too much, and the free one always works.
  return event === undefined
    ? []
    : [...(ANSWERS[event.id] ?? []), event.choices[0].id].map((choice) => ({
        type: "answerEvent",
        choice,
      }));
}

function gems(state: GameState): Command[] {
  if (!hasFlag(state, "gemShop")) {
    return [];
  }
  const commands: Command[] = GEM_ITEMS.filter(
    (item) => item.gives.dataSeconds !== undefined && canBuyGemItem(state, item),
  ).map(({ id }) => ({ type: "buyGemItem", id }));
  if (gemPackPrice(state) < state.resources.cash * 0.1) {
    commands.push({ type: "buyGems" });
  }
  return commands;
}

export function createPlatformPlayer(
  options: PlatformOptions,
  darkPatterns: boolean,
): (state: GameState) => Command[] {
  let nextTrends = 0;
  return (state) => {
    const commands: Command[] = [
      { type: "shipBatch" },
      ...dealWithRivals(state, options),
      ...research(state, darkPatterns),
      ...RESEARCH.filter(({ id }) => ownedCount(state, id) === 0).map(
        ({ id }) => ({ type: "buyOneOff", id }) as const,
      ),
      ...setAllocation(state, options.allocation),
      ...gems(state),
      ...state.notifications.map(({ id }) => ({ type: "openNotification", id }) as const),
    ];
    if (options.answerEvents) {
      commands.push(...answer(state));
    }
    if (reached(state, "themesRevealed") && state.time >= nextTrends) {
      nextTrends = state.time + options.trendsEvery;
      if (options.trends === "chase") {
        commands.push(...chooseThemes(bestThemes(state)));
      } else if (options.trends === "one") {
        commands.push(...chooseThemes(THEME_IDS.slice(0, 1)));
      }
    }
    commands.push({ type: "setHiringFocus", focus: hiringFocus(state, options.hiring) });
    // Ten at once where the player can and has the cash, like anyone with the button would.
    const counts = hasFlag(state, "bulkBuy") ? [BULK_BUY_COUNT, 1] : [1];
    const buy = (id: string) =>
      commands.push(...counts.map((count) => ({ type: "buyRepeatable", id, count }) as const));
    if (!automationOn(state, "purchasing")) {
      buy("gpu");
    }
    if (!automationUnlocked(state, "training")) {
      buy("cooling");
      buy("satellite");
      commands.push({ type: "buyRepeatable", id: "trainingRun", count: 1 });
    }
    if (options.layOff) {
      commands.push({ type: "layOff", id: "designer" }, { type: "layOff", id: "programmer" });
    }
    return commands;
  };
}
