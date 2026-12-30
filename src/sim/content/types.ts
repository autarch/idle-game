import type { Derived } from "../derived";
import type { Cost } from "../resources";
import type { GameState } from "../state";
import type { FlagId } from "./flags";

interface PurchaseBase {
  // Saves store this, so never rename one. It must be unique across every table.
  id: string;
  name: string;
  // What it does, in plain words. The joke goes in flavor.
  description: string;
  flavor?: string;
  // Can the player see it yet? It should not go back to false, so look at milestones, flags, and
  // owned counts here, not at a resource that can go down.
  visibleWhen: (state: GameState) => boolean;
  // Any rule on top of being visible and having enough to pay the cost.
  canBuy?: (state: GameState) => boolean;
  // What to tell the player while canBuy says no.
  blockedText?: string;
  // Changes the multipliers and rates. This runs every tick, on a fresh Derived, with the count the
  // player owns. It must depend on nothing else, or a loaded save will not act the same.
  effect?: (derived: Derived, count: number) => void;
}

// Something you buy once, like research.
export interface OneOffDef extends PurchaseBase {
  cost: Cost;
  // Turned on when bought, and again each time a save that owns it is loaded.
  flags?: readonly FlagId[];
  // A line for the log when it is bought.
  log?: string;
  // For a change that can't be worked out from what is owned, like moving to the next phase. It runs
  // once, at the time of purchase, and never on load.
  onBuy?: (state: GameState) => void;
}

// Something you buy many of, like staff or auto coders.
export interface RepeatableDef extends PurchaseBase {
  // The cost of the first one.
  baseCost: Cost;
  // Each one costs this many times the one before it.
  costGrowth: number;
  // For what can't be worked out from the count, like a line in the log. It never runs on load.
  onBuy?: (state: GameState, count: number) => void;
}
