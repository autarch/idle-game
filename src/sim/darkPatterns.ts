import {
  BONUS_INCOME_SECONDS,
  BONUS_MIN_CASH,
  BONUS_PER_STREAK_DAY,
  BONUS_STREAK_CAP,
  DAY_SECONDS,
  NAG_SECONDS,
  NAG_SETS,
} from "./content/darkPatterns";
import { derive } from "./derived";
import { referenceIncome } from "./rates";
import { type GameState, hasFlag } from "./state";

export interface DailyBonusInfo {
  ready: boolean;
  // Until the next one, or 0 when it is ready.
  secondsLeft: number;
  // Days in a row that count for the next claim. It is 0 again after a missed day.
  streak: number;
  cash: number;
  // What the nag says right now, or null when there is nothing to nag about.
  nag: string | null;
}

export function dailyBonusInfo(state: GameState, derived = derive(state)): DailyBonusInfo {
  const wait = state.dailyBonus.readyAt - state.time;
  const ready = hasFlag(state, "dailyBonus") && !hasFlag(state, "cashDead") && wait <= 0;
  const streak = -wait > DAY_SECONDS ? 0 : state.dailyBonus.streak;
  const base = Math.max(BONUS_MIN_CASH, referenceIncome(state, derived) * BONUS_INCOME_SECONDS);
  // A new set of nags for each claim, so that the same line is not there every day.
  const nags = NAG_SETS[state.stats.bonusesClaimed % NAG_SETS.length] ?? [];
  const nagIndex = Math.min(nags.length - 1, Math.floor(-wait / NAG_SECONDS));
  return {
    ready,
    secondsLeft: Math.max(0, wait),
    streak,
    cash: Math.floor(base * (1 + BONUS_PER_STREAK_DAY * Math.min(streak, BONUS_STREAK_CAP))),
    nag: ready ? (nags[nagIndex] ?? null) : null,
  };
}
