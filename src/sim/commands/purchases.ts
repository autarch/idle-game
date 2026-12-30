import { ONE_OFFS_BY_ID, REPEATABLES_BY_ID } from "../content";
import { addLog } from "../log";
import { canBuyOneOff, canBuyRepeatable, repeatableCost } from "../purchases";
import { pay } from "../resources";
import { ownedCount } from "../state";
import type { CommandHandlers } from "./types";

export type PurchaseCommand =
  { type: "buyOneOff"; id: string } | { type: "buyRepeatable"; id: string; count: number };

export const purchaseHandlers: CommandHandlers<PurchaseCommand> = {
  buyOneOff: {
    canApply: (state, { id }) => {
      const def = ONE_OFFS_BY_ID.get(id);
      return def !== undefined && canBuyOneOff(state, def);
    },
    apply: (state, { id }) => {
      const def = ONE_OFFS_BY_ID.get(id);
      if (def === undefined) {
        return;
      }
      pay(state, def.cost);
      state.owned[id] = 1;
      for (const flag of def.flags ?? []) {
        state.flags[flag] = true;
      }
      if (def.log !== undefined) {
        addLog(state, def.log);
      }
      def.onBuy?.(state);
    },
  },
  buyRepeatable: {
    canApply: (state, { id, count }) => {
      const def = REPEATABLES_BY_ID.get(id);
      return def !== undefined && Number.isInteger(count) && canBuyRepeatable(state, def, count);
    },
    apply: (state, { id, count }) => {
      const def = REPEATABLES_BY_ID.get(id);
      if (def === undefined) {
        return;
      }
      pay(state, repeatableCost(state, def, count));
      state.owned[id] = ownedCount(state, id) + count;
      def.onBuy?.(state, count);
    },
  },
};
