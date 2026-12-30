import type { FunctionComponent } from "preact";
import type { Command } from "../sim/commands";
import type { MilestoneId } from "../sim/content/milestones";
import type { Derived } from "../sim/derived";
import type { StudioRates } from "../sim/rates";
import type { GameState } from "../sim/state";
import type { EngineHistory, PlayerHistory, StudioHistory } from "./history";
import type { Prefs } from "./prefs";

// Everything the UI can do to the running game. main.tsx makes the real one.
export interface GameHandle {
  // Returns false if the command was not allowed.
  dispatch: (command: Command) => boolean;
  exportSave: () => string;
  // Returns what went wrong, or null if it worked.
  importSave: (text: string) => string | null;
  hardReset: () => void;
  // What went wrong with loading and saving, for the player to read.
  problems: () => readonly string[];
  // The text of a save that would not load, so the player can keep it.
  brokenSave: () => string | null;
  discardBrokenSave: () => void;
}

// What App itself needs. It works out the rest of PanelProps once per draw.
export interface AppProps {
  state: GameState;
  game: GameHandle;
  // This page took the place of an older run while the player was there.
  newRun?: boolean;
  // The player shipped the game a moment ago, and this is the first look at the next run.
  justShipped?: boolean;
  onShipSeen?: () => void;
  // The tab to start on, for the tests. The page picks one by itself.
  firstTab?: TabId;
}

// Panels get everything through these props, never from a global. That lets phase 3 draw the same
// panels again for a studio inside a game.
export interface PanelProps extends AppProps {
  derived: Derived;
  rates: StudioRates;
  history: PlayerHistory;
  engineHistory: EngineHistory;
  studioHistory: StudioHistory;
  prefs: Prefs;
  setPrefs: (change: Partial<Prefs>) => void;
}

export type TabId = "stack" | "portfolio" | "machine" | "staff" | "market" | "numbers";

export interface PanelDef {
  id: string;
  // "always" is the top of the middle column. It stays there whichever tab is open.
  area: "actions" | "always" | "games" | "feed" | "build" | "footer";
  visibleWhen: (state: GameState) => boolean;
  Component: FunctionComponent<PanelProps>;
  // Which tab holds it once the player has researched tabs. Only for the "games" area.
  tab?: TabId;
  // What made it show up. Its tab gets a "new" mark for a while.
  since?: MilestoneId;
}
