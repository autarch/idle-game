import { describe, expect, it } from "vitest";
import { applyCommand } from "../src/sim/commands";
import {
  DARK_PATTERN_IDS,
  KEEPSAKE_IDS,
  PLATFORM_DARK_PATTERN_IDS,
  PLEDGE_ID,
  PRICE_TAGS_ID,
} from "../src/sim/content/ids";
import { PLATFORM_RESEARCH } from "../src/sim/content/platform";
import { GHOST_ID, RESEARCH } from "../src/sim/content/research";
import type { OneOffDef } from "../src/sim/content/types";
import { nextRandom } from "../src/sim/rng";
import { createInitialState, type GameState, ownedCount, reached } from "../src/sim/state";
import { MAX_STEP, tick } from "../src/sim/tick";

// Research shows up after a count of other research, and the Engine and the Generator after
// the highest counts of all. A count that is one too high hides them for good, and only for the
// players who buy the least: no dark pattern, no pledge, no price tags. These tests walk every
// such road, in several orders, and check that the road does not end early.

type Order = "listed" | "backward" | "cheapest" | "dearest" | number;
const ORDERS: readonly Order[] = ["listed", "backward", "cheapest", "dearest", 1, 2, 3];

const price = ({ cost }: OneOffDef) =>
  Object.values(cost).reduce((sum, amount) => sum + (amount ?? 0), 0);

function pick(open: readonly OneOffDef[], order: Order, dice: GameState): OneOffDef | undefined {
  switch (order) {
    case "listed":
      return open[0];
    case "backward":
      return open.at(-1);
    case "cheapest":
      return open.toSorted((a, b) => price(a) - price(b))[0];
    case "dearest":
      return open.toSorted((a, b) => price(b) - price(a))[0];
    default:
      return open[Math.floor(nextRandom(dice) * open.length)];
  }
}

// Buys everything on the list that this player wants and can see, one at a time, with all the
// money in the world. Waits where the game makes players wait. Gives back what was never bought.
function walk(
  state: GameState,
  list: readonly OneOffDef[],
  skip: readonly string[],
  order: Order,
): string[] {
  const dice = createInitialState(typeof order === "number" ? order : 0);
  const wanted = list.filter(({ id }) => !skip.includes(id));
  const rich = () =>
    Object.assign(state.resources, { cash: 1e30, ideas: 1e30, data: 1e30, code: 1e30 });
  let waited = 0;
  // One round of waiting is longer than any wait in the game, so a second one with nothing new
  // means that nothing more will come.
  while (waited < 2) {
    rich();
    tick(state, MAX_STEP);
    const open = wanted.filter(
      (def) =>
        ownedCount(state, def.id) === 0 && def.visibleWhen(state) && (def.canBuy?.(state) ?? true),
    );
    const next = pick(open, order, dice);
    if (next === undefined) {
      // Some things show up a few minutes after others.
      for (let i = 0; i < 400; i++) {
        rich();
        tick(state, MAX_STEP);
      }
      waited += 1;
      continue;
    }
    waited = 0;
    if (!applyCommand(state, { type: "buyOneOff", id: next.id })) {
      throw new Error(`Could not buy ${next.id}.`);
    }
  }
  return wanted.filter(({ id }) => ownedCount(state, id) === 0).map(({ id }) => id);
}

const ROADS = ["dark", "pledge", "neither"] as const;
type Road = (typeof ROADS)[number];

const cases = ROADS.flatMap((road) =>
  [true, false].flatMap((priceTags) => ORDERS.map((order) => ({ road, priceTags, order }))),
);

