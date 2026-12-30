import { useLayoutEffect, useRef } from "preact/hooks";
import type { GameState, StackMessage } from "../../sim/state";
import { endingAt, finalBeat } from "../ending";

// Tells the page how high a strip is, so that what sticks to the same edge can make room for it.
// Only for something that is there when it is first drawn, since the effect runs just once.
function useHeight(name: string) {
  const strip = useRef<HTMLDetailsElement>(null);
  useLayoutEffect(() => {
    const element = strip.current;
    const root = element?.closest<HTMLElement>(".app");
    if (element === null || root === null || root === undefined) {
      return;
    }
    const observer = new ResizeObserver(() => {
      root.style.setProperty(name, `${element.offsetHeight}px`);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      root.style.removeProperty(name);
    };
  }, [name]);
  return strip;
}

interface StripProps {
  // The newest is last, and there is at least one.
  messages: readonly StackMessage[];
  class: string;
  height: string;
  // Who sent it, if the page knows.
  sender?: (message: StackMessage) => string;
}

// The newest message, with the older ones folded away behind it. It has no heading and no name:
// where it is on the page is all that it says about where it came from.
function Strip({ messages, class: name, height, sender }: StripProps) {
  const strip = useHeight(height);
  const latest = messages.at(-1);
  if (latest === undefined) {
    return null;
  }
  const earlier = messages.slice(0, -1).toReversed();
  const from = sender?.(latest);
  return (
    <details class={`message-strip ${name}`} ref={strip}>
      <summary>
        {/* The key lets each new one arrive. Announcer reads it out. */}
        <span key={latest.id} class="message-now">
          {latest.text}
          {from !== undefined && <span class="message-from"> {from}</span>}
        </span>
        {earlier.length > 0 && <span class="message-count">{earlier.length} earlier</span>}
      </summary>
      {earlier.length > 0 && (
        <ol class="message-earlier">
          {earlier.map((message) => (
            <li key={message.id}>
              {message.text}
              {sender !== undefined && <span class="message-from"> {sender(message)}</span>}
            </li>
          ))}
        </ol>
      )}
    </details>
  );
}

const from = (state: GameState, side: StackMessage["from"]) =>
  state.recursion.messages.filter((message) => message.from === side);

// Reads each new message out. Screen readers follow a region that was there before its text
// changed, and tend to miss one that comes with its text, as the strips do. So this one is on the
// page from the first moment of phase 3, empty or not.
export function Announcer({ state }: { state: GameState }) {
  const latest = state.recursion.messages.at(-1);
  const { word } = finalBeat(state);
  // The last word is in the list a little before the page shows it.
  const text = endingAt(state, "stats")
    ? word
    : latest?.from === "below"
      ? `${latest.text} ${belowName(latest)}`
      : latest?.text;
  return (
    <p class="visually-hidden announcer" role="status">
      {text}
    </p>
  );
}

const belowName = ({ depth }: StackMessage) => `depth ${depth}`;

// What the studio one layer up writes about the player. It is on the outside of the page, above
// the title, and it does not use the page's own colors or type, because it is not part of the
// page. The last thing it says is set in the middle of the last screen, see FinalStats.
export function FromAbove({ state }: { state: GameState }) {
  if (endingAt(state, "stats")) {
    return null;
  }
  const messages = from(state, "above");
  return messages.length === 0 ? null : (
    <Strip messages={messages} class="from-above" height="--above-height" />
  );
}

// What the studios in the stack write. It comes up from the lower edge, in the plain type of a
// first screen, because that is what they have. It stops when their servers do.
export function FromBelow({ state }: { state: GameState }) {
  const messages = from(state, "below");
  if (messages.length === 0 || endingAt(state, "people")) {
    return null;
  }
  return <Strip messages={messages} class="from-below" height="--from-below" sender={belowName} />;
}
