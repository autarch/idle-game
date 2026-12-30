import {
  AD_CLOSE_DELAY_SECONDS,
  AD_LIFE_SECONDS,
  ADS_PER_SECOND,
  CRATES_MAX,
  CRATES_PER_SECOND,
} from "../content/darkPatterns";
import { NOTIFICATIONS_MAX, NOTIFICATIONS_PER_SECOND } from "../content/platformDarkPatterns";
import { adLine, notificationLine } from "../lines";
import { liveGames } from "../rates";
import { happened, pickText } from "../rng";
import { type GameState, hasFlag, takeId } from "../state";
import type { System } from "./types";

function showAd(state: GameState): void {
  const { recent } = state.portfolio;
  const live = liveGames(state);
  // The factory's games when the last one from the garage is gone. Which game the ad is for changes
  // nothing but the words on it.
  const game = pickText<{ id: number; name: string }>(
    state,
    live.length > 0 ? live : recent.length > 0 ? recent : state.games,
  );
  state.ad = {
    id: takeId(state),
    gameId: game.id,
    gameName: game.name,
    text: adLine(state, game.name),
    shownAt: state.time,
    closableAt: state.time + AD_CLOSE_DELAY_SECONDS,
  };
  state.stats.adsSeen += 1;
}

// The tricks that the player's studio invented, used on the player.
export const darkPatternsSystem: System = {
  id: "darkPatterns",
  needs: "player",
  run: (state, { dt }) => {
    // Nobody is left to show an ad to.
    if (state.phase > 2) {
      return;
    }
    if (state.ad !== null && state.time >= state.ad.shownAt + AD_LIFE_SECONDS) {
      state.ad = null;
    }
    if (
      hasFlag(state, "interstitialAds") &&
      state.ad === null &&
      state.games.length > 0 &&
      happened(state, ADS_PER_SECOND, dt)
    ) {
      showAd(state);
    }
    if (
      hasFlag(state, "lootBoxes") &&
      state.loot.crates < CRATES_MAX &&
      happened(state, CRATES_PER_SECOND, dt)
    ) {
      state.loot.crates += 1;
    }
    if (
      hasFlag(state, "pushNotifications") &&
      state.notifications.length < NOTIFICATIONS_MAX &&
      happened(state, NOTIFICATIONS_PER_SECOND, dt)
    ) {
      state.notifications.push({
        id: takeId(state),
        time: state.time,
        text: notificationLine(state),
      });
      state.stats.notificationsSeen += 1;
    }
  },
};
