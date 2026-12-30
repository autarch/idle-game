import { answerEvent } from "../commands/platform";
import {
  EVENT_ANSWER_SECONDS,
  EVENT_COOLDOWN_SECONDS,
  EVENT_GAP_MAX_SECONDS,
  EVENT_GAP_MIN_SECONDS,
  EVENTS,
  EVENTS_BY_ID,
  EVENTS_END_ATTENTION,
  type EventDef,
} from "../content/events";
import { GRUDGE_FADE_PER_SECOND } from "../content/factory";
import { ENERGY_MAX, ENERGY_PER_SECOND } from "../content/platformDarkPatterns";
import { eventLine, eventText } from "../lines";
import { addLog } from "../log";
import { reached } from "../milestones";
import { attentionProgress } from "../rates";
import { nextRandom, randomInt } from "../rng";
import { type GameState, hasFlag, takeId } from "../state";
import type { System } from "./types";

// Things that wear off or fill up by themselves, also when nobody is around.
export const timersSystem: System = {
  id: "timers",
  run: (state, { dt, presence }) => {
    // The clock on an open event only runs while the player is there to read it. Otherwise the
    // studio would answer for a player who had the page in another tab.
    if (presence !== "player" && state.event !== null) {
      state.event.answerBy += dt;
    }
    state.grudge *= Math.exp(-GRUDGE_FADE_PER_SECOND * dt);
    if (state.boosts.some(({ until }) => until <= state.time)) {
      state.boosts = state.boosts.filter(({ until }) => until > state.time);
    }
    if (hasFlag(state, "energy")) {
      state.energy = Math.min(ENERGY_MAX, state.energy + ENERGY_PER_SECOND * dt);
    }
  },
};

function pickEvent(state: GameState): EventDef | undefined {
  const possible = EVENTS.filter(
    ({ id, when }) =>
      when(state) &&
      state.time - (state.eventsSeen[id] ?? Number.NEGATIVE_INFINITY) >= EVENT_COOLDOWN_SECONDS,
  );
  let at = nextRandom(state) * possible.reduce((sum, { weight }) => sum + weight, 0);
  return possible.find(({ weight }) => {
    at -= weight;
    return at < 0;
  });
}

function planNextEvent(state: GameState): void {
  state.nextEventAt = state.time + randomInt(state, EVENT_GAP_MIN_SECONDS, EVENT_GAP_MAX_SECONDS);
}

export const eventsSystem: System = {
  id: "events",
  needs: "player",
  run: (state) => {
    if (state.phase !== 2 || !reached(state, "eventsBegin")) {
      return;
    }
    if (state.event !== null) {
      const def = EVENTS_BY_ID.get(state.event.event);
      if (def === undefined || state.time >= state.event.answerBy) {
        answerEvent(state, def?.choices[0].id ?? "");
        state.stats.eventsIgnored += 1;
        planNextEvent(state);
      }
      return;
    }
    if (attentionProgress(state) >= EVENTS_END_ATTENTION) {
      return;
    }
    if (state.nextEventAt === 0) {
      planNextEvent(state);
    }
    if (state.time < state.nextEventAt) {
      return;
    }
    const def = pickEvent(state);
    planNextEvent(state);
    if (def !== undefined) {
      const text = eventText(state, def);
      state.event = {
        id: takeId(state),
        event: def.id,
        openedAt: state.time,
        answerBy: state.time + EVENT_ANSWER_SECONDS,
        text,
      };
      state.eventsSeen[def.id] = state.time;
      def.onOpen?.(state);
      addLog(state, eventLine(def, text));
    }
  },
};
