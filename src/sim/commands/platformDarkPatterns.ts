import {
  ENERGY_MAX,
  GEM_ITEMS_BY_ID,
  GEM_PACK_GEMS,
  NOTIFICATION_DATA_SECONDS,
} from "../content/platformDarkPatterns";
import { gemLine } from "../lines";
import { addLog } from "../log";
import { canBuyGemItem, dataRate, gemPackPrice } from "../platform";
import { canAfford, gainData, pay } from "../resources";
import { type GameState, hasFlag } from "../state";
import type { CommandHandlers } from "./types";

export type PlatformDarkPatternCommand =
  | { type: "openNotification"; id: number }
  | { type: "dismissNotification"; id: number }
  | { type: "buyGems" }
  | { type: "buyGemItem"; id: string };

const hasNotification = (state: GameState, { id }: { id: number }) =>
  state.notifications.some((notification) => notification.id === id);

function removeNotification(state: GameState, id: number): void {
  state.notifications = state.notifications.filter((notification) => notification.id !== id);
}

export const platformDarkPatternHandlers: CommandHandlers<PlatformDarkPatternCommand> = {
  openNotification: {
    canApply: hasNotification,
    apply: (state, { id }) => {
      removeNotification(state, id);
      gainData(state, dataRate(state) * NOTIFICATION_DATA_SECONDS);
      state.stats.notificationsOpened += 1;
    },
  },
  dismissNotification: {
    canApply: hasNotification,
    apply: (state, { id }) => removeNotification(state, id),
  },
  buyGems: {
    canApply: (state) =>
      hasFlag(state, "gemShop") &&
      state.phase === 2 &&
      canAfford(state, { cash: gemPackPrice(state) }),
    apply: (state) => {
      pay(state, { cash: gemPackPrice(state) });
      state.loot.gems += GEM_PACK_GEMS;
      state.stats.gemsBought += GEM_PACK_GEMS;
    },
  },
  buyGemItem: {
    canApply: (state, { id }) => {
      const item = GEM_ITEMS_BY_ID.get(id);
      return item !== undefined && canBuyGemItem(state, item);
    },
    apply: (state, { id }) => {
      const item = GEM_ITEMS_BY_ID.get(id);
      if (item === undefined) {
        return;
      }
      const { energy = 0, dataSeconds = 0, hype = 0 } = item.gives;
      state.loot.gems -= item.gems;
      state.energy = Math.min(ENERGY_MAX, state.energy + energy);
      gainData(state, dataRate(state) * dataSeconds);
      state.resources.hype += hype;
      state.stats.premiumBought += 1;
      addLog(state, gemLine(state, item));
    },
  },
};
