import {
  AUTO_UPDATE_BELOW_FRESHNESS,
  AUTO_UPDATE_CLOSE_DEAL,
  AUTO_UPDATE_GOOD_WORTH,
  AUTO_UPDATE_MAX_COST_SHARE,
  AUTO_UPDATE_RAISE_AT,
  KEPT_PER_UPDATE,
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
  ideaParts,
  keptChurnMult,
  liveGames,
  nextGameCode,
  nextGameQuality,
  regularsShare,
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
  game.kept = Math.min(1, game.kept + KEPT_PER_UPDATE);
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

// How good the next update of a game is next to a new game, for each line of code. 1 is as good,
// and 2 is twice as good. It counts the players that each would bring and how long they stay. It
// does not count what else a new game or a regular brings, so it is a guide and not the last word.
export function updateWorth(state: GameState, game: Game, derived: Derived): number {
  const gained = Math.min(1, game.freshness + UPDATE_FRESHNESS) - game.freshness;
  const kept = Math.min(1, game.kept + KEPT_PER_UPDATE);
  const update =
    (gained * game.quality * game.appeal) / keptChurnMult({ kept }) / updateCode(game, derived);
  return update / (nextGameQuality(state) / nextGameCode(state, derived));
}

// The games that the studio would update by itself, in the order it would do them. It waits until
// an update is not wasted on a game that is still fresh. It does not ask if the update is a good
// deal: the studio spends what it is given, and only leaves a game alone once an update costs more
// than AUTO_UPDATE_MAX_COST_SHARE new games.
//
// The order, in plain words: the best deal first, and when deals are close, the staler game first.
// "Close" is within AUTO_UPDATE_CLOSE_DEAL of the best deal that is still waiting. After each pick
// the same question is asked of the games that are left. Games that are equal in both go by age,
// oldest first, so the order is the same every time and needs no luck.
export function autoUpdateQueue(state: GameState, derived: Derived): Game[] {
  const limit = nextGameCode(state, derived) * AUTO_UPDATE_MAX_COST_SHARE;
  const waiting = liveGames(state)
    .filter(
      (game) => game.freshness < AUTO_UPDATE_BELOW_FRESHNESS && updateCode(game, derived) <= limit,
    )
    .map((game) => ({ game, worth: updateWorth(state, game, derived) }))
    // The sort is stable, and liveGames is oldest first.
    .toSorted((a, b) => b.worth - a.worth);
  const queue: Game[] = [];
  while (waiting.length > 0) {
    const close = (waiting[0]?.worth ?? 0) * (1 - AUTO_UPDATE_CLOSE_DEAL);
    let pick = 0;
    for (let i = 1; i < waiting.length; i++) {
      const each = waiting[i];
      const best = waiting[pick];
      if (each === undefined || best === undefined || each.worth < close) {
        break;
      }
      if (each.game.freshness < best.game.freshness) {
        pick = i;
      }
    }
    const [picked] = waiting.splice(pick, 1);
    if (picked !== undefined) {
      queue.push(picked.game);
    }
  }
  return queue;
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

// What the line under the share slider says. "lower" when the next update in line is a worse deal
// than a new game: the studio has more code for updates than it has good updates. "raise" when
// two or more good ones wait.
export type AutoUpdateAdvice = "raise" | "lower" | "steady";

// Everything the screen needs to show next to the switch and the slider for automatic updates.
export interface AutoUpdateInfo {
  // The share of all players who are regulars, from 0 to 1, and the ideas they send each second.
  regulars: number;
  regularsIdeas: number;
  // Games that wait for an update, and how many of those updates beat a new game.
  waiting: number;
  goodWaiting: number;
  // The update that ships next, what it costs, and how good a deal it is next to a new game.
  next: { game: Game; cost: number; worth: number } | null;
  advice: AutoUpdateAdvice;
}

export function autoUpdateInfo(state: GameState, derived: Derived): AutoUpdateInfo {
  const queue = autoUpdateQueue(state, derived);
  const [first] = queue;
  const next =
    first === undefined
      ? null
      : {
          game: first,
          cost: updateCode(first, derived),
          worth: updateWorth(state, first, derived),
        };
  const goodWaiting = queue.filter(
    (game) => updateWorth(state, game, derived) >= AUTO_UPDATE_GOOD_WORTH,
  ).length;
  const advice: AutoUpdateAdvice =
    next !== null && next.worth < AUTO_UPDATE_GOOD_WORTH
      ? "lower"
      : goodWaiting >= AUTO_UPDATE_RAISE_AT
        ? "raise"
        : "steady";
  return {
    regulars: regularsShare(state),
    regularsIdeas: ideaParts(state, derived).regulars,
    waiting: queue.length,
    goodWaiting,
    next,
    advice,
  };
}

// Ships the updates that the code set aside can pay for.
export function runAutoUpdates(state: GameState, derived: Derived): void {
  if (factoryRuns(state) && state.autoUpdate.pool > 0) {
    // The factory has no updates to ship, so what was set aside for them goes back on the pile.
    state.resources.code += state.autoUpdate.pool;
    state.autoUpdate.pool = 0;
  }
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
