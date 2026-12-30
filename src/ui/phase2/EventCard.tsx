import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { EVENT_ANSWER_SECONDS, EVENTS_BY_ID } from "../../sim/content/events";
import { eventSecondsLeft, secondsOfIncome } from "../../sim/platform";
import type { OpenEvent } from "../../sim/state";
import { costProgress } from "../afford";
import { formatMoney } from "../format";
import { Bar } from "../shared/Bar";
import { CommandButton } from "../shared/CommandButton";
import type { PanelProps } from "../types";

export const EVENT_KEYS = ["J", "K", "L"];

// Something that shows up by itself must not push a button away from under the pointer, and must not
// lie on top of one either. So on a wide screen it takes the place of the log, which has nothing to
// press. Other screens have no such place, so there it starts as a strip along the bottom edge.
const WIDE = "(min-width: 76rem) and (min-height: 36rem)";
const startsFolded = () => globalThis.matchMedia?.(WIDE).matches === false;

export function EventCard({ state, game, derived, event }: PanelProps & { event: OpenEvent }) {
  const [folded, setFolded] = useState(startsFolded);
  const card = useRef<HTMLElement>(null);
  // The card takes the focus with it when it goes. The log says how it ended, so go there. It can be
  // hidden for as long as the card is on the page, so wait until that is gone.
  useLayoutEffect(() => {
    const element = card.current;
    const log = element?.closest(".app")?.querySelector<HTMLElement>(".log-panel");
    return () => {
      if (element?.contains(document.activeElement)) {
        setTimeout(() => log?.focus({ preventScroll: true }));
      }
    };
  }, []);
  const def = EVENTS_BY_ID.get(event.event);
  if (def === undefined) {
    return null;
  }
  const left = Math.max(0, eventSecondsLeft(state, event));
  return (
    <section
      ref={card}
      class={`event-card event-${def.mood} ${folded ? "event-folded" : ""}`}
      aria-label={def.title}
    >
      <button
        type="button"
        class="event-head"
        aria-expanded={!folded}
        onClick={() => setFolded(!folded)}
      >
        {/* The strip is all there is of it on a phone, so it has to be read out as well. */}
        <b role={folded ? "alert" : undefined}>{def.title}</b>
        <span class="event-clock">{Math.ceil(left)} s</span>
        <span class="event-fold">{folded ? "open" : "fold"}</span>
      </button>
      <Bar
        value={left / EVENT_ANSWER_SECONDS}
        label="Time left to answer"
        class={left < 15 ? "bar-bad" : ""}
      />
      {!folded && (
        <>
          <p role="alert">{event.text ?? def.text}</p>
          <ul>
            {def.choices.map(({ id, label, effect, cashSeconds }, index) => {
              const cash = secondsOfIncome(state, cashSeconds, derived);
              return (
                <li key={id}>
                  <CommandButton
                    state={state}
                    game={game}
                    command={{ type: "answerEvent", choice: id }}
                    class="event-choice"
                    hotkey={EVENT_KEYS[index]}
                    progress={cash > 0 ? costProgress(state, { cash }) : undefined}
                  >
                    <span>
                      <b>{label}</b>
                      <small>{effect}</small>
                    </span>
                    <span class="event-price">
                      {cash > 0 ? formatMoney(state, cash) : "free"}
                      {index === 0 && <small>if you wait</small>}
                    </span>
                  </CommandButton>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
