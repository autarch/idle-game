import { options, type VNode } from "preact";
import { renderToString } from "preact-render-to-string";
import type { Command } from "../sim/commands";
import type { GameHandle } from "./types";

// For tests. There is no DOM in them, so this takes the buttons as they are drawn and calls their
// real click handler.

interface ButtonProps {
  "aria-label"?: string;
  onClick?: (event: unknown) => void;
}

// Draws a page and presses the button with this label. Gives back the commands that were sent.
export function press(draw: (game: GameHandle) => VNode, label: string | RegExp): Command[] {
  const buttons: ButtonProps[] = [];
  const sent: Command[] = [];
  const game = {
    dispatch: (command: Command) => {
      sent.push(command);
      return true;
    },
  } as unknown as GameHandle;
  const before = options.vnode;
  options.vnode = (vnode) => {
    if ((vnode.type as unknown) === "button") {
      buttons.push(vnode.props as ButtonProps);
    }
    before?.(vnode);
  };
  try {
    renderToString(draw(game));
  } finally {
    options.vnode = before;
  }
  const found = buttons.filter(({ "aria-label": name = "" }) =>
    typeof label === "string" ? name === label : label.test(name),
  );
  if (found.length !== 1) {
    throw new Error(`${found.length} buttons are called ${label}`);
  }
  found[0]?.onClick?.({ detail: 0, currentTarget: null });
  return sent;
}
