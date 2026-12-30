import type { GameState } from "../sim/state";
import { reachedAt } from "./milestoneTime";
import { pitchWaits } from "./phase2/Pitches";
import { charterWaits } from "./phase3/Charters";
import { NEW_SECONDS } from "./shared/NewTag";
import type { PanelDef, TabId } from "./types";
import { label } from "./words";

// In the order they are drawn. A tab with nothing in it is left out.
// Only phase 3 has a "stack" tab. It is first, since it is where phase 3 happens.
const TABS: readonly [TabId, string | ((state: GameState) => string)][] = [
  [
    "stack",
    (state) => (state.recursion.depth > 1 ? "Stack" : state.recursion.open ? "Players" : "Now"),
  ],
  ["portfolio", "Portfolio"],
  ["machine", "Machine"],
  ["staff", "Staff"],
  ["market", "Market"],
  ["numbers", "Numbers"],
];

export interface Tab {
  id: TabId;
  name: string;
  isNew: boolean;
  // What waits in there for the player, if anything does.
  waits: string | undefined;
}

function waitsIn(state: GameState, id: TabId): string | undefined {
  if (id === "stack" && charterWaits(state)) {
    return "a charter waits";
  }
  return id === "portfolio" && pitchWaits(state) ? "a pitch waits" : undefined;
}

export function tabsFor(state: GameState, panels: readonly PanelDef[]): Tab[] {
  return TABS.map(([id, name]) => {
    const inside = panels.filter((panel) => panel.tab === id);
    const isNew = inside.some(
      ({ since }) => since !== undefined && state.time - reachedAt(state, since) < NEW_SECONDS,
    );
    const text = typeof name === "string" ? name : name(state);
    const waits = waitsIn(state, id);
    return { id, name: label(state, text), isNew, waits, filled: inside.length > 0 };
  }).filter(({ filled }) => filled);
}
