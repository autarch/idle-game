import type { Derived } from "../derived";
import type { GameState } from "../state";

// Who is around during a tick. "player" is normal play. "staff" is the first part of offline time,
// when the player is gone but the studio still works. "nobody" is the rest of offline time.
export type Presence = "player" | "staff" | "nobody";

export interface TickContext {
  // Seconds in this step. This is STEP in live play and up to MAX_STEP when catching up, so use
  // Math.exp(-rate * dt) for decay and happened() for random events.
  dt: number;
  // Worked out once, at the start of the tick.
  derived: Derived;
  // For the few systems that always run and still do something else when the player is away.
  presence: Presence;
}

export interface System {
  id: string;
  // Who has to be around for this to run. Things that need the player to react, like ads, need the
  // player. Leave it out for a system that always runs.
  needs?: "player" | "staff";
  run: (state: GameState, context: TickContext) => void;
}
