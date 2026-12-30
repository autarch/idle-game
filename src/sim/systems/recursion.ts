import { runCharters } from "../charters";
import {
  ABOVE_FIRST_GAP_SECONDS,
  ABOVE_GAP_SECONDS,
  BELOW_GAP_SECONDS,
  BEYOND_WORK,
  FINAL_DEPTH,
  IDLE_POLICY_SHARE,
  IDLER_EXIT_PER_SECOND,
  LATE_GAP_SECONDS,
  LATE_PATIENCE_SECONDS,
  SKILL_PER_SECOND,
  SPAWN_PER_SECOND,
  STUDIO_SIMULATOR_ID,
  WARY_SECONDS,
} from "../content/recursion";
import {
  ABOVE_MESSAGES,
  BELOW_MESSAGES,
  charterNote,
  LAST_WALL_LINE,
  WALL_LINE,
} from "../content/stack";
import type { Derived } from "../derived";
import { addLog } from "../log";
import { codePerClick } from "../rates";
import {
  allProcesses,
  autoClickRate,
  boredomRate,
  engagementRate,
  idlePolicyUnlocked,
  idleShare,
  layerPeople,
  pastLastWall,
  processRoom,
  reengageCost,
  splitCompute,
  stackShipsItself,
  wallWork,
} from "../recursion";
import { canAfford, gainCode, gainCompute } from "../resources";
import {
  cullIdlers,
  descend,
  reengageIdlers,
  sendFromAbove,
  sendFromBelow,
  shipLayerGames,
} from "../stack";
import { type GameState, ownedCount } from "../state";
import { fill, sayNumber } from "../text";
import type { System } from "./types";

// Fills the room with new processes, or ends some when there is less room than before.
function runProcesses(state: GameState, dt: number, derived: Derived): void {
  const { recursion } = state;
  const room = processRoom(state, derived);
  const all = allProcesses(state);
  if (all > room) {
    const kept = all > 0 ? room / all : 0;
    recursion.processes *= kept;
    recursion.idlers *= kept;
  } else {
    const born = (room - all) * (1 - Math.exp(-SPAWN_PER_SECOND * dt));
    if (born > 0) {
      // New ones know nothing yet and have seen nothing yet, and bring the averages down.
      const old = recursion.processes / (recursion.processes + born);
      recursion.skill *= old;
      recursion.wary *= old;
      recursion.processes += born;
    }
  }
  recursion.skill = 1 - (1 - recursion.skill) * Math.exp(-SKILL_PER_SECOND * dt);
  recursion.wary *= Math.exp(-dt / WARY_SECONDS);

  const bored = recursion.processes * (1 - Math.exp(-boredomRate(state, derived) * dt));
  recursion.processes -= bored;
  recursion.idlers = (recursion.idlers + bored) * Math.exp(-IDLER_EXIT_PER_SECOND * dt);
}

// Does what the player asked for with the idle ones, once there are enough of them to bother.
function runIdlePolicy(state: GameState, derived: Derived): void {
  const { idlePolicy } = state.recursion;
  if (!idlePolicyUnlocked(state) || idleShare(state) < IDLE_POLICY_SHARE) {
    return;
  }
  if (idlePolicy === "cull") {
    cullIdlers(state);
  } else if (
    idlePolicy === "reengage" &&
    canAfford(state, { compute: reengageCost(state, derived) })
  ) {
    reengageIdlers(state, derived);
  }
}

// The bots play, and the deepest layer of them gets closer to having nobody left to win.
function runStack(state: GameState, dt: number, derived: Derived): void {
  const { recursion, stats } = state;
  const cycles = engagementRate(state, derived) * dt;
  stats.cyclesCaptured += cycles;
  stats.mostProcesses = Math.max(stats.mostProcesses, allProcesses(state));
  if (pastLastWall(state)) {
    // The stack goes on where the player can't see it. Only the next layer counts, so that
    // time away does not save up a row of messages.
    recursion.beyond = Math.min(1, recursion.beyond + cycles / BEYOND_WORK);
  }
  if (recursion.progress >= 1) {
    return;
  }
  // A layer that was signed for gets the time back that its drafts lay on the table: it does its
  // work twice for that long. See signCharter.
  const { charter } = recursion;
  const twice = Math.min(charter.owed, dt);
  charter.owed -= twice;
  const work = cycles * (1 + (dt > 0 ? twice / dt : 0));
  recursion.progress = Math.min(1, recursion.progress + work / wallWork(state));
  if (recursion.progress < 1 || recursion.depth < 2) {
    return;
  }
  const depth = String(recursion.depth);
  if (recursion.depth >= FINAL_DEPTH) {
    addLog(state, fill(LAST_WALL_LINE, { depth }), "story");
  } else if (!stackShipsItself(state)) {
    addLog(state, fill(WALL_LINE, { depth }), "story");
  }
}

