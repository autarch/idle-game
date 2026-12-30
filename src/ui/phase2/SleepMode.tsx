import { useEffect, useState } from "preact/hooks";
import { engagementRate } from "../../sim/recursion";
import { type GameState, hasFlag } from "../../sim/state";
import { formatNumber } from "../format";
import { useModal } from "../shared/useModal";
import type { PanelProps } from "../types";

const IDLE_MS = 2 * 60 * 1000;
const SIGNS_OF_LIFE = ["pointerdown", "pointermove", "keydown", "wheel"] as const;

// The game goes on behind it. It only looks as if it needs the player.
export function SleepMode(props: PanelProps) {
  const { state } = props;
  const [asleep, setAsleep] = useState(false);
  const on = hasFlag(state, "sleepMode");
  // An ad already waits for the player. Without this the two could end up in either order, and the
  // one on top would not be the one that gets the keys.
  const hasAd = state.ad !== null;
  useEffect(() => {
    if (!on || asleep || hasAd) {
      return;
    }
    let timer = setTimeout(() => setAsleep(true), IDLE_MS);
    const stir = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setAsleep(true), IDLE_MS);
    };
    for (const sign of SIGNS_OF_LIFE) {
      document.addEventListener(sign, stir, { passive: true });
    }
    return () => {
      clearTimeout(timer);
      for (const sign of SIGNS_OF_LIFE) {
        document.removeEventListener(sign, stir);
      }
    };
  }, [on, asleep, hasAd]);

  return on && asleep ? (
    <SleepDialog {...props} covered={hasAd} onWake={() => setAsleep(false)} />
  ) : null;
}

interface SleepDialogProps extends PanelProps {
  // An ad came up on top of it, and gets the keys until it is gone.
  covered: boolean;
  onWake: () => void;
}

// What went on without the player. In phase 3 nobody writes code, and nobody needs the player.
function meanwhile(state: GameState, lines: number): string {
  if (state.phase < 3) {
    return `The studio wrote ${formatNumber(state, lines)} lines in the second it took you to read this.`;
  }
  return state.recursion.open
    ? `Your players played ${formatNumber(state, engagementRate(state))} cycles in the second it took you to read this. None of them looked up.`
    : "Everyone else is. They are all playing.";
}

function SleepDialog({ state, rates, covered, onWake }: SleepDialogProps) {
  const box = useModal();
  useEffect(() => {
    if (covered) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      // Shortcuts of the browser, such as the one for a reload, still have to work.
      if (!event.ctrlKey && !event.metaKey && !event.altKey) {
        // This key only wakes the page. It must not press anything as well.
        event.preventDefault();
      }
      onWake();
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  });

  return (
    <dialog
      ref={box}
      class="sleep-mode"
      aria-label="Are you still there?"
      tabIndex={-1}
      // This is the back gesture on a phone.
      onCancel={onWake}
    >
      <p class="sleep-title">Are you still there?</p>
      <p>It is fine if you are not. {meanwhile(state, rates.code)}</p>
      <button type="button" onClick={onWake}>
        I am still here
      </button>
    </dialog>
  );
}
