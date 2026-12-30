import { type GameState, hasFlag } from "../sim/state";
import { compressText } from "../sim/text";

// The name of something on the page. Once the player has compressed the text of the stack, the
// names on their own page lose their vowels too. Only names go through this, never a sentence that
// the player has to understand to play, and nothing that comes from above.
export function label(state: GameState, text: string): string {
  return hasFlag(state, "compression") ? compressText(text) : text;
}
