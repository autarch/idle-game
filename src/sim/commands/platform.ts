import { addGrudge } from "../boosts";
import { HIRING_FOCUS_IDS, type HiringFocus } from "../content/automation";
import { EVENTS_BY_ID } from "../content/events";
import {
  BATCH_MIN_LINES,
  HYPE_PER_BATCH,
  LINES_PER_GAME,
  STOCK_PER_BATCH_MULT,
} from "../content/factory";
import { STAFF_IDS, type StaffId, THEME_IDS, type ThemeId } from "../content/ids";
import { CLONE_GRUDGE, CLONE_STOCK_SHARE, HIT_LOST_TO_CLONE } from "../content/rivals";
import { IDEAS_PER_SHIP } from "../content/work";
import { derive } from "../derived";
import { holdAtGate } from "../gates";
import { batchLine, choiceLine, layoffLine } from "../lines";
import { addLog } from "../log";
import { reached } from "../milestones";
import {
  automationUnlocked,
  canLayOff,
  cloneCost,
  hiringFocusUnlocked,
  layoffFor,
  pullPerLine,
  rivalBuy,
  rivalPrice,
  rivalStyle,
  secondsOfIncome,
  targetedThemes,
} from "../platform";
import { factoryRuns, jobUnlocked } from "../rates";
import { canAfford, gainIdeas, pay } from "../resources";
import {
  AUTOMATION_IDS,
  type AutomationId,
  type GameState,
  JOB_IDS,
  type JobId,
  ownedCount,
  type Rival,
} from "../state";
import { fill, pickLine } from "../text";
import type { CommandHandlers } from "./types";

export type PlatformCommand =
  | { type: "shipBatch" }
  // Any positive numbers. They are scaled to add up to 100.
  | { type: "setAllocation"; shares: Record<JobId, number> }
  | { type: "setThemeTarget"; id: ThemeId; on: boolean }
  | { type: "setAutomation"; id: AutomationId; on: boolean }
  // Tells HR to hire more programmers, more designers, or the usual mix.
  | { type: "setHiringFocus"; focus: HiringFocus }
  | { type: "cloneHit"; id: number }
  | { type: "buyRival"; id: number }
  | { type: "answerEvent"; choice: string }
  | { type: "layOff"; id: StaffId };

const findRival = (state: GameState, id: number): Rival | undefined =>
  state.rivals.find((rival) => rival.id === id && rival.status === "open");

const rivalWords = (rival: Rival) => ({ rival: rival.name, boss: rival.boss });

// Does the choice with this id on the open event, if there is one. The events system calls this too,
// when time runs out.
export function answerEvent(state: GameState, choiceId: string): void {
  const event = state.event === null ? undefined : EVENTS_BY_ID.get(state.event.event);
  const choice = event?.choices.find(({ id }) => id === choiceId);
  state.event = null;
  if (choice === undefined) {
    return;
  }
  pay(state, { cash: secondsOfIncome(state, choice.cashSeconds) });
  choice.apply?.(state);
  addLog(state, choiceLine(state, choice));
}

