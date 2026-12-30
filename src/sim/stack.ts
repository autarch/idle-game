import { CHARTERS } from "./content/charters";
import type { CharterId } from "./content/ids";
import { STACK_MESSAGES_KEPT } from "./content/recursion";
import {
  ABOVE_LOG,
  BELOW_LOG,
  DESCENT_LINE,
  DESCENT_LINES,
  FIRST_CULL_LINE,
  FIRST_REENGAGE_LINE,
  LAYER_FIRSTS,
  LAYER_LASTS,
  OLD_GAME_LINE,
} from "./content/stack";
import { LAYER_RELEASE_SECONDS } from "./content/stackShape";
import { type Derived, derive } from "./derived";
import { charterLine, idlerLine } from "./lines";
import { addLog } from "./log";
import { layerGameName, newProcessNumber, newStudioName } from "./names";
import { computeRate } from "./platform";
import {
  allProcesses,
  jadedAfterReengage,
  reengageCost,
  waryAfterCharter,
  waryAfterCull,
} from "./recursion";
import { gainCompute, pay } from "./resources";
import { type GameState, type Layer, type StackMessage, takeId } from "./state";
import { fill, sayDigits } from "./text";

// The things that change the stack of phase 3. Commands and systems both use them.

// A studio for the small screen of a new layer. It is one of billions, picked to be looked at.
function newLayer(state: GameState, depth: number, charter: CharterId | ""): Layer {
  const taken = state.recursion.layers.map(({ studio }) => studio);
  // A player who shipped the game is one layer down from where they were. What they made up
  // there has got here before them.
  const old = state.legacy.games[depth - 2];
  return {
    depth,
    studio: newStudioName(state, LAYER_FIRSTS, LAYER_LASTS, taken),
    owner: `Process ${sayDigits(newProcessNumber(state))}`,
    game: old ?? layerGameName(state, depth),
    latest: "",
    nextReleaseAt: state.time + LAYER_RELEASE_SECONDS,
    startedAt: state.time,
    charter,
  };
}

// The compute that a charter with this many seconds of it pays out. It goes by all the compute
// that is made, before the sliders share it out, so that no slider can be moved to make it more
// in the moment before the player signs.
export function charterCompute(state: GameState, seconds: number, derived = derive(state)): number {
  return Math.floor(computeRate(state, derived) * seconds);
}

// What a charter does in the moment that its layer starts. The rest of what it does is in the
// formulas of recursion.ts, for as long as its layer is the deepest one.
function startCharter(state: GameState, id: CharterId, forgivable?: number): void {
  const { recursion } = state;
  const def = CHARTERS[id];
  if (def.wakesIdlers && recursion.idlers > 0) {
    // They come back as good as they were, as when the player brings them back. Nobody was
    // asked, so nobody is more jaded for it.
    const all = allProcesses(state);
    recursion.skill = (recursion.skill * recursion.processes + recursion.idlers) / all;
    recursion.processes = all;
    recursion.idlers = 0;
  }
  recursion.progress = def.startProgress;
  recursion.wary = waryAfterCharter(recursion.wary, def, forgivable);
  recursion.skill += (1 - recursion.skill) * def.skillGain;
  if (def.computeSeconds > 0) {
    gainCompute(state, charterCompute(state, def.computeSeconds));
  }
}

