import {
  AD_CLICK_HYPE,
  AD_CLICK_INCOME_SECONDS,
  AD_CLICK_LOG_EVERY,
  AD_CLICK_LOG_FIRST,
  CRATE_GEM_PRICE,
  CRATES_MAX,
  DAY_SECONDS,
  LOOT,
  type LootDef,
} from "../content/darkPatterns";
import { dailyBonusInfo } from "../darkPatterns";
import { adClickLine, bonusLine, crateLine } from "../lines";
import { addLog } from "../log";
import { referenceIncome } from "../rates";
import { gainCash, gainIdeas } from "../resources";
import { nextRandom } from "../rng";
import { type GameState, hasFlag, takeId } from "../state";
import type { CommandHandlers } from "./types";

export type DarkPatternCommand =
  | { type: "claimDailyBonus" }
  | { type: "dismissAd" }
  | { type: "clickAd" }
  | { type: "openCrate" }
  | { type: "buyCrate" };

function pickLoot(state: GameState): LootDef {
  let at = nextRandom(state) * LOOT.reduce((sum, { weight }) => sum + weight, 0);
  const found = LOOT.find(({ weight }) => {
    at -= weight;
    return at < 0;
  });
  return found ?? (LOOT[0] as LootDef);
}

function openCrate(state: GameState): void {
  const { name, rarity, text, gems = 0, gives = {}, cashSeconds = 0 } = pickLoot(state);
  const { loot, resources } = state;
  loot.crates -= 1;
  loot.gems += gems;
  loot.lastDrop = { id: takeId(state), name, rarity, text };
  if (rarity === "common") {
    loot.junk[name] = (loot.junk[name] ?? 0) + 1;
  }
  gainCash(state, Math.floor(referenceIncome(state) * cashSeconds));
  gainIdeas(state, gives.ideas ?? 0);
  resources.hype += gives.hype ?? 0;
  state.stats.cratesOpened += 1;
  const line = crateLine(state, name, rarity);
  if (line !== undefined) {
    addLog(state, line);
  }
}

export const darkPatternHandlers: CommandHandlers<DarkPatternCommand> = {
  claimDailyBonus: {
    canApply: (state) => dailyBonusInfo(state).ready,
    apply: (state) => {
      const { cash, streak } = dailyBonusInfo(state);
      gainCash(state, cash);
      state.dailyBonus = { readyAt: state.time + DAY_SECONDS, streak: streak + 1 };
      state.stats.bonusesClaimed += 1;
      addLog(state, bonusLine(state, streak + 1));
    },
  },
  dismissAd: {
    canApply: (state) => state.ad !== null && state.time >= state.ad.closableAt,
    apply: (state) => {
      state.ad = null;
      state.stats.adsDismissed += 1;
    },
  },
  clickAd: {
    canApply: (state) => state.ad !== null,
    apply: (state) => {
      state.ad = null;
      state.resources.hype += AD_CLICK_HYPE;
      gainCash(state, referenceIncome(state) * AD_CLICK_INCOME_SECONDS);
      state.stats.adsClicked += 1;
      // A player who clicks every ad would read the log say so more than a hundred times, which is
      // more often than there are ways to say it. So the first few are told, and then some of
      // them. It goes by the count, so that it uses no random number.
      const clicks = state.stats.adsClicked;
      if (clicks <= AD_CLICK_LOG_FIRST || clicks % AD_CLICK_LOG_EVERY === 0) {
        addLog(state, adClickLine(state));
      }
    },
  },
  // Crates stop with the cash. Most of what is in them is worth nothing once nobody buys anything.
  openCrate: {
    canApply: (state) => state.loot.crates >= 1 && !hasFlag(state, "cashDead"),
    apply: openCrate,
  },
  buyCrate: {
    canApply: (state) =>
      hasFlag(state, "lootBoxes") &&
      !hasFlag(state, "cashDead") &&
      state.loot.gems >= CRATE_GEM_PRICE &&
      state.loot.crates < CRATES_MAX,
    apply: (state) => {
      state.loot.gems -= CRATE_GEM_PRICE;
      state.loot.crates += 1;
    },
  },
};
