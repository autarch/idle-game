import { closeKeepsakes } from "../keepsakes";
import type { System } from "./types";

// Takes the card away once the first game of the run is out. It has no `needs`: a game only ships
// when somebody presses the button, so there is nothing here that could happen behind a player's
// back.
export const keepsakesSystem: System = {
  id: "keepsakes",
  run: (state) => {
    closeKeepsakes(state);
  },
};
