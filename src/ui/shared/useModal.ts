import type { RefObject } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";

// Keeps a <dialog> open on top of the page for as long as it is drawn.
export function useModal(): RefObject<HTMLDialogElement | null> {
  const box = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = box.current;
    const before = document.activeElement;
    dialog?.showModal();
    // Focus goes to the box and not to a button, so that somebody who is writing code with the
    // space bar does not press one by accident. They get their button back afterwards.
    dialog?.focus({ preventScroll: true });
    return () => {
      // The rest of the page can't take the focus until the dialog is closed.
      dialog?.close();
      if (before instanceof HTMLElement) {
        before.focus({ preventScroll: true });
      }
    };
  }, []);
  return box;
}
