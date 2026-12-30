import type { GameState } from "../sim/state";
import { phase1Panels } from "./phase1";
import { phase2Panels } from "./phase2";
import { phase3Panels } from "./phase3";
import { sharedPanels } from "./shared";
import type { PanelDef } from "./types";

// Each phase has a list with every panel on its page. Within an area they are drawn in that order.
const PAGES: Readonly<Record<GameState["phase"], readonly PanelDef[]>> = {
  1: [...sharedPanels, ...phase1Panels],
  2: phase2Panels,
  3: phase3Panels,
};

export const visiblePanels = (state: GameState): PanelDef[] =>
  PAGES[state.phase].filter((panel) => panel.visibleWhen(state));
