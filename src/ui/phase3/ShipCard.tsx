import { useEffect, useRef } from "preact/hooks";
import { TITLE_SUFFIX } from "../../sim/content/endings";
import { legacySpeed } from "../../sim/derived";
import { gameTitle } from "../../sim/endings";
import type { GameState } from "../../sim/state";
import { useModal } from "../shared/useModal";

// Long enough to read the title twice. ship-card in phase3.css fades over the same time.
const CARD_MS = 6000;

// The beat between two runs. The game was shipped a moment ago, and the new one is already
// running behind this, with its first button pressing itself.
export function ShipCard({ state, onDone }: { state: GameState; onDone: () => void }) {
  const box = useModal();
  // The page is drawn again ten times a second, with a new function each time. The clock must
  // not start again with it.
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const timer = setTimeout(() => done.current(), CARD_MS);
    return () => clearTimeout(timer);
  }, []);
  const { runs, achievements } = state.legacy;
  const faster = Math.round((legacySpeed(state) - 1) * 100);
  return (
    <dialog ref={box} class="ship-card" aria-label="Shipped" tabIndex={-1} onCancel={onDone}>
      <p class="ship-word">Shipped.</p>
      <h1>
        {gameTitle(state, runs - 1)}
        <span class="ship-suffix">{TITLE_SUFFIX}</span>
      </h1>
      <p class="ship-kept">
        Run {runs + 1}. {achievements.length} achievements kept.
        {faster > 0 && ` Everything is made ${faster}% faster.`}
      </p>
      <button type="button" onClick={onDone}>
        Begin
      </button>
    </dialog>
  );
}
