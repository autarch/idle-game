import { SCHEDULED_POSTS_ID } from "../content/ids";
import { FORUM_COOLDOWN_SECONDS, HYPE_DECAY_PER_SECOND, HYPE_PER_POST } from "../content/work";
import { bugsFixedRate, bugsMadeRate, codeRate, hypeRate, ideaRate } from "../rates";
import { gainCode, gainIdeas } from "../resources";
import { ownedCount } from "../state";
import { autoUpdateShare, runAutoUpdates } from "../updates";
import type { System } from "./types";

export const codeSystem: System = {
  id: "code",
  needs: "staff",
  run: (state, { dt, derived }) => {
    const lines = codeRate(state, derived) * dt;
    gainCode(state, lines);
    // Automatic updates take their share of what was just written, and never touch the pile.
    const aside = lines * autoUpdateShare(state, derived);
    state.resources.code -= aside;
    state.autoUpdate.pool += aside;
    runAutoUpdates(state, derived);
    const made = bugsMadeRate(state, derived) * dt;
    state.stats.bugsMade += made;
    const { bugs } = state.resources;
    state.resources.bugs = Math.max(0, bugs + made - bugsFixedRate(state, derived) * dt);
  },
};

export const ideasSystem: System = {
  id: "ideas",
  needs: "staff",
  run: (state, { dt, derived }) => {
    gainIdeas(state, ideaRate(state, derived) * dt);
  },
};

export const hypeSystem: System = {
  id: "hype",
  run: (state, { dt }) => {
    state.resources.hype *= Math.exp(-HYPE_DECAY_PER_SECOND * dt);
  },
};

// Apart from the decay, since hype still fades when everyone has gone home.
export const buzzSystem: System = {
  id: "buzz",
  needs: "staff",
  run: (state, { dt, derived }) => {
    state.resources.hype += hypeRate(state, derived) * dt;
    // The script takes the chore off the player's hands. Its posts are not in the log, or there would
    // soon be nothing else in it.
    if (ownedCount(state, SCHEDULED_POSTS_ID) > 0 && state.time >= state.forumReadyAt) {
      state.forumReadyAt = state.time + FORUM_COOLDOWN_SECONDS;
      state.resources.hype += HYPE_PER_POST * derived.hypeMult;
    }
  },
};