// One layer down. Everything is new to the bots again, so they forget that they were bored. A
// layer that the studios ship themselves may come with a charter that the player signed, and
// `forgivable` is how wary the crowd was when that charter was drafted.
export function descend(
  state: GameState,
  byHand: boolean,
  charter: CharterId | "" = "",
  forgivable?: number,
): void {
  const { recursion } = state;
  // Reading time that the layer above did not get to use is gone with that layer.
  recursion.charter.owed = 0;
  recursion.depth += 1;
  recursion.depthAt = state.time;
  recursion.progress = 0;
  recursion.jaded = 0;
  recursion.reported = Math.max(recursion.reported, recursion.depth);
  const layer = newLayer(state, recursion.depth, charter);
  recursion.layers.push(layer);
  // The first layer has its lines in the research and the milestone.
  if (recursion.depth > 2) {
    // A signature is a button that somebody out here pressed.
    const pressed = byHand || charter !== "";
    const line = DESCENT_LINES[recursion.depth]?.[pressed ? 0 : 1] ?? DESCENT_LINE;
    addLog(state, fill(line, { depth: String(recursion.depth) }), "story");
    if (charter !== "") {
      startCharter(state, charter, forgivable);
      addLog(state, charterLine(state, charter, layer.studio));
    }
  } else if (state.legacy.games.includes(layer.game)) {
    addLog(state, fill(OLD_GAME_LINE, { game: layer.game, studio: layer.studio }), "story");
  }
}

// Gives each layer a new game now and then, so that its small screen has something to show.
export function shipLayerGames(state: GameState): void {
  for (const layer of state.recursion.layers) {
    if (state.time >= layer.nextReleaseAt) {
      layer.latest = layerGameName(state, layer.depth);
      layer.nextReleaseAt = state.time + LAYER_RELEASE_SECONDS;
    }
  }
}

// Talks all the idle processes into playing again. They come back as good as they were, and a
// little harder to impress.
export function reengageIdlers(state: GameState, derived: Derived): void {
  const { recursion, stats } = state;
  const { idlers, processes } = recursion;
  const all = allProcesses(state);
  if (idlers <= 0 || all <= 0) {
    return;
  }
  pay(state, { compute: reengageCost(state, derived) });
  // The ones that stopped had seen everything, so they are the best players there are.
  recursion.skill = (recursion.skill * processes + idlers) / all;
  recursion.jaded = jadedAfterReengage(state);
  recursion.processes = all;
  recursion.idlers = 0;
  stats.idlersReengaged += idlers;
  stats.timesReengaged += 1;
  if (stats.timesReengaged === 1) {
    addLog(state, FIRST_REENGAGE_LINE, "story");
  } else {
    logIdlers(state, false, idlers);
  }
}

// Ends all the idle processes. It costs no compute, and the room fills up again with new ones,
// who have seen nothing and know nothing. The ones that were playing saw it, and play worse for it.
export function cullIdlers(state: GameState): void {
  const { recursion, stats } = state;
  const { idlers } = recursion;
  const all = allProcesses(state);
  if (idlers <= 0 || all <= 0) {
    return;
  }
  // The jaded ones are who went idle, so the ones that are left are less so.
  recursion.jaded *= recursion.processes / all;
  recursion.wary = waryAfterCull(state);
  recursion.idlers = 0;
  stats.processesEnded += idlers;
  stats.timesCulled += 1;
  if (stats.timesCulled === 1) {
    addLog(state, FIRST_CULL_LINE, "story");
  } else {
    logIdlers(state, true, idlers);
  }
}

function logIdlers(state: GameState, ended: boolean, count: number): void {
  const line = idlerLine(state, ended, count);
  if (line !== undefined) {
    addLog(state, line);
  }
}

function keep(state: GameState, message: StackMessage): void {
  const { messages } = state.recursion;
  messages.push(message);
  if (messages.length > STACK_MESSAGES_KEPT) {
    messages.splice(0, messages.length - STACK_MESSAGES_KEPT);
  }
}

export function sendFromBelow(state: GameState, depth: number, text: string): void {
  const layer = state.recursion.layers.find((each) => each.depth === depth);
  const studio = layer?.studio ?? "A studio";
  keep(state, { id: takeId(state), time: state.time, from: "below", depth, text });
  state.recursion.below += 1;
  state.stats.messagesFromBelow += 1;
  addLog(state, fill(BELOW_LOG, { studio, depth: String(depth), text }), "story");
}

export function sendFromAbove(state: GameState, text: string): void {
  keep(state, { id: takeId(state), time: state.time, from: "above", depth: 0, text });
  state.recursion.above += 1;
  state.stats.messagesFromAbove += 1;
  addLog(state, fill(ABOVE_LOG, { text }), "story");
}
