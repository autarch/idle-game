import { ACHIEVEMENTS } from "../content/achievements";
import { addLog } from "../log";
import { hasFlag } from "../state";
import type { System } from "./types";

export const achievementsSystem: System = {
  id: "achievements",
  run: (state) => {
    for (const { id, name, when } of ACHIEVEMENTS) {
      if (state.achievements[id] === undefined && when(state)) {
        state.achievements[id] = state.time;
        if (hasFlag(state, "achievements")) {
          addLog(state, `Achievement: ${name}.`, "achievement");
        }
      }
    }
  },
};
