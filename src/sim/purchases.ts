import { ONE_OFFS, REPEATABLES_BY_ID } from "./content";
import type { OneOffDef, RepeatableDef } from "./content/types";
import { type Cost, canAfford } from "./resources";
import { type AnyResourceId, type GameState, hasFlag, ownedCount } from "./state";

export function canBuyOneOff(state: GameState, def: OneOffDef): boolean {
  return (
    ownedCount(state, def.id) === 0 &&
    def.visibleWhen(state) &&
    (def.canBuy?.(state) ?? true) &&
    canAfford(state, def.cost)
  );
}

// The total cost of the next `count` of them.
export function repeatableCost(state: GameState, def: RepeatableDef, count = 1): Cost {
  const { costGrowth } = def;
  // The sum of a geometric series.
  const units = costGrowth === 1 ? count : (costGrowth ** count - 1) / (costGrowth - 1);
  const scale = costGrowth ** ownedCount(state, def.id) * units;
  return Object.fromEntries(
    Object.entries(def.baseCost).map(([id, amount]) => [id, Math.ceil(amount * scale)]),
  );
}

export function canBuyRepeatable(state: GameState, def: RepeatableDef, count = 1): boolean {
  return (
    Number.isInteger(count) &&
    count > 0 &&
    def.visibleWhen(state) &&
    (def.canBuy?.(state) ?? true) &&
    canAfford(state, repeatableCost(state, def, count))
  );
}

// The most that one press of Buy max buys. Nobody needs more of anything, and it keeps the search
// short.
export const BUY_MAX_MOST = 1000;

export interface MaxAffordable {
  // The largest count that the player can buy right now. 0 when not even one.
  count: number;
  // What that many cost in total. Empty when the count is 0.
  cost: Cost;
}

// How many of something the Buy max button would buy, and for how much. It asks canBuyRepeatable,
// which is what the buyRepeatable command asks, so the command with this count is always allowed.
// It works for everything that can be bought many of: scripts, staff, and the machines of phase 2.
// The UI calls it for every row on every redraw, so it looks at some ten counts and no more.
export function maxAffordable(state: GameState, id: string): MaxAffordable {
  const def = REPEATABLES_BY_ID.get(id);
  if (def === undefined || !canBuyRepeatable(state, def, 1)) {
    return { count: 0, cost: {} };
  }
  // More of them never cost less, so the counts that can be paid for are 1 up to some number.
  let count = 1;
  let over = BUY_MAX_MOST + 1;
  while (over - count > 1) {
    const middle = Math.floor((count + over) / 2);
    if (canBuyRepeatable(state, def, middle)) {
      count = middle;
    } else {
      over = middle;
    }
  }
  return { count, cost: repeatableCost(state, def, count) };
}

// The research that the player is closest to: one they can pay for, or else the one they have the
// largest share of the cost of. The recommendation engine puts a tag on it, on the player's own
// list. Nothing without the flag, and nothing when the list is empty.
export function recommendedResearch(state: GameState): string | undefined {
  if (!hasFlag(state, "recommended")) {
    return undefined;
  }
  // The smallest share of any one part of the cost that the player has, up to 1.
  const covered = (def: OneOffDef) =>
    Math.min(
      1,
      ...Object.entries(def.cost).map(([id, amount]) =>
        amount > 0 ? state.resources[id as AnyResourceId] / amount : 1,
      ),
    );
  const open = ONE_OFFS.filter(
    (def) =>
      ownedCount(state, def.id) === 0 && def.visibleWhen(state) && (def.canBuy?.(state) ?? true),
  );
  // The first of the best, so that the tag does not jump between two that can both be bought.
  return open.reduce<OneOffDef | undefined>(
    (best, def) => (best === undefined || covered(def) > covered(best) ? def : best),
    undefined,
  )?.id;
}
