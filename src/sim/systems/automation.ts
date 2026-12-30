import { REPEATABLES_BY_ID } from "../content";
import { STAFF_SHARES_BY_FOCUS } from "../content/automation";
import { AUTOMATION_CASH_SHARE, AUTOMATION_SECONDS, SALARY_INCOME_SHARE } from "../content/factory";
import { STAFF_IDS } from "../content/ids";
import { STAFF_BY_ID } from "../content/staff";
import type { Derived } from "../derived";
import { bestGreed } from "../greed";
import { automationOn, platformIncome } from "../platform";
import { canBuyRepeatable, repeatableCost } from "../purchases";
import { type Cost, pay } from "../resources";
import { type GameState, ownedCount, reached } from "../state";
import type { System } from "./types";

// What the studio pays without asking the player. Time away gives back what salaries cost, and
// must not give back this.
function spend(state: GameState, cost: Cost): void {
  pay(state, cost);
  state.stats.automationSpent += cost.cash ?? 0;
}

// Hires whoever the studio is shortest of. There is no line in the log for each one. HR does not
// introduce people any more.
function hireOne(state: GameState, derived: Derived): void {
  const shares = STAFF_SHARES_BY_FOCUS[state.hiringFocus];
  const need = (id: (typeof STAFF_IDS)[number]) => ownedCount(state, id) / shares[id];
  // Only the roles that can be hired at all. A studio that got here with one hire has never seen
  // a designer, and HR would wait for one for good.
  const open = STAFF_IDS.filter((id) => {
    const def = STAFF_BY_ID.get(id);
    return def?.visibleWhen(state) === true && (def.canBuy?.(state) ?? true);
  });
  const [first] = open.toSorted((a, b) => need(a) - need(b));
  const def = first === undefined ? undefined : STAFF_BY_ID.get(first);
  if (def === undefined || !canBuyRepeatable(state, def)) {
    return;
  }
  const cost = repeatableCost(state, def);
  const salaries = derived.salaryPerSecond + def.salaryPerSecond;
  if (
    (cost.cash ?? 0) <= state.resources.cash * AUTOMATION_CASH_SHARE &&
    salaries <= platformIncome(state, derived) * SALARY_INCOME_SHARE
  ) {
    spend(state, cost);
    state.owned[def.id] = ownedCount(state, def.id) + 1;
    state.stats.staffHired += 1;
  }
}

function buyOne(state: GameState, id: string, cashShare: number): void {
  const def = REPEATABLES_BY_ID.get(id);
  if (def === undefined || !canBuyRepeatable(state, def)) {
    return;
  }
  const cost = repeatableCost(state, def);
  if ((cost.cash ?? 0) <= state.resources.cash * cashShare) {
    spend(state, cost);
    state.owned[id] = ownedCount(state, id) + 1;
    def.onBuy?.(state, 1);
  }
}

// The chores of phase 1, done by the studio itself.
export const automationSystem: System = {
  id: "automation",
  needs: "staff",
  run: (state, { derived }) => {
    if (state.phase !== 2 || state.time < state.automationReadyAt) {
      return;
    }
    state.automationReadyAt = state.time + AUTOMATION_SECONDS;
    if (automationOn(state, "greed") && reached(state, "greedRevealed")) {
      state.greed = bestGreed(state, derived);
    }
    if (automationOn(state, "hiring")) {
      hireOne(state, derived);
    }
    if (automationOn(state, "purchasing")) {
      buyOne(state, "gpu", AUTOMATION_CASH_SHARE);
      buyOne(state, "autoCoder", AUTOMATION_CASH_SHARE);
    }
    if (automationOn(state, "training")) {
      buyOne(state, "trainingRun", 1);
      buyOne(state, "cooling", AUTOMATION_CASH_SHARE);
      buyOne(state, "satellite", AUTOMATION_CASH_SHARE);
    }
  },
};
