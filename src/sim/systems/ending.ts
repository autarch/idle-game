import { HUMANS } from "../content/factory";
import { STAFF_IDS, THEME_IDS } from "../content/ids";
import { ENDING_LINES, ENDING_STAFFLESS_LINE } from "../content/platformLines";
import { addLog } from "../log";
import { attentionProgress, portfolioPlayers } from "../rates";
import { type GameState, staffCount } from "../state";
import type { System } from "./types";

// The last person sits down. From here on there is no cash, no staff, and nobody left to win.
function endPhase2(state: GameState): void {
  const { portfolio, resources, stats } = state;
  const staff = staffCount(state);
  stats.cashAtEnd = resources.cash;
  stats.staffAtEnd = staff;
  stats.mostAttention = 1;
  resources.cash = 0;
  for (const id of STAFF_IDS) {
    state.owned[id] = 0;
  }
  state.crunch = false;
  state.staffUnpaid = false;
  state.staffPaidShare = 1;
  state.event = null;
  state.ad = null;
  state.boosts = [];
  state.notifications = [];

  for (const game of state.games) {
    game.players = 0;
    game.retired = true;
  }
  const scale = HUMANS / portfolioPlayers(state);
  for (const id of THEME_IDS) {
    portfolio.themes[id].players *= scale;
  }
  stats.peakPlayers = HUMANS;
  for (const rival of state.rivals) {
    if (rival.status === "open") {
      rival.status = "folded";
      rival.players = 0;
      rival.hit = null;
      stats.rivalsFolded += 1;
    }
  }

  state.flags.cashDead = true;
  state.phase = 3;
  const [first, second, seats, cash] = ENDING_LINES;
  for (const line of [first, second, staff > 0 ? seats : ENDING_STAFFLESS_LINE, cash]) {
    addLog(state, line, "story");
  }
}

// The player has to be there for this. It should not happen to an empty chair.
export const endingSystem: System = {
  id: "ending",
  needs: "player",
  run: (state) => {
    if (state.phase === 2 && attentionProgress(state) >= 1 && portfolioPlayers(state) > 0) {
      endPhase2(state);
    }
  },
};