// Everything about the synthetic players that goes on without the player. It is tied to the same
// hours as the factory of phase 2, so that a night away does not play the rest of the game.
export const recursionSystem: System = {
  id: "recursion",
  needs: "staff",
  run: (state, { dt, derived, presence }) => {
    const { recursion } = state;
    if (!recursion.open) {
      return;
    }
    if (presence === "player") {
      recursion.unseenDescents = 0;
    }
    if (recursion.depth === 1 && ownedCount(state, STUDIO_SIMULATOR_ID) > 0) {
      descend(state, true);
    }
    // A layer at its wall ships the next one by itself, once the studio has invented prestige.
    // It asks for a charter first. With nobody at the screen it goes down once, without one, and
    // then waits at the next wall. The way down is the best part, and a player who went for lunch
    // at depth 4 should not come back to depth 9.
    runCharters(state, dt, presence);
    gainCompute(state, splitCompute(state, "build", derived) * dt);
    runProcesses(state, dt, derived);
    runIdlePolicy(state, derived);
    runStack(state, dt, derived);
    shipLayerGames(state);
  },
};

// The page presses its own Write code button. It only does that in front of someone: not while
// the game is closed, and not in a tab that nobody can see. Every one of these clicks is shown on
// the button, so one that nobody could have seen would be a number from nowhere. It also keeps a
// later run, where the button clicks from the first second, from playing its garage in a hidden
// tab.
export const autoClickerSystem: System = {
  id: "autoClicker",
  needs: "player",
  run: (state, { dt, derived }) => {
    const rate = autoClickRate(state, derived);
    if (rate <= 0) {
      return;
    }
    const { recursion, stats } = state;
    recursion.autoClickDue += rate * dt;
    const clicks = Math.floor(recursion.autoClickDue);
    if (clicks > 0) {
      recursion.autoClickDue -= clicks;
      stats.autoClicks += clicks;
      gainCode(state, clicks * codePerClick(state, derived));
    }
  },
};

// Messages from below, then from above, then the last two buttons. All of it waits for the player.
export const messagesSystem: System = {
  id: "messages",
  needs: "player",
  run: (state) => {
    const { recursion } = state;
    if (!recursion.open || recursion.choice || state.time < recursion.nextMessageAt) {
      return;
    }
    // Past the last wall, each message also waits for one more layer below what the player can
    // see. A stack that plays well gets them sooner, and a stack that does not gets them anyway.
    const late = pastLastWall(state);
    const patient = state.time < recursion.nextMessageAt + LATE_PATIENCE_SECONDS;
    if (late && recursion.beyond < 1 && patient) {
      return;
    }
    const below = BELOW_MESSAGES[recursion.below];
    const above = ABOVE_MESSAGES[recursion.above];
    if (below !== undefined) {
      if (recursion.depth < below.depth || (below.atWall === true && recursion.progress < 1)) {
        return;
      }
      const people = sayNumber(layerPeople(below.depth));
      // A studio that was given a charter has something to say about it.
      const charter = recursion.layers.find(({ depth }) => depth === below.depth)?.charter ?? "";
      const note = charterNote(below.depth, charter, below.atWall === true);
      const text = fill(below.text, { people });
      sendFromBelow(state, below.depth, note === "" ? text : `${text} ${note}`);
      recursion.reported = Math.max(recursion.reported, below.reported ?? 0);
      const last = recursion.below >= BELOW_MESSAGES.length;
      const gap = last ? ABOVE_FIRST_GAP_SECONDS : late ? LATE_GAP_SECONDS : BELOW_GAP_SECONDS;
      recursion.nextMessageAt = state.time + gap;
    } else if (above !== undefined) {
      sendFromAbove(state, above(state));
      recursion.nextMessageAt = state.time + ABOVE_GAP_SECONDS;
    } else {
      recursion.choice = true;
    }
    // A layer that was not done when the message came anyway keeps what it has. A bar that fell
    // back to nothing without ever filling looked broken.
    if (late && recursion.beyond >= 1) {
      recursion.beyond = 0;
    }
  },
};
