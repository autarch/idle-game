import { reached } from "../state";
import type { RepeatableDef } from "./types";

export const CODERS: readonly RepeatableDef[] = [
  {
    id: "autoCoder",
    name: "Auto coder",
    description: "Writes 1 line of code per second.",
    flavor: "It is a script. Nobody reviews it.",
    baseCost: { cash: 8 },
    costGrowth: 1.15,
    visibleWhen: (state) => reached(state, "coderRevealed"),
    effect: (derived, count) => {
      derived.codePerSecond += count;
    },
  },
];
