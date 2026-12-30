import { useRef } from "preact/hooks";
import { type KeepsakeView, keepsakeInfo } from "../../sim/keepsakes";
import { FOCUS_ON } from "../focus";
import { CommandButton } from "../shared/CommandButton";
import type { AppProps } from "../types";

interface OptionProps extends AppProps {
  option: KeepsakeView;
  onDone: () => void;
}

function Option({ state, game, option, onDone }: OptionProps) {
  const { id, name, description, effects } = option;
  return (
    <li class="keepsake">
      <h3>{name}</h3>
      <p>{description}</p>
      <ul>
        {effects.map((text, index) => (
          <li key={text}>
            {index === effects.length - 1 && <b>The price: </b>}
            {text}
          </li>
        ))}
      </ul>
      <CommandButton
        state={state}
        game={game}
        command={{ type: "chooseKeepsake", id }}
        label={`Keep ${name}`}
        onDone={onDone}
      >
        Keep this
      </CommandButton>
    </li>
  );
}

// The one thing that came along from the run before. It is on the plain first page, next to the
// button that writes code and never above it, so that the button stays put when this goes away.
export function Keepsakes({ state, game }: AppProps) {
  const section = useRef<HTMLElement>(null);
  const { open, title, prompt, options } = keepsakeInfo(state);
  if (!open) {
    return null;
  }
  // The buttons leave the page with the pick, and the browser would drop the focus with them.
  const onDone = () => {
    const app = section.current?.closest(".app");
    app?.querySelector<HTMLElement>(FOCUS_ON.newRun ?? "")?.focus({ preventScroll: true });
  };
  return (
    <section class="panel keepsakes" ref={section}>
      <h2>{title}</h2>
      <p>{prompt}</p>
      <ul class="keepsake-list">
        {options.map((option) => (
          <Option key={option.id} state={state} game={game} option={option} onDone={onDone} />
        ))}
      </ul>
    </section>
  );
}
