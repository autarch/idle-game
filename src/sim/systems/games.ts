import {
  FRESHNESS_DECAY_PER_SECOND,
  KEPT_FALL_PER_SECOND,
  KEPT_FRESH_ABOVE,
  RATING_DRIFT_PER_SECOND,
  RETIRE_BELOW_FRESHNESS,
  RETIRE_BELOW_PEAK_SHARE,
  RETIRE_BELOW_PLAYERS,
  RETIRED_GAMES_KEPT,
} from "../content/games";
import { retireLine } from "../lines";
import { addLog } from "../log";
import {
  arrivalRate,
  bugShareIn,
  cashPerPlayer,
  churnRate,
  ratingParts,
  ratingTarget,
  studioChurn,
  studioPlayersMult,
  totalPlayers,
} from "../rates";
import { gainCash } from "../resources";
import type { Game, GameState } from "../state";
import type { System } from "./types";

function dropOldRetiredGames(state: GameState): void {
  let extra = state.games.filter((game) => game.retired).length - RETIRED_GAMES_KEPT;
  if (extra > 0) {
    state.games = state.games.filter((game) => !game.retired || extra-- <= 0);
  }
}

function retire(state: GameState, game: Game): void {
  state.resources.bugs *= 1 - bugShareIn(state, game.size);
  game.players = 0;
  game.retired = true;
  addLog(state, retireLine(state, game));
}

export const gamesSystem: System = {
  id: "games",
  run: (state, { dt, derived }) => {
    const freshnessKept = Math.exp(-FRESHNESS_DECAY_PER_SECOND * dt);
    const ratingKept = Math.exp(-RATING_DRIFT_PER_SECOND * dt);
    const regularsKept = Math.exp(-KEPT_FALL_PER_SECOND * dt);
    const parts = ratingParts(state, derived);
    const studioMult = studioPlayersMult(state, derived);
    const studioChurnRate = studioChurn(state, derived);
    const cashEach = cashPerPlayer(state, derived);
    let anyRetired = false;

    for (const game of state.games) {
      if (game.retired) {
        continue;
      }
      const churn = churnRate(game, studioChurnRate);
      // The player count heads for the point where as many arrive as leave. Stepping toward it like
      // this gives nearly the same answer for a small step and a large one.
      const settled = arrivalRate(game, studioMult) / churn;
      game.players = settled + (game.players - settled) * Math.exp(-churn * dt);
      game.peakPlayers = Math.max(game.peakPlayers, game.players);
      game.freshness *= freshnessKept;
      if (game.freshness < KEPT_FRESH_ABOVE) {
        game.kept *= regularsKept;
      }
      const target = ratingTarget(parts, game);
      game.rating = target + (game.rating - target) * ratingKept;

      const cash = game.players * cashEach * dt;
      game.earned += cash;
      gainCash(state, cash);

      const lowest = Math.max(RETIRE_BELOW_PLAYERS, game.peakPlayers * RETIRE_BELOW_PEAK_SHARE);
      if (game.freshness < RETIRE_BELOW_FRESHNESS && game.players < lowest) {
        retire(state, game);
        anyRetired = true;
      }
    }

    state.stats.peakPlayers = Math.max(state.stats.peakPlayers, totalPlayers(state));
    if (anyRetired) {
      dropOldRetiredGames(state);
    }
  },
};
