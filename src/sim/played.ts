import type { GameState } from "./state";

// How long the player has been at the screen. The clock, the last screen, and the ones above all
// ask here, so that they never show three different numbers.

// Seconds at the screen in this run. The clock stops when the player lets them go: watching the
// shutdown is not play, and the last screen says that its numbers have stopped.
export function timePlayed(state: GameState): number {
  const until = state.ending === null ? state.time : state.ending.startedAt;
  return Math.max(0, until - state.stats.offlineSeconds);
}

// The same over every run since the player last started from nothing.
export function timePlayedInAll(state: GameState): number {
  return state.legacy.seconds + timePlayed(state);
}
