import type { Command } from "../src/sim/commands";
import type { HiringFocus } from "../src/sim/content/automation";
import { EVENTS_BY_ID } from "../src/sim/content/events";
import { GATES } from "../src/sim/content/gates";
import {
  type PitchKindId,
  PLATFORM_DARK_PATTERN_IDS,
  THEME_IDS,
  type ThemeId,
} from "../src/sim/content/ids";
import { SURVEY_DATA_SECONDS, TIE_IN_CASH_SECONDS } from "../src/sim/content/pitches";
import { PLATFORM_RESEARCH } from "../src/sim/content/platform";
import { GEM_ITEMS } from "../src/sim/content/platformDarkPatterns";
import { RESEARCH } from "../src/sim/content/research";
import { type Derived, derive } from "../src/sim/derived";
import { reached } from "../src/sim/milestones";
import { type PitchOptionInfo, pitchInfo, pitchPull } from "../src/sim/pitches";
import {
  automationOn,
  automationUnlocked,
  canBuyGemItem,
  dataRate,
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
import { maxAffordable } from "../src/sim/purchases";
import { bugHarm, factoryRuns, ideaRate, jobUnlocked, nextGate } from "../src/sim/rates";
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
  // Which pitch the player takes. "state" works out what each one is worth to the studio right
  // now. "simple" goes by three rules of thumb and looks at nothing but the cards. "first" takes
  // the first, "never" lets them wait for good, and the name of a kind takes that kind whenever
  // it is on the table and the first one if not. Left out, it is "state".
  pitches?: "state" | "simple" | "first" | "never" | PitchKindId;
  // Seconds a pitch waits before this player gets around to it.
  pitchDelay?: number;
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

// Seconds until the studio can pay for what it would buy next, a gate or research, for each thing
// that costs. This is what the player is waiting for.
function waits(state: GameState, derived: Derived, darkPatterns: boolean): Record<string, number> {
  const [next] = research(state, darkPatterns);
  // A gate that is on the table comes before any research, since the meter stops at it.
  const gate = nextGate(state);
  const def = gate?.visibleWhen(state)
    ? gate
    : PLATFORM_RESEARCH.find(({ id }) => next?.type === "buyOneOff" && id === next.id);
  const rates: Record<string, number> = {
    cash: platformIncome(state, derived),
    data: dataRate(state, derived),
    ideas: ideaRate(state, derived),
  };
  const short: Record<string, number> = {};
  for (const [id, cost] of Object.entries(def?.cost ?? {})) {
    const have = state.resources[id as keyof GameState["resources"]] ?? 0;
    const rate = rates[id] ?? 0;
    short[id] = have >= cost ? 0 : rate > 0 ? (cost - have) / rate : Infinity;
  }
  return short;
}

// How many seconds sooner the next research comes with this many seconds more of one resource.
function saved(short: Record<string, number>, id: string, seconds: number): number {
  const all = Object.values(short);
  const before = Math.max(0, ...all);
  const others = Math.max(
    0,
    ...Object.entries(short).map(([key, wait]) => (key === id ? 0 : wait)),
  );
  const after = Math.max(others, (short[id] ?? 0) - seconds);
  return Number.isFinite(before) ? before - after : 0;
}

// What a polish pass is worth at the most, and what a grudge costs for each point, both in seconds
// of everything the studio makes.
const POLISH_WORTH = 300;
const GRUDGE_COST = 4;
// Below this, a player with ideas to spare asks for other pitches.
const REDRAW_BELOW = 60;
// What the player who goes by simple rules calls a theme in fashion, and bugs that hurt.
const SIMPLE_APPEAL = 1.2;
const SIMPLE_BUG_HARM = 0.2;
// What data is worth when nothing waits for it, next to when something does.
const DATA_WORTH = 0.5;

// What an idea is worth right now, in seconds of what the studio makes. It is a rule of thumb, as
// good as a player who reads the cards and looks at the themes and at what they are saving for.
export function pitchWorth(
  state: GameState,
  option: PitchOptionInfo,
  derived: Derived,
  darkPatterns: boolean,
): number {
  const short = waits(state, derived, darkPatterns);
  const targets = THEME_IDS.filter((id) => state.portfolio.themes[id].target);
  const usual = targets.reduce((sum, id) => sum + themeAppeal(state, id), 0) / targets.length;
  const pull = Math.max(1e-9, pitchPull(state, derived));
  let worth = 0;
  for (const effect of option.effects) {
    switch (effect.what) {
      case "stock":
        // In seconds of what the factory makes, at what this theme is worth next to the ones the
        // factory makes now.
        worth += ((effect.amount / pull) * (option.appeal ?? 0)) / Math.max(0.1, usual);
        break;
      case "bugs":
        worth += POLISH_WORTH * bugHarm(state);
        break;
      case "grudge":
        worth -= GRUDGE_COST * effect.amount;
        break;
      case "cash":
        worth += saved(short, "cash", TIE_IN_CASH_SECONDS);
        break;
      case "data":
        // Data is what most research waits for, so it is never wasted. It is worth most when
        // the next thing on the list waits for it right now.
        worth +=
          SURVEY_DATA_SECONDS *
          (DATA_WORTH + (1 - DATA_WORTH) * Math.min(1, (short.data ?? 0) / SURVEY_DATA_SECONDS));
        break;
      case "flood":
        break;
    }
  }
  return worth;
}

function answerPitch(state: GameState, options: PlatformOptions, darkPatterns: boolean): Command[] {
  const how = options.pitches ?? "state";
  const { offer } = state.pitch;
  if (offer === null || how === "never" || state.time - offer.at < (options.pitchDelay ?? 0)) {
    return [];
  }
  const derived = derive(state);
  const info = pitchInfo(state, derived);
  const first = info.options[0];
  if (first === undefined) {
    return [];
  }
  let pick = first;
  if (how === "state") {
    const worth = (option: PitchOptionInfo) => pitchWorth(state, option, derived, darkPatterns);
    pick = info.options.reduce((best, option) => (worth(option) > worth(best) ? option : best));
    const spare = state.resources.ideas >= 4 * info.redrawCost;
    if (worth(pick) < REDRAW_BELOW && info.canRedraw && spare) {
      return [{ type: "redrawPitch" }];
    }
  } else if (how === "simple") {
    // What somebody does who reads the cards and no more: fix the bugs when they hurt, go with a
    // theme that is in fashion, and ask the players if there is neither.
    const polish = info.options.find(({ kind }) => kind === "polish");
    const hot = info.options
      .filter(({ appeal }) => (appeal ?? 0) >= SIMPLE_APPEAL)
      .toSorted((a, b) => (b.appeal ?? 0) - (a.appeal ?? 0))[0];
    const survey = info.options.find(({ kind }) => kind === "survey");
    pick =
      polish !== undefined && info.bugHarm > SIMPLE_BUG_HARM ? polish : (hot ?? survey ?? first);
  } else if (how !== "first") {
    pick = info.options.find(({ kind }) => kind === how) ?? first;
  }
  return [{ type: "answerPitch", index: pick.index }];
}

export function createPlatformPlayer(
  options: PlatformOptions,
  darkPatterns: boolean,
): (state: GameState) => Command[] {
  let nextTrends = 0;
  return (state) => {
    const commands: Command[] = [
      { type: "shipBatch" },
      // First of all that costs something: the meter stands still until a gate is built.
      ...GATES.filter(({ id }) => ownedCount(state, id) === 0).map(
        ({ id }) => ({ type: "buyOneOff", id }) as const,
      ),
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
    commands.push(...answerPitch(state, options, darkPatterns));
    if (reached(state, "themesRevealed") && state.time >= nextTrends) {
      nextTrends = state.time + options.trendsEvery;
      if (options.trends === "chase") {
        commands.push(...chooseThemes(bestThemes(state)));
      } else if (options.trends === "one") {
        commands.push(...chooseThemes(THEME_IDS.slice(0, 1)));
      }
    }
    commands.push({ type: "setHiringFocus", focus: hiringFocus(state, options.hiring) });
    // All they can pay for with one press, like anyone with the button would. These are things
    // this player buys as many of as there is cash for anyway, so it saves presses and no time.
    const buy = (id: string) => {
      const most = hasFlag(state, "bulkBuy") ? maxAffordable(state, id).count : 0;
      commands.push({ type: "buyRepeatable", id, count: most >= 2 ? most : 1 });
    };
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
