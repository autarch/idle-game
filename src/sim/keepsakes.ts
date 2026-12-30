import { ONE_OFFS_BY_ID } from "./content";
import { KEEPSAKE_IDS, type KeepsakeId } from "./content/ids";
import {
  KEEPSAKE_NONE_LINE,
  KEEPSAKE_OPTIONS,
  KEEPSAKE_PROMPT,
  KEEPSAKE_TITLE,
  KEEPSAKES,
  TEAM_PAID_SECONDS,
  TEAM_SIZE,
} from "./content/keepsakes";
import { STAFF_BY_ID } from "./content/staff";
import { addLog } from "./log";
import { type GameState, type Legacy, ownedCount } from "./state";

// Keepsakes: the one thing that a player who shipped the game starts the next run with. The table
// and the words are in content/keepsakes.ts.

// What the next run offers, for a player who has had these before, and what counts as had from
// then on. A run offers the ones that are new to the player. With fewer than two of those there
// is no choice left, so the list starts over.
export function keepsakesAfter(
  kept: readonly KeepsakeId[],
): Pick<Legacy, "keepsakeOffer" | "kept"> {
  const had = KEEPSAKE_IDS.filter((id) => kept.includes(id));
  const fresh = KEEPSAKE_IDS.filter((id) => !had.includes(id));
  return fresh.length >= 2
    ? { keepsakeOffer: fresh.slice(0, KEEPSAKE_OPTIONS), kept: had }
    : { keepsakeOffer: KEEPSAKE_IDS.slice(0, KEEPSAKE_OPTIONS), kept: [] };
}

// Does somebody else still pay the staff who came along? It counts from the pick, so that a
// player who reads the card for a minute gets as many paid minutes as one who does not.
export const teamIsPaid = (state: GameState): boolean =>
  state.legacy.keepsake === "team" && state.time < state.legacy.keptAt + TEAM_PAID_SECONDS;

// The pay of the staff who came along that somebody else still covers, per second. They are
// programmers, and it is for the ones who are still there: a player who lets one go does not get
// the pay of that one as a gift.
export function coveredSalary(state: GameState): number {
  if (!teamIsPaid(state)) {
    return 0;
  }
  const here = Math.min(TEAM_SIZE, ownedCount(state, "programmer"));
  return here * (STAFF_BY_ID.get("programmer")?.salaryPerSecond ?? 0);
}

// Only a later run has anything to keep. A first run with an offer in it is a damaged save.
export const canTakeKeepsake = (state: GameState, id: KeepsakeId): boolean =>
  state.ending === null &&
  state.legacy.runs > 0 &&
  state.stats.gamesShipped < 1 &&
  state.legacy.keepsakeOffer.includes(id);

// The player picks one. Everything it does is done here, once, and from then on it is part of the
// studio like anything that was bought: research that is owned, staff on the books, a grudge that
// fades. So a save needs nothing but the fields that were always there.
export function takeKeepsake(state: GameState, id: KeepsakeId): void {
  const def = KEEPSAKES[id];
  const { legacy } = state;
  legacy.keepsake = id;
  legacy.keptAt = state.time;
  legacy.keepsakeOffer = [];
  legacy.kept = [...legacy.kept.filter((had) => had !== id), id];
  for (const research of def.research) {
    const bought = ONE_OFFS_BY_ID.get(research);
    state.owned[research] = 1;
    for (const flag of bought?.flags ?? []) {
      state.flags[flag] = true;
    }
    bought?.onBuy?.(state);
  }
  for (const [staff, count] of Object.entries(def.staff)) {
    state.owned[staff] = count;
  }
  state.grudge = Math.max(state.grudge, def.grudge);
  addLog(state, def.log, "story");
}

// The card goes away when the first game of the run ships. Up to then a late pick gets what an
// early one got, only later, so there is nothing to win by waiting. After that, a pick would be
// a way to see how the run goes first.
export function closeKeepsakes(state: GameState): void {
  if (state.legacy.keepsakeOffer.length > 0 && state.stats.gamesShipped >= 1) {
    state.legacy.keepsakeOffer = [];
    addLog(state, KEEPSAKE_NONE_LINE);
  }
}

export interface KeepsakeView {
  id: KeepsakeId;
  name: string;
  description: string;
  // One line for each thing it does. The last one is its price.
  effects: readonly string[];
}

// Everything the screen needs to show the card, and what was picked.
export interface KeepsakeInfo {
  // True while there is a card to pick from.
  open: boolean;
  title: string;
  prompt: string;
  // Empty when there is no card.
  options: KeepsakeView[];
  // The one that this run started with, or null.
  taken: KeepsakeView | null;
}

const view = (id: KeepsakeId): KeepsakeView => {
  const { name, description, effects } = KEEPSAKES[id];
  return { id, name, description, effects };
};

export function keepsakeInfo(state: GameState): KeepsakeInfo {
  const { keepsake, keepsakeOffer } = state.legacy;
  // The same rule as the command, so that the card and its buttons never disagree.
  const open = keepsakeOffer.some((id) => canTakeKeepsake(state, id));
  return {
    open,
    title: KEEPSAKE_TITLE,
    prompt: KEEPSAKE_PROMPT,
    options: open ? keepsakeOffer.map(view) : [],
    taken: keepsake === "" ? null : view(keepsake),
  };
}
