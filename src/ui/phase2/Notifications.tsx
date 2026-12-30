import { NOTIFICATION_DATA_SECONDS } from "../../sim/content/platformDarkPatterns";
import { CommandButton } from "../shared/CommandButton";
import type { PanelProps } from "../types";

// Part of the page, made to look like it is not. The real thing would ask for permission.
export function Notifications({ state, game }: PanelProps) {
  if (state.notifications.length === 0) {
    return null;
  }
  return (
    <ul class="notifications" aria-label="Notifications">
      {state.notifications.toReversed().map(({ id, text }) => (
        <li key={id} class="notification">
          <CommandButton
            state={state}
            game={game}
            command={{ type: "openNotification", id }}
            class="notification-open"
          >
            <b>Idle Game Maker</b>
            <span>{text}</span>
            <small>open for {NOTIFICATION_DATA_SECONDS} s of data</small>
          </CommandButton>
          <CommandButton
            state={state}
            game={game}
            command={{ type: "dismissNotification", id }}
            class="notification-close"
            label="Dismiss"
          >
            ×
          </CommandButton>
        </li>
      ))}
    </ul>
  );
}
