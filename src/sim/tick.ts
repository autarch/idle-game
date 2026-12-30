import { derive } from "./derived";
import type { GameState } from "./state";
import { SHUTDOWN_SYSTEMS, SYSTEMS } from "./systems";
import type { Presence, System } from "./systems/types";

// Seconds of sim time per tick in live play.
export const STEP = 0.1;
// The largest step that catch-up uses. Every system has to work with this.
export const MAX_STEP = 1;

const RUNS: Readonly<Record<Presence, readonly System[]>> = {
  player: SYSTEMS,
  staff: SYSTEMS.filter(({ needs }) => needs !== "player"),
  nobody: SYSTEMS.filter(({ needs }) => needs === undefined),
};

export function tick(state: GameState, dt: number, presence: Presence = "player"): void {
  // The servers are going off, or are off. The clock only moves while the player watches the
  // shutdown, and never again after it.
  const shutdown = state.ending !== null;
  if (shutdown && (state.ending?.stage === "over" || presence !== "player")) {
    return;
  }
  const context = { dt, derived: derive(state), presence };
  state.time += dt;
  for (const system of shutdown ? SHUTDOWN_SYSTEMS : RUNS[presence]) {
    system.run(state, context);
  }
}
