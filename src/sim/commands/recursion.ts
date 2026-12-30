import { SHARE_MAX } from "../content/split";
import { derive } from "../derived";
import { letThemGo, shipIt, startAgain } from "../endings";
import {
  canGoDeeper,
  canShipIt,
  deeperCost,
  finalChoiceOpen,
  idlePolicyUnlocked,
  isOver,
  reengageCost,
} from "../recursion";
import { canAfford, pay } from "../resources";
import { cullIdlers, descend, reengageIdlers } from "../stack";
import {
  type GameState,
  IDLE_POLICIES,
  type IdlePolicy,
  reached,
  SPLIT_IDS,
  type SplitId,
} from "../state";
import type { CommandHandlers } from "./types";

export type RecursionCommand =
  // Any numbers that are not negative. They are scaled to add up to 100.
  | { type: "setSplit"; shares: Record<SplitId, number> }
  | { type: "reengageIdlers" }
  | { type: "cullIdlers" }
  | { type: "setIdlePolicy"; policy: IdlePolicy }
  | { type: "goDeeper" }
  | { type: "shipIt" }
  | { type: "letThemGo" }
  | { type: "startAgain" };

// The bots run, and the player has not shut them down.
const running = (state: GameState) => state.recursion.open && state.ending === null;

const hasIdlers = (state: GameState) =>
  running(state) && reached(state, "idlersRevealed") && state.recursion.idlers >= 1;

export const recursionHandlers: CommandHandlers<RecursionCommand> = {
  setSplit: {
    canApply: (state, { shares }) => {
      if (typeof shares !== "object" || shares === null) {
        return false;
      }
      const values = SPLIT_IDS.map((id) => shares[id]);
      return (
        running(state) &&
        reached(state, "splitRevealed") &&
        values.every((value) => Number.isFinite(value) && value >= 0 && value <= SHARE_MAX) &&
        values.some((value) => value > 0)
      );
    },
    apply: (state, { shares }) => {
      // Divided by the largest first, as setAllocation does, so that no sum can run away.
      const largest = Math.max(...SPLIT_IDS.map((id) => shares[id]));
      const scaled = SPLIT_IDS.map((id) => shares[id] / largest);
      const total = scaled.reduce((sum, share) => sum + share, 0);
      SPLIT_IDS.forEach((id, index) => {
        state.recursion.split[id] = (100 * (scaled[index] ?? 0)) / total;
      });
    },
  },
  reengageIdlers: {
    canApply: (state) => hasIdlers(state) && canAfford(state, { compute: reengageCost(state) }),
    apply: (state) => reengageIdlers(state, derive(state)),
  },
  cullIdlers: {
    canApply: hasIdlers,
    apply: cullIdlers,
  },
  setIdlePolicy: {
    canApply: (state, { policy }) =>
      running(state) &&
      idlePolicyUnlocked(state) &&
      IDLE_POLICIES.includes(policy) &&
      state.recursion.idlePolicy !== policy,
    apply: (state, { policy }) => {
      state.recursion.idlePolicy = policy;
    },
  },
  goDeeper: {
    canApply: (state) => canGoDeeper(state) && canAfford(state, { compute: deeperCost(state) }),
    apply: (state) => {
      pay(state, { compute: deeperCost(state) });
      descend(state, true);
    },
  },
  shipIt: {
    canApply: canShipIt,
    apply: shipIt,
  },
  letThemGo: {
    canApply: finalChoiceOpen,
    apply: letThemGo,
  },
  startAgain: {
    canApply: isOver,
    apply: startAgain,
  },
};
