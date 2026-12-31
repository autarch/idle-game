import {
  BELOW_STOP_LINE,
  LAST_WORD_SECONDS,
  LAYER_STOP_LINE,
  LET_GO_HEADLINE_SECONDS,
  LET_GO_HEADLINES,
  lastWord,
  OVER_LINE,
  PEOPLE_DONE_LINE,
  PEOPLE_LINE,
  PEOPLE_SECONDS,
  PROCESSES_STOP_LINE,
  PROCESSES_STOP_PER_SECOND,
  SERVERS_FIRST_SECONDS,
  SERVERS_LAYER_SECONDS,
  SERVERS_PAUSE_SECONDS,
  STATS_LINE,
  STATS_SECONDS,
  STRIP_FIRST_SECONDS,
  STRIP_LINE,
  STRIP_QUICK_SECONDS,
  STRIP_SECONDS,
  STRIP_STEPS,
} from "../content/endings";
import { HUMANS } from "../content/factory";
import { GATES } from "../content/gates";
import { THEME_IDS } from "../content/ids";
import { addLog } from "../log";
import { attention, portfolioPlayers } from "../rates";
import { sendFromAbove } from "../stack";
import { type Ending, type EndingStage, type GameState, hasFlag, ownedCount } from "../state";
import { fill } from "../text";
import { addHeadline } from "./ticker";
import type { System } from "./types";

function enter(state: GameState, ending: Ending, stage: EndingStage, line: string): void {
  ending.stage = stage;
  ending.stageAt = state.time;
  ending.step = 0;
  ending.nextAt = state.time;
  addLog(state, line, "story");
}

// The stack goes dark from the bottom up, one layer at a time.
function stopServers(state: GameState, ending: Ending, dt: number): void {
  const { recursion } = state;
  const elapsed = state.time - ending.stageAt;
  const kept = Math.exp(-PROCESSES_STOP_PER_SECOND * dt);
  recursion.processes *= kept;
  recursion.idlers *= kept;

  while (elapsed >= SERVERS_FIRST_SECONDS + ending.step * SERVERS_LAYER_SECONDS) {
    const layer = recursion.layers.pop();
    if (layer === undefined) {
      break;
    }
    const depth = String(layer.depth);
    if (ending.step === 0 && recursion.reported > layer.depth) {
      addLog(state, fill(BELOW_STOP_LINE, { depth }), "story");
    }
    addLog(state, fill(LAYER_STOP_LINE, { studio: layer.studio, depth }), "story");
    ending.step += 1;
  }
  const quiet = SERVERS_FIRST_SECONDS + ending.step * SERVERS_LAYER_SECONDS;
  if (recursion.layers.length > 0 || elapsed < quiet) {
    return;
  }
  if (recursion.processes + recursion.idlers > 0) {
    recursion.processes = 0;
    recursion.idlers = 0;
    addLog(state, PROCESSES_STOP_LINE, "story");
  }
  if (elapsed >= quiet + SERVERS_PAUSE_SECONDS) {
    enter(state, ending, "people", PEOPLE_LINE);
  }
}

// On the way up, the meter stopped at each gate until the Generator had taken a job over from
// people. On the way down it gives them the controls of those machines, as the meter falls past the
// same marks, the last one built first. The machines keep running. Nothing is kept about which
// were handed over: it is each one whose mark the meter passed in this step.
function handOver(state: GameState, before: number, after: number): void {
  for (const gate of GATES.toReversed()) {
    if (ownedCount(state, gate.id) > 0 && gate.level <= before && gate.level > after) {
      addLog(state, gate.handOver, "story");
      addHeadline(state, gate.handOverHeadline);
    }
  }
}

// People put the phone down. The attention meter is worked out from how many of them still play,
// so it runs back to zero by itself.
function releasePeople(state: GameState, ending: Ending): void {
  const elapsed = state.time - ending.stageAt;
  const left = HUMANS * Math.max(0, 1 - elapsed / PEOPLE_SECONDS);
  const now = portfolioPlayers(state);
  const before = attention(state);
  for (const id of THEME_IDS) {
    const theme = state.portfolio.themes[id];
    theme.players = now > 0 ? (theme.players * Math.min(now, left)) / now : 0;
  }
  handOver(state, before, attention(state));
  while (
    ending.step < LET_GO_HEADLINES.length &&
    elapsed >= ending.step * LET_GO_HEADLINE_SECONDS
  ) {
    const text = LET_GO_HEADLINES[ending.step] ?? "";
    addHeadline(state, text);
    // A studio that never built the ticker reads the news the old way.
    if (!hasFlag(state, "newsTicker")) {
      addLog(state, text);
    }
    ending.step += 1;
  }
  if (left <= 0 && ending.step >= LET_GO_HEADLINES.length) {
    addLog(state, PEOPLE_DONE_LINE, "story");
    enter(state, ending, "strip", STRIP_LINE);
    ending.nextAt = state.time + STRIP_FIRST_SECONDS;
  }
}

// Everything that research put on the page comes off again, one step at a time. The UI draws from
// the flags, so this is all it takes. A step that shows gets time to be seen, and the rest go by
// quickly. It is one step for each tick at the most, so that a save from the middle of this, made
// before the steps had lengths, goes on from where it was.
function stripPage(state: GameState, ending: Ending): void {
  if (state.time < ending.nextAt) {
    return;
  }
  const next = STRIP_STEPS.find(({ flags }) => flags.some((flag) => hasFlag(state, flag)));
  if (next === undefined) {
    enter(state, ending, "stats", STATS_LINE);
    return;
  }
  for (const flag of next.flags) {
    delete state.flags[flag];
  }
  if (next.log !== undefined) {
    addLog(state, next.log, "story");
  }
  ending.step += 1;
  ending.nextAt = state.time + (next.seen ? STRIP_SECONDS : STRIP_QUICK_SECONDS);
}

// The numbers stand still. The ones above write one more line into their report, and that is all.
function lastNumbers(state: GameState, ending: Ending): void {
  const elapsed = state.time - ending.stageAt;
  if (ending.step === 0 && elapsed >= LAST_WORD_SECONDS) {
    sendFromAbove(state, lastWord(state));
    ending.step = 1;
  }
  if (elapsed >= STATS_SECONDS) {
    enter(state, ending, "over", OVER_LINE);
  }
}

// The player let them go. This is the only thing that still runs, and when it is done, nothing
// does. It waits for the player, since nobody should come back to find that it is all over.
export const shutdownSystem: System = {
  id: "shutdown",
  needs: "player",
  run: (state, { dt }) => {
    const { ending } = state;
    if (ending === null) {
      return;
    }
    if (ending.stage === "servers") {
      stopServers(state, ending, dt);
    } else if (ending.stage === "people") {
      releasePeople(state, ending);
    } else if (ending.stage === "strip") {
      stripPage(state, ending);
    } else if (ending.stage === "stats") {
      lastNumbers(state, ending);
    }
  },
};
