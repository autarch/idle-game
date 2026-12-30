import type { GameState } from "../state";
import { type CodeCommand, codeHandlers } from "./code";
import { type DarkPatternCommand, darkPatternHandlers } from "./darkPatterns";
import { type GameCommand, gameHandlers } from "./games";
import { type PitchCommand, pitchHandlers } from "./pitches";
import { type PlatformCommand, platformHandlers } from "./platform";
import {
  type PlatformDarkPatternCommand,
  platformDarkPatternHandlers,
} from "./platformDarkPatterns";
import { type PurchaseCommand, purchaseHandlers } from "./purchases";
import { type RecursionCommand, recursionHandlers } from "./recursion";
import { type StudioCommand, studioHandlers } from "./studio";
import type { CommandHandlers } from "./types";

// To add a file of commands, add its type and its handlers here. Leaving out the handlers is a type
// error.
export type Command =
  | CodeCommand
  | GameCommand
  | PurchaseCommand
  | StudioCommand
  | DarkPatternCommand
  | PlatformCommand
  | PitchCommand
  | PlatformDarkPatternCommand
  | RecursionCommand;

const HANDLERS: CommandHandlers<Command> = {
  ...codeHandlers,
  ...gameHandlers,
  ...purchaseHandlers,
  ...studioHandlers,
  ...darkPatternHandlers,
  ...platformHandlers,
  ...pitchHandlers,
  ...platformDarkPatternHandlers,
  ...recursionHandlers,
};

// Every type of command there is, for tests that have to try them all.
export const COMMAND_TYPES = Object.keys(HANDLERS) as Command["type"][];

interface AnyHandler {
  canApply: (state: GameState, command: Command) => boolean;
  apply: (state: GameState, command: Command) => void;
}

// TypeScript can't see that the handler found by a command's type takes that same command, but
// CommandHandlers makes sure of it.
function handlerFor(command: Command): AnyHandler {
  return HANDLERS[command.type] as AnyHandler;
}

// From "Let them go" on, the only thing left to do is to start again, at the very end. It is asked
// here and not in each handler, so that no command that was forgotten can still change the final
// numbers, or put back a part of the page that the shutdown took away.
const stoppedByEnding = (state: GameState, command: Command): boolean =>
  state.ending !== null && command.type !== "startAgain";

// A command can come from anywhere, such as the console or a save of the sliders that was edited by
// hand. One that makes no sense is refused like any other, and never throws.
const isCommand = (command: unknown): command is Command =>
  typeof command === "object" &&
  command !== null &&
  "type" in command &&
  typeof command.type === "string" &&
  Object.hasOwn(HANDLERS, command.type);

export function canApply(state: GameState, command: Command): boolean {
  return (
    isCommand(command) &&
    !stoppedByEnding(state, command) &&
    handlerFor(command).canApply(state, command)
  );
}

// Returns false, and changes nothing, if the command is not allowed right now.
export function applyCommand(state: GameState, command: Command): boolean {
  if (!canApply(state, command)) {
    return false;
  }
  handlerFor(command).apply(state, command);
  return true;
}
