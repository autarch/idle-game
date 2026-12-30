import { DAY_SECONDS } from "../../sim/content/darkPatterns";
import { dailyBonusInfo } from "../../sim/darkPatterns";
import { formatClock, formatMoney } from "../format";
import { CommandButton } from "../shared/CommandButton";
import { NewTag } from "../shared/NewTag";
import type { PanelProps } from "../types";

const WEEK = 7;

export function DailyBonusPanel({ state, game, derived }: PanelProps) {
  const { ready, secondsLeft, streak, cash } = dailyBonusInfo(state, derived);
  // The last day of a full week stays lit until the next claim starts a new one.
  const daysLit = streak === 0 ? 0 : ((streak - 1) % WEEK) + 1;
  return (
    <section class={`panel bonus-panel ${ready ? "ready" : ""}`}>
      <h2>
        <span>
          Daily bonus
          <NewTag state={state} since="dailyBonusOn" />
        </span>
        <span class="heading-note">streak {streak}</span>
      </h2>
      <ol class="days" aria-hidden="true">
        {Array.from({ length: WEEK }, (_, day) => (
          <li key={day} class={day < daysLit ? "lit" : ""}>
            {day + 1}
          </li>
        ))}
      </ol>
      <CommandButton
        state={state}
        game={game}
        command={{ type: "claimDailyBonus" }}
        hotkey="P"
        class="split bonus-button"
        float={`+${formatMoney(state, cash)}`}
        progress={1 - secondsLeft / DAY_SECONDS}
      >
        <span>{ready ? "Claim it" : "Come back tomorrow"}</span>
        <small>
          {ready ? formatMoney(state, cash) : `in ${formatClock(Math.ceil(secondsLeft))}`}
        </small>
      </CommandButton>
    </section>
  );
}
