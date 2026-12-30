import { STAFF_IDS, type StaffId } from "../content/ids";
import { PAID_SHARE_OK, PAYROLL_LINE_GAP_SECONDS, STAFF_BY_ID } from "../content/staff";
import {
  CRUNCH_QUITS_PER_STAFF_SECOND,
  CRUNCH_REST_SECONDS,
  CRUNCH_TIRE_SECONDS,
} from "../content/work";
import { payrollLine, payrollLines, quitLine, soloCrunchLine } from "../lines";
import { addLog, loggedLately } from "../log";
import { payrollInfo } from "../rates";
import { happened, randomInt } from "../rng";
import { type GameState, ownedCount, staffCount } from "../state";
import type { System } from "./types";

function logOnceInAWhile(state: GameState, short: boolean): void {
  if (!loggedLately(state, payrollLines(short), PAYROLL_LINE_GAP_SECONDS)) {
    addLog(state, payrollLine(state, short));
  }
}

export const payrollSystem: System = {
  id: "payroll",
  needs: "staff",
  run: (state, { dt, derived }) => {
    const { due, income } = payrollInfo(state, derived);
    const wages = due * dt;
    const cash = Math.max(0, state.resources.cash);
    const paid = Math.min(wages, cash);
    state.resources.cash -= paid;
    state.stats.salariesPaid += paid;
    // Income counts even when the cash is gone. Otherwise a player who spends the last cent would stop
    // a studio that earns more than enough. It is not added to the cash, since in a broke studio the
    // cash is what came in during the last step, and that would pay everyone twice.
    state.staffPaidShare = wages > 0 ? Math.min(1, Math.max(cash, income * dt) / wages) : 1;
    const short = state.staffPaidShare < PAID_SHARE_OK;
    if (short) {
      state.stats.unpaidSeconds += dt;
    }
    if (short !== state.staffUnpaid) {
      state.staffUnpaid = short;
      logOnceInAWhile(state, short);
    }
  },
};

// Takes one random member of staff off the books, and says what their job was. Everyone is as likely
// to go.
function loseOne(state: GameState): StaffId | undefined {
  let index = randomInt(state, 0, staffCount(state) - 1);
  for (const id of STAFF_IDS) {
    const count = ownedCount(state, id);
    if (index < count) {
      state.owned[id] = count - 1;
      return id;
    }
    index -= count;
  }
  return undefined;
}

export const crunchSystem: System = {
  id: "crunch",
  run: (state, { dt, derived }) => {
    if (!state.crunch) {
      state.tiredness = Math.max(0, state.tiredness - dt / CRUNCH_REST_SECONDS);
      return;
    }
    state.stats.crunchSeconds += dt;
    state.tiredness = Math.min(1, state.tiredness + dt / CRUNCH_TIRE_SECONDS);
    const staff = staffCount(state);
    const rate = staff * CRUNCH_QUITS_PER_STAFF_SECOND * state.tiredness ** 2 * derived.quitMult;
    if (staff > 0 && happened(state, rate, dt)) {
      const id = loseOne(state);
      state.stats.staffQuit += 1;
      addLog(state, quitLine(state, STAFF_BY_ID.get(id ?? "")?.title ?? "member of staff"));
    }
    // With nobody to lose, crunch would be free for good. The one person who is left falls asleep.
    if (staff === 0 && state.tiredness >= 1) {
      state.crunch = false;
      addLog(state, soloCrunchLine(state));
    }
  },
};
