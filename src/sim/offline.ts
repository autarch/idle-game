import {
  BIG_GAP_SECONDS,
  EVENT_RETURN_SECONDS,
  OFFLINE_FACTORY_SECONDS,
  OFFLINE_LOG_SECONDS,
  OFFLINE_MAX_SECONDS,
  OFFLINE_SHORT_SECONDS,
  OFFLINE_WORK_SECONDS,
} from "./content/offline";
import { addLog } from "./log";
import { timePlayed } from "./played";
import { factoryRuns } from "./rates";
import { type GameState, hasFlag } from "./state";
import type { Presence } from "./systems/types";
import { MAX_STEP, STEP, tick } from "./tick";

// Adding up steps of 0.1 leaves small rounding errors. Without this, a step that is due can be put
// off to the next call.
const ROUNDING = 1e-9;

// Runs the ticks that are due for `seconds` of time, but no more than `maxTicks` of them. Returns the
// seconds that are left over, to pass in again next time.
export function advance(
  state: GameState,
  seconds: number,
  maxTicks = Infinity,
  presence: Presence = "player",
): number {
  let left = seconds;
  for (let ticks = 0; ticks < maxTicks; ticks++) {
    const step = left > BIG_GAP_SECONDS ? MAX_STEP : STEP;
    if (left + ROUNDING < step) {
      break;
    }
    tick(state, step, presence);
    left -= step;
  }
  return Math.max(0, left);
}

// Who is around for time that the page was open. A page that nobody can see has no player in
// front of it: the studio works on, and everything that waits for the player waits. That is the
// events, the reviews, the ads and crates, the end of phase 2, the messages of phase 3, and both
// endings. Pass this to advance() for the time that the page was hidden.
export const presenceWhen = (visible: boolean): Presence => (visible ? "player" : "staff");

// Pays out for time when the game was closed. Past a short gap, this does nothing until the player
// has researched Offline progress. Time in a hidden tab is not offline time. That goes through
// advance, with presenceWhen(false).
export function applyOffline(state: GameState, secondsAway: number): void {
  if (!(secondsAway > 0)) {
    return;
  }
  if (secondsAway < OFFLINE_SHORT_SECONDS) {
    // The rules for time away would switch crunch off at every reload.
    advance(state, secondsAway, Infinity, presenceWhen(false));
    return;
  }
  // Nothing happens to a game that is shutting down, or has, while nobody looks.
  if (!hasFlag(state, "offlineProgress") || state.ending !== null) {
    return;
  }
  const seconds = Math.min(secondsAway, OFFLINE_MAX_SECONDS);
  const workDay = factoryRuns(state) ? OFFLINE_FACTORY_SECONDS : OFFLINE_WORK_SECONDS;
  const workSeconds = Math.min(seconds, workDay);
  const cashBefore = state.resources.cash;
  const spentBefore = state.stats.automationSpent;

  // Nobody crunches for a boss who has gone to bed.
  state.crunch = false;
  const left = advance(state, workSeconds, Infinity, "staff");
  advance(state, seconds - workSeconds + left, Infinity, "nobody");
  state.stats.offlineSeconds += seconds;
  // What was reached while the player was away was reached, on the clock of the player, in the
  // moment that they left.
  const played = timePlayed(state);
  for (const [id, at] of Object.entries(state.playedAt)) {
    state.playedAt[id] = Math.min(at, played);
  }

  // Salaries can cost more than the games earn. Coming back to less money than before would make
  // the player afraid to leave. What HR and procurement bought is another matter: the player has
  // the things, so that money is spent and stays spent.
  const spent = state.stats.automationSpent - spentBefore;
  state.resources.cash = Math.max(state.resources.cash, cashBefore - spent);
  if (state.event !== null) {
    const { event } = state;
    event.answerBy = Math.max(event.answerBy, state.time + EVENT_RETURN_SECONDS);
  }
  // There is no money to report on after the end of phase 2.
  if (secondsAway >= OFFLINE_LOG_SECONDS && !hasFlag(state, "cashDead")) {
    const earned = Math.floor(state.resources.cash - cashBefore + spent);
    const work =
      seconds > workDay ? ` The studio worked for ${workDay / 60} minutes and then went home.` : "";
    const bought =
      spent >= 1 ? ` It spent $${Math.floor(spent)} of that on hires and hardware.` : "";
    addLog(state, `You made $${earned} while you were away.${bought}${work}`, "system");
  }
}
