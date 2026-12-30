import type { GameState } from "../state";

interface CommandHandler<C> {
  // Must not change the state.
  canApply: (state: GameState, command: C) => boolean;
  // Only called when canApply is true.
  apply: (state: GameState, command: C) => void;
}

// One handler for each command type in the union C.
export type CommandHandlers<C extends { type: string }> = {
  [T in C["type"]]: CommandHandler<Extract<C, { type: T }>>;
};
