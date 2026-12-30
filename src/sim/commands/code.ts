import { ENERGY_CLICK_MULT } from "../content/platformDarkPatterns";
import { codePerClick } from "../rates";
import { gainCode } from "../resources";
import { hasFlag } from "../state";
import type { CommandHandlers } from "./types";

export type CodeCommand = { type: "writeCode" };

export const codeHandlers: CommandHandlers<CodeCommand> = {
  writeCode: {
    canApply: () => true,
    apply: (state) => {
      state.stats.clicks += 1;
      const energetic = hasFlag(state, "energy") && state.energy >= 1;
      if (energetic) {
        state.energy -= 1;
      }
      gainCode(state, codePerClick(state) * (energetic ? ENERGY_CLICK_MULT : 1));
    },
  },
};
