import { GREED_MAX } from "../content/greed";
import { STAFF_IDS, type StaffId } from "../content/ids";
import { STAFF_BY_ID } from "../content/staff";
import { FORUM_COOLDOWN_SECONDS, HYPE_PER_POST } from "../content/work";
import { derive } from "../derived";
import { crunchLine, fireLine, forumLine } from "../lines";
import { addLog } from "../log";
import { reached } from "../milestones";
import { automationUnlocked } from "../platform";
import { bugsPerFix, canStartCrunch, crunchCrew } from "../rates";
import { hasFlag, ownedCount } from "../state";
import type { CommandHandlers } from "./types";

export type StudioCommand =
  | { type: "postOnForum" }
  | { type: "fixBug" }
  | { type: "setGreed"; value: number }
  | { type: "setCrunch"; on: boolean }
  | { type: "fireStaff"; id: StaffId };

export const studioHandlers: CommandHandlers<StudioCommand> = {
  postOnForum: {
    canApply: (state) => reached(state, "forumRevealed") && state.time >= state.forumReadyAt,
    apply: (state) => {
      state.forumReadyAt = state.time + FORUM_COOLDOWN_SECONDS;
      state.resources.hype += HYPE_PER_POST * derive(state).hypeMult;
      state.stats.forumPosts += 1;
      addLog(state, forumLine(state));
    },
  },
  fixBug: {
    canApply: (state) => reached(state, "bugsRevealed") && state.resources.bugs >= 1,
    apply: (state) => {
      const fixed = bugsPerFix(state);
      state.resources.bugs -= fixed;
      state.stats.bugsFixed += fixed;
    },
  },
  setGreed: {
    canApply: (state, { value }) =>
      reached(state, "greedRevealed") && Number.isFinite(value) && value >= 0 && value <= GREED_MAX,
    apply: (state, { value }) => {
      state.greed = Math.round(value);
      // The player took the dial back. Otherwise the tests would move it again at once.
      if (automationUnlocked(state, "greed")) {
        state.automation.greed = false;
      }
    },
  },
  setCrunch: {
    canApply: (state, { on }) =>
      reached(state, "crunchRevealed") &&
      typeof on === "boolean" &&
      state.crunch !== on &&
      // Nobody is left to work late once the cash is dead.
      !hasFlag(state, "cashDead") &&
      (!on || canStartCrunch(state)),
    apply: (state, { on }) => {
      state.crunch = on;
      addLog(state, crunchLine(state, on, crunchCrew(state) === "machines"));
    },
  },
  fireStaff: {
    canApply: (state, { id }) => STAFF_IDS.includes(id) && ownedCount(state, id) > 0,
    apply: (state, { id }) => {
      state.owned[id] = ownedCount(state, id) - 1;
      if (automationUnlocked(state, "hiring")) {
        // HR would fill the seat before the door had closed.
        state.automation.hiring = false;
      }
      state.stats.staffFired += 1;
      addLog(state, fireLine(state, STAFF_BY_ID.get(id)?.title ?? id));
    },
  },
};
