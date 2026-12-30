import type { RefObject } from "preact";
import { useEffect } from "preact/hooks";

// A key presses whichever button on the page has it in `data-hotkey`. So a button in a closed tab
// has no key, and a button that the sim refuses stays refused.
export function useHotkeys(root: RefObject<HTMLElement | null>, on: boolean): void {
  useEffect(() => {
    if (!on) {
      return;
    }
    const press = (event: KeyboardEvent) => {
      const { target } = event;
      const typing =
        target instanceof HTMLElement &&
        target.closest("input:not([type=range], [type=checkbox]), textarea, select");
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || typing) {
        return;
      }
      // An ad or the sleep screen covers the page, and click() works on what is behind it. The focus
      // says nothing here, since a click next to a dialog takes the focus out of it.
      if (event.defaultPrevented || root.current?.querySelector("dialog[open]")) {
        return;
      }
      const buttons = root.current?.querySelectorAll<HTMLElement>("[data-hotkey]") ?? [];
      for (const button of buttons) {
        // checkVisibility() is false for what is inside a folded <details>.
        if (button.dataset.hotkey === event.key.toUpperCase() && button.checkVisibility()) {
          event.preventDefault();
          button.click();
          return;
        }
      }
    };
    document.addEventListener("keydown", press);
    return () => document.removeEventListener("keydown", press);
  }, [root, on]);
}
