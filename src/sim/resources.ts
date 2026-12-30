import { type AnyResourceId, type GameState, hasFlag } from "./state";

export type Cost = Partial<Record<AnyResourceId, number>>;

function costEntries(cost: Cost): [AnyResourceId, number][] {
  return Object.entries(cost) as [AnyResourceId, number][];
}

export function canAfford(state: GameState, cost: Cost): boolean {
  return costEntries(cost).every(([id, amount]) => state.resources[id] >= amount);
}

export function pay(state: GameState, cost: Cost): void {
  for (const [id, amount] of costEntries(cost)) {
    state.resources[id] -= amount;
  }
}

// Code, cash, ideas, data, and compute that the player gains must come through these, so the
// lifetime stats are right.
export function gainCode(state: GameState, amount: number): void {
  state.resources.code += amount;
  state.stats.codeWritten += amount;
}

export function gainCash(state: GameState, amount: number): void {
  // Money is over at the end of phase 2, for bonuses and golden spoons too.
  if (hasFlag(state, "cashDead")) {
    return;
  }
  state.resources.cash += amount;
  state.stats.cashEarned += amount;
}

export function gainIdeas(state: GameState, amount: number): void {
  state.resources.ideas += amount;
  state.stats.ideasHad += amount;
}

export function gainData(state: GameState, amount: number): void {
  state.resources.data += amount;
  state.stats.dataGathered += amount;
}

export function gainCompute(state: GameState, amount: number): void {
  state.resources.compute += amount;
  state.stats.computeMade += amount;
}
