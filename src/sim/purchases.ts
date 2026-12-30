import { ONE_OFFS } from "./content";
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
