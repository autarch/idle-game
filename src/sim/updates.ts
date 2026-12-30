import {
  AUTO_UPDATE_BELOW_FRESHNESS,
  AUTO_UPDATE_MAX_COST_SHARE,
  UPDATE_BELOW_FRESHNESS,
  UPDATE_FRESHNESS,
} from "./content/games";
import type { Derived } from "./derived";
import { updateLine } from "./lines";
import { addLog } from "./log";
import {
  autoClickLines,
  codeRate,
  factoryRuns,
  liveGames,
  nextGameCode,
  updateCode,
} from "./rates";
import { type Game, type GameState, ownedCount } from "./state";

// Updates to games, by hand and by the studio itself. Both end in shipUpdate, so that an update is
// the same thing whoever pressed the button.

export const canUpdate = (game: Game): boolean =>
  !game.retired && game.freshness < UPDATE_BELOW_FRESHNESS;

// What an update does to a game. The caller has paid for it.
export function shipUpdate(state: GameState, game: Game): void {
  game.updates += 1;
  game.freshness = Math.min(1, game.freshness + UPDATE_FRESHNESS);
  state.stats.updatesShipped += 1;
  addLog(state, updateLine(state, game));
}

// The research is done. The switch can still be off.
export const autoUpdatesUnlocked = (state: GameState): boolean =>
  ownedCount(state, "autoUpdates") > 0;

// There is nothing for it to do once the factory runs. The code goes there, and the games from the
// garage are left to fade.
export const autoUpdatesRunning = (state: GameState): boolean =>
  autoUpdatesUnlocked(state) && state.autoUpdate.on && !factoryRuns(state);

// The games that the studio would update by itself, the best deal first. It waits until an update
// is not wasted on a game that is still fresh, and it leaves a game alone once an update costs
// more than a good part of a new game, since each update of a game costs more than the last.
export function autoUpdateQueue(state: GameState, derived: Derived): Game[] {
  const limit = nextGameCode(state, derived) * AUTO_UPDATE_MAX_COST_SHARE;
  // What the game is worth for each line of the update.
  const deal = (game: Game) => (game.size * game.quality * game.appeal) / updateCode(game, derived);
  return liveGames(state)
    .filter(
      (game) => game.freshness < AUTO_UPDATE_BELOW_FRESHNESS && updateCode(game, derived) <= limit,
    )
    .toSorted((a, b) => deal(b) - deal(a));
}

// The share of the new code that goes to updates right now, from 0 to 1. Nothing is taken while no
// game needs an update, or while the code set aside already pays for every game that does.
export function autoUpdateShare(state: GameState, derived: Derived): number {
  if (!autoUpdatesRunning(state)) {
    return 0;
  }
  const needed = autoUpdateQueue(state, derived).reduce(
    (sum, game) => sum + updateCode(game, derived),
    0,
  );
  return state.autoUpdate.pool < needed ? state.autoUpdate.share / 100 : 0;
}

// Lines of code per second that reach the pile: what is written, less what automatic updates set
// aside. This is how fast the number on the screen goes up. Bugs and everything else that counts
// lines still go by codeRate, since those lines are written all the same.
export function codeKeptRate(state: GameState, derived: Derived): number {
  return (
    codeRate(state, derived) * (1 - autoUpdateShare(state, derived)) +
    autoClickLines(state, derived)
  );
}

// Ships the updates that the code set aside can pay for.
export function runAutoUpdates(state: GameState, derived: Derived): void {
  if (!autoUpdatesRunning(state)) {
    return;
  }
  for (const game of autoUpdateQueue(state, derived)) {
    const cost = updateCode(game, derived);
    if (cost > state.autoUpdate.pool) {
      // Wait for the best deal and do not spend the code on a worse one.
      return;
    }
    state.autoUpdate.pool -= cost;
    shipUpdate(state, game);
  }
}
