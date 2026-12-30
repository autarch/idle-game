import { ACHIEVEMENTS } from "../../sim/content/achievements";
import { dailyBonusInfo } from "../../sim/darkPatterns";
import { hasFlag } from "../../sim/state";
import { reachedAt } from "../milestoneTime";
import { CommandButton } from "../shared/CommandButton";
import { Cup } from "../shared/Cup";
import type { PanelProps } from "../types";
import { toastsAt } from "./toasts";

// What pops up in the corner: a toast for each new achievement, and the nag about the daily bonus.
export function Popups({ state, game, derived }: PanelProps) {
  const shownSince = reachedAt(state, "achievementsOn");
  // The ones from before the research are not news. They are already in the panel.
  const news = ACHIEVEMENTS.map(({ id }) => ({
    id,
    at: state.achievements[id] ?? Number.NEGATIVE_INFINITY,
  })).filter(({ at }) => at > shownSince);
  const up = hasFlag(state, "achievements") ? toastsAt(news, state.time) : [];
  const toasts = up.flatMap((id) => ACHIEVEMENTS.find((one) => one.id === id) ?? []);
  const { nag } = dailyBonusInfo(state, derived);
  return (
    <div class="popups">
      {/* On a wide screen a stack in the corner. On others a row in the place of the ticker, where
          there is never a button. */}
      <div role="status">
        {toasts.map(({ id, name, description }) => (
          <div key={id} class="popup toast">
            <Cup />
            <div>
              <b>{name}</b>
              <p>{description}</p>
            </div>
          </div>
        ))}
      </div>
      {nag !== null && (
        <div class="popup nag">
          <span class="badge" aria-hidden="true">
            1
          </span>
          <p>{nag}</p>
          <CommandButton state={state} game={game} command={{ type: "claimDailyBonus" }}>
            Fine
          </CommandButton>
        </div>
      )}
    </div>
  );
}
