import { payrollInfo } from "../../sim/rates";
import { formatClock, formatMoney, formatNumber } from "../format";
import type { PanelProps } from "../types";

// Running at a loss is fine with enough cash, so the warning only turns red when it is this close.
const SOON_SECONDS = 120;

// Says how short the money is and what would fix it, so that a slow studio never looks like a bug.
export function PayAlert({ state, derived }: PanelProps) {
  if (!state.staffUnpaid) {
    return null;
  }
  const { due, income, paidShare, playersNeeded } = payrollInfo(state, derived);
  const percent = Math.floor(paidShare * 100);
  return (
    <div class="unpaid-alert">
      {/* Only this part is read out. The numbers change all the time, and would never stop. */}
      <b role="alert">You can't pay all of your staff.</b>
      <span>
        They get {percent}% of their pay, so they do {percent}% of their work. Salaries are{" "}
        {formatMoney(state, due)}/s and you earn {formatMoney(state, income)}/s.{" "}
        {playersNeeded > 0 && Number.isFinite(playersNeeded)
          ? `${formatNumber(state, playersNeeded)} more players would cover it, or fewer staff.`
          : playersNeeded > 0
            ? "A game that earns something would help, or fewer staff."
            : "You earn enough now. They will be back in a moment."}
      </span>
    </div>
  );
}

// The line in the staff panel that warns before the money is gone. It is there from the start, and one
// line long, so that the first hire does not push the buttons down.
export function PayNote({ state, derived }: PanelProps) {
  const { due, short, secondsLeft } = payrollInfo(state, derived);
  return (
    <p class={`pay-note ${secondsLeft < SOON_SECONDS ? "bad" : "muted"}`}>
      {due === 0
        ? "There are no salaries to pay yet."
        : short === 0
          ? "Your income covers the salaries."
          : state.staffUnpaid
            ? `You are ${formatMoney(state, short)}/s short.`
            : `You are ${formatMoney(state, short)}/s short. Your cash lasts ${formatClock(secondsLeft)}.`}
    </p>
  );
}