describe("phase 1", () => {
  // What a player on this road never buys.
  function skipped(road: Road, priceTags: boolean): string[] {
    const tags = priceTags ? [] : [PRICE_TAGS_ID];
    const dark = road === "dark" ? [PLEDGE_ID] : DARK_PATTERN_IDS;
    return [...tags, ...dark, ...(road === "neither" ? [PLEDGE_ID] : [])];
  }

  it.each(cases)("gets to the Engine: $road, price tags $priceTags, $order", (each) => {
    const state = createInitialState(1);
    // Research is on the screen, and the studio is big enough for automatic updates.
    state.milestones.researchRevealed = 0;
    state.milestones.autoUpdatesRevealed = 0;
    const left = walk(state, RESEARCH, skipped(each.road, each.priceTags), each.order);
    // Research that follows from something skipped can be left over, and the one that only a
    // run after a shipped game has, and nothing else.
    const fine = each.priceTags ? [GHOST_ID] : [GHOST_ID, "pricePsychology", "whaleWatching"];
    expect(left.filter((id) => !fine.includes(id))).toEqual([]);
    expect(reached(state, "engineRevealed")).toBe(true);
    expect(state.phase).toBe(2);
  });

  // A run after a shipped game starts with research that nobody bought in it, or with none, and
  // has one more thing on the list. Every road must still get to the Engine.
  const later = ROADS.flatMap((road) =>
    ([...KEEPSAKE_IDS, "none"] as const).flatMap((keepsake) =>
      (["listed", "backward", 1] as const).map((order) => ({ road, keepsake, order })),
    ),
  );

  it.each(later)("gets to the Engine again: $road, keeping $keepsake, $order", (each) => {
    const state = createInitialState(1);
    state.legacy.runs = 1;
    state.legacy.lastMilestones = { firstGame: 30, phase2: 2000 };
    state.legacy.keepsakeOffer = [...KEEPSAKE_IDS];
    if (each.keepsake !== "none") {
      expect(applyCommand(state, { type: "chooseKeepsake", id: each.keepsake })).toBe(true);
    }
    state.milestones.researchRevealed = 0;
    state.milestones.autoUpdatesRevealed = 0;
    const left = walk(state, RESEARCH, skipped(each.road, true), each.order);
    // The one trick is a dark pattern, and a studio that has one can't take the pledge.
    const fine = each.keepsake === "trick" ? [PLEDGE_ID] : [];
    expect(left.filter((id) => !fine.includes(id))).toEqual([]);
    expect(ownedCount(state, GHOST_ID)).toBe(1);
    expect(reached(state, "engineRevealed")).toBe(true);
    expect(state.phase).toBe(2);
  });
});

describe("phase 2", () => {
  function start(road: Road, priceTags: boolean): GameState {
    const state = createInitialState(1);
    state.phase = 2;
    state.owned.gameEngine = 1;
    if (priceTags) {
      state.owned[PRICE_TAGS_ID] = 1;
    }
    if (road === "pledge") {
      state.owned[PLEDGE_ID] = 1;
      state.flags.fairPlay = true;
    }
    return state;
  }

  it.each(cases)(
    "gets to the Generator and past it: $road, price tags $priceTags, $order",
    (each) => {
      const state = start(each.road, each.priceTags);
      const skip = each.road === "neither" ? PLATFORM_DARK_PATTERN_IDS : [];
      const left = walk(state, PLATFORM_RESEARCH, skip, each.order);
      // The pledge rules out the dark patterns, and its own research needs the pledge. A/B testing
      // moves the greed slider, so it needs one.
      const dark: readonly string[] = PLATFORM_DARK_PATTERN_IDS;
      const fine = PLATFORM_RESEARCH.filter(
        (def) =>
          (each.road === "pledge" && dark.includes(def.id)) ||
          (each.road !== "pledge" &&
            ["communityGarden", "playerCouncil", "openLetter"].includes(def.id)) ||
          (!each.priceTags && def.id === "abTesting"),
      ).map(({ id }) => id);
      expect(left.filter((id) => !fine.includes(id))).toEqual([]);
      expect(ownedCount(state, "generator")).toBe(1);
      expect(reached(state, "rivalsRevealed")).toBe(true);
    },
  );
});
