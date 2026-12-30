import type { ComponentChildren } from "preact";
import { useRef, useState } from "preact/hooks";
import { type Command, canApply } from "../../sim/commands";
import { hasFlag } from "../../sim/state";
import type { AppProps } from "../types";

const FLOAT_MS = 900;
const MAX_FLOATS = 12;
// Fast clicks land on the same spot, so the numbers spread out to stay readable.
const SPREAD_PX = 28;

interface Float {
  id: number;
  text: string;
  x: number;
  y: number;
}

interface Props extends AppProps {
  command: Command;
  children: ComponentChildren;
  class?: string;
  label?: string;
  // The id of an element with more to say. Numbers that change belong there and not in the label.
  describedBy?: string;
  // How close the player is to being able to press this, from 0 to 1. Drawn once they have progress
  // bars.
  progress?: number;
  // What flies out of the button on a click, once they have juice.
  float?: string;
  // The key that presses this, once they have hotkeys. See useHotkeys().
  hotkey?: string;
  // For a button that is a switch.
  pressed?: boolean;
  onDone?: () => void;
}

// A button for one command. It is disabled whenever the sim would refuse the command.
export function CommandButton({
  state,
  game,
  command,
  children,
  class: extraClass = "",
  label,
  describedBy,
  progress,
  float,
  hotkey,
  pressed,
  onDone,
}: Props) {
  const [floats, setFloats] = useState<Float[]>([]);
  const nextFloat = useRef(0);

  const addFloat = (event: MouseEvent, button: HTMLButtonElement, text: string) => {
    const box = button.getBoundingClientRect();
    // A click from the keyboard has no position.
    const fromPointer = event.detail > 0;
    const id = nextFloat.current++;
    const drift = (Math.random() - 0.5) * 2 * SPREAD_PX;
    const x = (fromPointer ? event.clientX - box.left : box.width / 2) + drift;
    const y = fromPointer ? event.clientY - box.top : box.height / 2;
    setFloats((old) => [...old.slice(1 - MAX_FLOATS), { id, text, x, y }]);
    setTimeout(() => setFloats((old) => old.filter((one) => one.id !== id)), FLOAT_MS);
  };

  return (
    <button
      type="button"
      class={`command ${extraClass}`}
      aria-label={label}
      aria-describedby={describedBy}
      aria-pressed={pressed}
      data-hotkey={hotkey}
      // Not `disabled`, since that throws the keyboard focus away. The sim refuses the click.
      aria-disabled={canApply(state, command) ? undefined : true}
      onClick={(event) => {
        if (!game.dispatch(command)) {
          return;
        }
        if (float !== undefined && hasFlag(state, "juice")) {
          addFloat(event, event.currentTarget, float);
        }
        onDone?.();
      }}
      onKeyDown={(event) => {
        // Holding down Enter would otherwise click about 30 times per second.
        if (event.repeat && event.key === "Enter") {
          event.preventDefault();
        }
      }}
    >
      {progress !== undefined && progress < 1 && hasFlag(state, "progressBars") && (
        <span class="button-fill" aria-hidden="true">
          <span style={{ transform: `scaleX(${Math.max(0, progress)})` }} />
        </span>
      )}
      <span class="button-text">{children}</span>
      {hotkey !== undefined && hasFlag(state, "hotkeys") && (
        <span class="key" aria-hidden="true">
          {hotkey}
        </span>
      )}
      {floats.map(({ id, text, x, y }) => (
        <span key={id} class="float" aria-hidden="true" style={{ left: `${x}px`, top: `${y}px` }}>
          {text}
        </span>
      ))}
    </button>
  );
}
