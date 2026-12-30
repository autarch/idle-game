import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";

// What the cards that ask the player to pick one of a few have in common. The looks are the
// `.pitch` rules in phase2.css.

// One thing that a card does. The mark and the hidden word are there so that good and bad can be
// told apart without color.
export function Effect({ good, children }: { good: boolean; children: ComponentChildren }) {
  return (
    <li class={good ? "good" : "bad"}>
      <b aria-hidden="true">{good ? "✓" : "✗"}</b>
      <span>
        <span class="visually-hidden">{good ? "Good: " : "Bad: "}</span>
        {children}
      </span>
    </li>
  );
}

// The cards leave the page when one is picked, by the player or by the Generator. The browser
// would then drop the keyboard at the top of the document without a word, so it goes to the
// heading of the section, which stays. Only a focus that was on a card counts, since a click on
// nothing is what the player wanted. The heading must be a child of the section, and the buttons
// need the class `pitch-pick`. A section that leaves the page together with its cards has no
// heading left, and says with `elsewhere` what stays.
export function useFocusAfterPick(waiting: boolean, elsewhere?: () => HTMLElement | null) {
  const heading = useRef<HTMLHeadingElement>(null);
  const last = useRef<Element | null>(null);
  const wasInside = useRef(false);
  // The page is drawn a few times a second, so a quick press can come before any drawing has seen
  // where the focus was. The press itself is remembered for that.
  const picked = useRef(false);
  useLayoutEffect(() => {
    const { activeElement } = document;
    const dropped = activeElement === null || activeElement === document.body;
    const left = wasInside.current && last.current?.isConnected === false;
    if (!waiting && dropped && (picked.current || left)) {
      (heading.current ?? elsewhere?.())?.focus({ preventScroll: true });
    }
    if (!waiting) {
      picked.current = false;
    }
    last.current = document.activeElement;
    wasInside.current = heading.current?.parentElement?.contains(document.activeElement) === true;
  });
  const onClickCapture = (event: Event) => {
    if (event.target instanceof Element && event.target.closest(".pitch-pick") !== null) {
      picked.current = true;
    }
  };
  return { heading, onClickCapture };
}
