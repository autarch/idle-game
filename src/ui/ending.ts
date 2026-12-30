import type { Command } from "../sim/commands";
import { LAST_WORD_SECONDS, STATS_SECONDS, STRIP_ORDER } from "../sim/content/endings";
import type { FlagId } from "../sim/content/flags";
import { finalStats } from "../sim/endings";
import { ENDING_STAGES, type EndingStage, type GameState, hasFlag } from "../sim/state";

// Has the shutdown got to this stage, or past it?
export function endingAt(state: GameState, stage: EndingStage): boolean {
  const now = state.ending?.stage;
  return now !== undefined && ENDING_STAGES.indexOf(now) >= ENDING_STAGES.indexOf(stage);
}

// The sim takes the page apart one flag at a time. Much of the page is not a flag, and has to go
// too, so each such part leaves together with a flag: it stays until the sim is past that flag's
// place in the order. That works the same for a player who never had the flag.
export function strippedPast(state: GameState, flag: FlagId): boolean {
  if (!endingAt(state, "strip")) {
    return false;
  }
  if (state.ending?.stage !== "strip") {
    return true;
  }
  const place = STRIP_ORDER.indexOf(flag);
  return !STRIP_ORDER.slice(0, place + 1).some((each) => hasFlag(state, each));
}

// Seconds since the stage that runs now began.
export function stageSeconds(state: GameState): number {
  return state.ending === null ? 0 : state.time - state.ending.stageAt;
}

// From "Let them go" on, the only thing the player can do is to start again at the very end. Asked
// in one place, so that no button or key that was forgotten can still change the final numbers.
export function allowedInEnding(state: GameState, command: Command): boolean {
  return state.ending === null || command.type === "startAgain";
}

// Both are shares, so that the last screen keeps its rhythm when the sim gives it more time. The
// last word waits for the sim, but never comes sooner than this far into the stage.
const WORD_FROM = 0.6;
// The numbers are all out by this share of the time before the last word. The rest is the pause.
const ROWS_UNTIL = 0.85;

// How many of the final numbers are out, and what the ones above say after them.
export function finalBeat(state: GameState): { rows: number; word: string | null } {
  const { ending } = state;
  if (ending?.stage !== "stats" && ending?.stage !== "over") {
    return { rows: 0, word: null };
  }
  const wordAt = Math.max(LAST_WORD_SECONDS, STATS_SECONDS * WORD_FROM);
  const elapsed = stageSeconds(state);
  const over = ending.stage === "over";
  const said = over || (ending.step > 0 && elapsed >= wordAt);
  const count = finalStats(state).length;
  return {
    rows: over ? count : Math.min(count, Math.floor((elapsed * count) / (wordAt * ROWS_UNTIL))),
    word: said
      ? (state.recursion.messages.findLast(({ from }) => from === "above")?.text ?? null)
      : null,
  };
}
