import { ATTENTION_FULL, GATE_HELD_FROM } from "./content/factory";
import { GATES, type GateDef } from "./content/gates";
import { THEME_IDS } from "./content/ids";
import { type Derived, derive } from "./derived";
import { settledPlayers } from "./platform";
import { canBuyOneOff } from "./purchases";
import { attention, gateReach, nextGate, portfolioPlayers, totalPlayers } from "./rates";
import { type GameState, ownedCount } from "./state";

// The gates of phase 2: the meter stops at each one until the Generator has taken a job over from
// people. The table and the words are in content/gates.ts, and the numbers that hold the players
// (nextGate, playersAt, gateReach) are in rates.ts, next to attention().

// Takes players off until the studio is back under the gate. Players only ever head for a number
// under it, so this is for what adds them in one lump: a studio that is bought or that folds.
// The players a bought studio holds are not lost by it. They are in `rival.held`, and come in
// once the gate is built.
export function holdAtGate(state: GameState): void {
  const reach = gateReach(state);
  const total = totalPlayers(state);
  if (total <= reach) {
    return;
  }
  const own = portfolioPlayers(state);
  const kept = own > 0 ? Math.max(0, own - (total - reach)) / own : 0;
  for (const id of THEME_IDS) {
    state.portfolio.themes[id].players *= kept;
  }
}

export interface GateView {
  def: GateDef;
  built: boolean;
  // Is its card on the table? It stays there once it is.
  offered: boolean;
  // Can it be paid for and built right now?
  ready: boolean;
}

export interface GateInfo {
  // All of them, in the order of the meter.
  gates: readonly GateView[];
  // The first one that is not built, if there is one. It is the one that holds the meter.
  next: GateView | null;
  // The most attention there can be right now, from 0 to 1. It is 1 with no gate left.
  level: number;
  // The same as a place on the meter, which counts in attentionProgress().
  mark: number;
  // The games could hold more players than the gate lets through.
  pushing: boolean;
  // The meter stands at the gate and waits.
  held: boolean;
}

// Everything the screen shows about the gates.
export function gateInfo(state: GameState, derived: Derived = derive(state)): GateInfo {
  const gates = GATES.map((def) => ({
    def,
    built: ownedCount(state, def.id) > 0,
    offered: def.visibleWhen(state),
    ready: canBuyOneOff(state, def),
  }));
  const gate = nextGate(state);
  const next = gates.find(({ def }) => def === gate) ?? null;
  if (gate === undefined) {
    return { gates, next, level: 1, mark: 1, pushing: false, held: false };
  }
  const settled = settledPlayers(state, derived);
  const heading = THEME_IDS.reduce((sum, id) => sum + settled[id], 0);
  const reach = gateReach(state) - (totalPlayers(state) - portfolioPlayers(state));
  // What the players head for is cut to the gate exactly, give or take the last digits.
  const pushing = heading >= reach * (1 - 1e-9);
  return {
    gates,
    next,
    level: gate.level,
    mark: Math.min(1, gate.level / ATTENTION_FULL),
    pushing,
    held: pushing && attention(state) >= gate.level * GATE_HELD_FROM,
  };
}

// How many gates the studio has built.
export function gatesBuilt(state: GameState): number {
  return GATES.filter(({ id }) => ownedCount(state, id) > 0).length;
}