export const platformHandlers: CommandHandlers<PlatformCommand> = {
  shipBatch: {
    canApply: (state) =>
      state.phase === 2 && !factoryRuns(state) && canAfford(state, { code: BATCH_MIN_LINES }),
    apply: (state) => {
      const derived = derive(state);
      const { portfolio, resources } = state;
      const targets = targetedThemes(state);
      const lines = resources.code;
      const pull = lines * pullPerLine(state, derived) * STOCK_PER_BATCH_MULT;
      resources.code = 0;
      for (const id of targets) {
        portfolio.themes[id].stock += pull / targets.length;
        portfolio.themes[id].shipped += lines / LINES_PER_GAME / targets.length;
      }
      portfolio.lines += lines;
      resources.hype += HYPE_PER_BATCH * derived.hypeMult;
      gainIdeas(state, IDEAS_PER_SHIP);
      addLog(state, batchLine(state, Math.max(1, Math.round(lines / LINES_PER_GAME))));
    },
  },
  setAllocation: {
    canApply: (state, { shares }) => {
      if (typeof shares !== "object" || shares === null) {
        return false;
      }
      const values = JOB_IDS.map((job) => shares[job]);
      return (
        state.phase === 2 &&
        factoryRuns(state) &&
        reached(state, "slidersRevealed") &&
        values.every((value) => Number.isFinite(value) && value >= 0) &&
        values.some((value) => value > 0) &&
        JOB_IDS.every((job) => shares[job] === 0 || jobUnlocked(state, job))
      );
    },
    apply: (state, { shares }) => {
      // Divided by the largest first. The sum of huge numbers is Infinity, and every share would
      // come out as NaN.
      const largest = Math.max(...JOB_IDS.map((job) => shares[job]));
      const scaled = JOB_IDS.map((job) => shares[job] / largest);
      const total = scaled.reduce((sum, share) => sum + share, 0);
      JOB_IDS.forEach((job, index) => {
        state.allocation[job] = (100 * (scaled[index] ?? 0)) / total;
      });
    },
  },
  setThemeTarget: {
    canApply: (state, { id, on }) => {
      const targets = targetedThemes(state);
      return (
        state.phase === 2 &&
        reached(state, "themesRevealed") &&
        THEME_IDS.includes(id) &&
        typeof on === "boolean" &&
        state.portfolio.themes[id].target !== on &&
        // The factory has to make something.
        (on || targets.length > 1)
      );
    },
    apply: (state, { id, on }) => {
      state.portfolio.themes[id].target = on;
    },
  },
  setAutomation: {
    canApply: (state, { id, on }) =>
      state.phase === 2 &&
      AUTOMATION_IDS.includes(id) &&
      automationUnlocked(state, id) &&
      typeof on === "boolean" &&
      state.automation[id] !== on,
    apply: (state, { id, on }) => {
      state.automation[id] = on;
    },
  },
  setHiringFocus: {
    canApply: (state, { focus }) =>
      state.phase === 2 &&
      hiringFocusUnlocked(state) &&
      HIRING_FOCUS_IDS.includes(focus) &&
      state.hiringFocus !== focus,
    apply: (state, { focus }) => {
      state.hiringFocus = focus;
    },
  },
  cloneHit: {
    canApply: (state, { id }) =>
      state.phase === 2 &&
      findRival(state, id)?.hit != null &&
      canAfford(state, { cash: cloneCost(state) }),
    apply: (state, { id }) => {
      const rival = findRival(state, id);
      if (rival === undefined) {
        return;
      }
      pay(state, { cash: cloneCost(state) });
      const { themes } = state.portfolio;
      const stock = THEME_IDS.reduce((sum, theme) => sum + themes[theme].stock, 0);
      themes[rival.theme].stock += stock * CLONE_STOCK_SHARE;
      themes[rival.theme].shipped += 1;
      rival.players *= 1 - HIT_LOST_TO_CLONE;
      rival.hit = null;
      state.stats.hitsCloned += 1;
      addGrudge(state, CLONE_GRUDGE);
      const { cloned } = rivalStyle(rival).lines;
      const line = pickLine(state, `cloned.${rival.style}`, cloned, cloned.length);
      addLog(state, fill(line, rivalWords(rival)));
    },
  },
  buyRival: {
    canApply: (state, { id }) => {
      const rival = findRival(state, id);
      return (
        state.phase === 2 &&
        reached(state, "rivalSalesRevealed") &&
        rival !== undefined &&
        canAfford(state, { cash: rivalPrice(rival) })
      );
    },
    apply: (state, { id }) => {
      const rival = findRival(state, id);
      if (rival === undefined) {
        return;
      }
      pay(state, { cash: rivalPrice(rival) });
      const players = rivalBuy(state, rival);
      state.portfolio.themes[rival.theme].players += players;
      rival.held = players;
      // Not past a gate. The ones who do not fit yet are held, and come once it is built.
      holdAtGate(state);
      rival.status = "bought";
      rival.players = 0;
      rival.hit = null;
      state.stats.rivalsBought += 1;
      addLog(state, fill(rivalStyle(rival).lines.bought, rivalWords(rival)));
    },
  },
  answerEvent: {
    canApply: (state, { choice }) => {
      const event = state.event === null ? undefined : EVENTS_BY_ID.get(state.event.event);
      const found = event?.choices.find(({ id }) => id === choice);
      return (
        found !== undefined && canAfford(state, { cash: secondsOfIncome(state, found.cashSeconds) })
      );
    },
    apply: (state, { choice }) => {
      answerEvent(state, choice);
      state.stats.eventsAnswered += 1;
    },
  },
  layOff: {
    canApply: (state, { id }) => canLayOff(state, id) && ownedCount(state, id) > 0,
    apply: (state, { id }) => {
      const layoff = layoffFor(id);
      if (layoff === undefined || !STAFF_IDS.includes(id)) {
        return;
      }
      const count = ownedCount(state, id);
      state.owned[id] = 0;
      state.laidOff[id] = count;
      state.stats.staffLaidOff += count;
      addGrudge(state, layoff.grudge);
      addLog(state, layoffLine(state, id, count), "story");
    },
  },
};
