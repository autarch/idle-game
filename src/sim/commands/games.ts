import {
  APPEAL_MAX,
  APPEAL_MIN,
  AUTO_UPDATE_SHARE_MAX,
  AUTO_UPDATE_SHARE_MIN,
  HIT_APPEAL,
  HIT_CHANCE,
} from "../content/games";
import { HYPE_PER_SHIP } from "../content/work";
import { derive } from "../derived";
import { hitLine, shipLine } from "../lines";
import { addLog } from "../log";
import { reached } from "../milestones";
import { newGameName } from "../names";
import {
  fullGameSize,
  ideasPerShip,
  nextGameCode,
  nextGameQuality,
  ratingParts,
  ratingTarget,
  updateCode,
} from "../rates";
import { canAfford, gainIdeas, pay } from "../resources";
import { nextRandom } from "../rng";
import { createGame, type Game, type GameState, takeId } from "../state";
import { autoUpdatesUnlocked, canUpdate, shipUpdate } from "../updates";
import type { CommandHandlers } from "./types";

export type GameCommand =
  | { type: "shipGame" }
  | { type: "updateGame"; id: number }
  // Switches automatic updates on or off, and sets the percent of new code that goes to them.
  // Leave `share` out to keep it.
  | { type: "setAutoUpdates"; on: boolean; share?: number };

const findGame = (state: GameState, id: number): Game | undefined =>
  state.games.find((game) => game.id === id);

export const gameHandlers: CommandHandlers<GameCommand> = {
  shipGame: {
    // From phase 2 on, games go out in batches. See shipBatch.
    canApply: (state) => state.phase === 1 && canAfford(state, { code: nextGameCode(state) }),
    apply: (state) => {
      const derived = derive(state);
      // The first game is never a hit. It would look like the normal state of things.
      const isHit = nextRandom(state) < HIT_CHANCE && state.stats.gamesShipped > 0;
      const appeal = isHit
        ? HIT_APPEAL
        : APPEAL_MIN + (APPEAL_MAX - APPEAL_MIN) * nextRandom(state);
      const game = createGame({
        id: takeId(state),
        name: newGameName(state),
        shippedAt: state.time,
        size: Math.round(fullGameSize(state)),
        quality: nextGameQuality(state),
        appeal,
        rating: ratingTarget(ratingParts(state, derived), { appeal }),
      });
      pay(state, { code: nextGameCode(state, derived) });
      state.games.push(game);
      state.stats.gamesShipped += 1;
      state.resources.hype += HYPE_PER_SHIP * derived.hypeMult;
      if (reached(state, "ideasRevealed")) {
        gainIdeas(state, ideasPerShip(state));
      }
      addLog(state, shipLine(state, game));
      if (isHit) {
        state.stats.hits += 1;
        addLog(state, hitLine(state, game));
      }
    },
  },
  updateGame: {
    canApply: (state, { id }) => {
      const game = findGame(state, id);
      return (
        reached(state, "updatesRevealed") &&
        game !== undefined &&
        canUpdate(game) &&
        canAfford(state, { code: updateCode(game, derive(state)) })
      );
    },
    apply: (state, { id }) => {
      const game = findGame(state, id);
      if (game === undefined) {
        return;
      }
      pay(state, { code: updateCode(game, derive(state)) });
      shipUpdate(state, game);
    },
  },
  setAutoUpdates: {
    canApply: (state, { on, share = state.autoUpdate.share }) =>
      autoUpdatesUnlocked(state) &&
      typeof on === "boolean" &&
      Number.isFinite(share) &&
      share >= AUTO_UPDATE_SHARE_MIN &&
      share <= AUTO_UPDATE_SHARE_MAX &&
      (on !== state.autoUpdate.on || share !== state.autoUpdate.share),
    apply: (state, { on, share = state.autoUpdate.share }) => {
      state.autoUpdate.on = on;
      state.autoUpdate.share = share;
      if (!on) {
        // The code that was set aside goes back on the pile.
        state.resources.code += state.autoUpdate.pool;
        state.autoUpdate.pool = 0;
      }
    },
  },
};
