import type { RefObject } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { isOver } from "../sim/recursion";
import type { GameState } from "../sim/state";
import { endingAt } from "./ending";

export type Moment = "play" | "newRun" | "card" | "shutdown" | "over";

const HEADING = ".page-header h1";
// Where the keyboard goes when a moment begins. The button that led there is gone by then, and
// the browser would send the focus back to the top of the document without a word.
export const FOCUS_ON: Readonly<Record<Moment, string | null>> = {
  play: null,
  newRun: ".write-code",
  // The card takes the focus by itself.
  card: null,
  shutdown: HEADING,
  over: ".start-again",
};

// `newRun` is for a page that took the place of an older run, and not for one that was loaded.
export function momentOf(state: GameState, newRun: boolean, card: boolean): Moment {
  if (state.ending !== null) {
    return isOver(state) ? "over" : "shutdown";
  }
  if (card) {
    return "card";
  }
  return newRun ? "newRun" : "play";
}

export function useMomentFocus(
  root: RefObject<HTMLElement | null>,
  state: GameState,
  moment: Moment,
): void {
  useLayoutEffect(() => {
    const target = FOCUS_ON[moment];
    if (target !== null) {
      // The last button may be below the edge of a small window, and has to be seen.
      root.current?.querySelector<HTMLElement>(target)?.focus({ preventScroll: moment !== "over" });
    }
  }, [root, moment]);

  // The shutdown takes away tabs, settings, and folds, and one of them may have the focus. Only an
  // element that left the page counts, since a click on nothing also takes the focus away, and
  // that is what the player wanted.
  const last = useRef<Element | null>(null);
  useLayoutEffect(() => {
    if (moment === "shutdown" && last.current?.isConnected === false) {
      const { activeElement } = document;
      if (activeElement === null || activeElement === document.body) {
        root.current?.querySelector<HTMLElement>(HEADING)?.focus({ preventScroll: true });
      }
    }
    last.current = document.activeElement;
  });

  // The page gets much shorter here, and the player may be far down in what is no longer there.
  const bare = endingAt(state, "stats");
  useLayoutEffect(() => {
    if (bare) {
      window.scrollTo(0, 0);
    }
  }, [bare]);
}
