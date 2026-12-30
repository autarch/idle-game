import { useRef } from "preact/hooks";
import { ENERGY_CLICK_MULT } from "../../sim/content/platformDarkPatterns";
import { codePerClick } from "../../sim/rates";
import { autoClickRate } from "../../sim/recursion";
import { hasFlag, ownedCount } from "../../sim/state";
import { formatAmount } from "../format";
import type { PanelProps } from "../types";
import { label } from "../words";
import { CommandButton } from "./CommandButton";

// Changes between "a" and "b" each time the value does. An animation whose name changes starts
// again, so this replays one without taking the element off the page, which would lose the focus.
function useFlip(value: number): "a" | "b" {
  const seen = useRef({ value, side: false });
  if (seen.current.value !== value) {
    seen.current = { value, side: !seen.current.side };
  }
  return seen.current.side ? "a" : "b";
}

// A whole button that changes shade more often than this in a second is a flashing light. Past
// it, only the small pointer on the button still moves.
const MOST_FLASHES = 3;

// The first button of the game. Once the studio has built an auto clicker, the page presses it by
// itself, and the button shows each of those presses. The player can still press it too.
export function WriteCodeButton({ state, game, derived }: PanelProps) {
  const energetic = hasFlag(state, "energy") && state.energy >= 1;
  const perClick = codePerClick(state, derived) * (energetic ? ENERGY_CLICK_MULT : 1);
  const text = formatAmount(state, perClick);
  const itself = hasFlag(state, "autoClicker") && state.ending === null;
  const side = useFlip(state.stats.autoClicks);
  const fast = autoClickRate(state, derived) > MOST_FLASHES;
  return (
    <CommandButton
      state={state}
      game={game}
      command={{ type: "writeCode" }}
      class={`write-code ${itself ? `self-clicking self-click-${side} ${fast ? "self-fast" : ""}` : ""}`}
      hotkey="C"
      float={`+${text}`}
    >
      {label(state, "Write code")}
      <small>
        +{text} {text === "1" ? "line" : "lines"}
      </small>
      {itself && <span class="self-cursor" aria-hidden="true" />}
      {itself && ownedCount(state, "autoClickerAgain") > 0 && (
        <span class="self-cursor self-cursor-again" aria-hidden="true" />
      )}
    </CommandButton>
  );
}
