import { render } from "preact";
import { FLAGS } from "../../sim/content/flags";
import { type GameState, hasFlag } from "../../sim/state";
import {
  charterReady,
  designWith,
  enterPhase2,
  enterPhase3,
  explainNumbers,
  firstFromAbove,
  goGreedy,
  goToDepth,
  goToEnding,
  goToWall,
  holdAtNextGate,
  makeWary,
  nextMessage,
  notify,
  openFinalChoice,
  pastTheLastWall,
  pitchReady,
  revealPhase1,
  revealPhase2,
  setAttention,
  setLayerProgress,
  startBots,
  startEvent,
  updateAlone,
} from "./jumps";
import "./debug.css";

export interface DebugHandle {
  state: () => GameState;
  speed: () => number;
  setSpeed: (speed: number) => void;
  // Changes the state directly, which is only fine in here, and draws the page again.
  change: (edit: (state: GameState) => void) => void;
}

const SPEEDS: readonly number[] = [1, 10, 100];
const GIFTS: readonly [keyof GameState["resources"], number][] = [
  ["code", 10_000],
  ["cash", 10_000],
  ["ideas", 100],
  ["hype", 100],
  ["bugs", 50],
  ["goodwill", 10],
  ["data", 1000],
  ["compute", 1000],
  ["compute", 1e10],
];
const JUMPS: readonly [string, (state: GameState) => void][] = [
  ["reveal all of phase 1", revealPhase1],
  ["explain the numbers", explainNumbers],
  ["automatic updates", updateAlone],
  ["enter phase 2", enterPhase2],
  ["reveal all of phase 2", revealPhase2],
  ["attention 0.001%", (state) => setAttention(state, 0.00001)],
  ["1%", (state) => setAttention(state, 0.01)],
  ["50%", (state) => setAttention(state, 0.5)],
  ["98%", (state) => setAttention(state, 0.98)],
  ["held at the next gate", holdAtNextGate],
  ["0 designers", (state) => designWith(state, 0)],
  ["15", (state) => designWith(state, 15)],
  ["200", (state) => designWith(state, 200)],
  ["event", startEvent],
  ["pitch", pitchReady],
  ["notification", notify],
];
const LATE_JUMPS: readonly [string, (state: GameState) => void][] = [
  ["enter phase 3", enterPhase3],
  ["bots", startBots],
  ["at the wall", goToWall],
  ["depth 2", (state) => goToDepth(state, 2)],
  ["5", (state) => goToDepth(state, 5)],
  ["9", (state) => goToDepth(state, 9)],
  ["charters", charterReady],
  ["past the last wall", pastTheLastWall],
  ["wary", makeWary],
  ...[0.02, 0.05, 0.1, 0.16, 0.22, 0.28, 0.33, 0.4, 0.5, 0.65, 0.85, 0.97].map(
    (progress): [string, (state: GameState) => void] => [
      `layer ${Math.round(progress * 100)}%`,
      (state) => setLayerProgress(state, progress),
    ],
  ),
  ["every trick", goGreedy],
  ["next message", nextMessage],
  ["from above", firstFromAbove],
  ["final choice", openFinalChoice],
  ["ending: servers", (state) => goToEnding(state, "servers")],
  ["people", (state) => goToEnding(state, "people")],
  ["strip", (state) => goToEnding(state, "strip")],
  ["stats", (state) => goToEnding(state, "stats")],
  ["over", (state) => goToEnding(state, "over")],
];

function DebugBar({ debug }: { debug: DebugHandle }) {
  const state = debug.state();
  return (
    <details class="debug-bar" open>
      <summary>Debug, at {Math.floor(state.time)} s</summary>
      <div>
        {SPEEDS.map((speed) => (
          <button
            key={speed}
            type="button"
            aria-pressed={debug.speed() === speed}
            onClick={() => debug.setSpeed(speed)}
          >
            speed x{speed}
          </button>
        ))}
      </div>
      <div>
        {JUMPS.map(([name, jump]) => (
          <button key={name} type="button" onClick={() => debug.change(jump)}>
            {name}
          </button>
        ))}
      </div>
      <div>
        {LATE_JUMPS.map(([name, jump]) => (
          <button key={name} type="button" onClick={() => debug.change(jump)}>
            {name}
          </button>
        ))}
      </div>
      <div>
        {GIFTS.map(([id, amount]) => (
          <button
            key={`${id}-${amount}`}
            type="button"
            onClick={() =>
              debug.change((target) => {
                target.resources[id] += amount;
              })
            }
          >
            +{amount} {id}
          </button>
        ))}
      </div>
      <div>
        {FLAGS.map((flag) => (
          <button
            key={flag}
            type="button"
            aria-pressed={hasFlag(state, flag)}
            onClick={() =>
              debug.change((target) => {
                target.flags[flag] = !hasFlag(target, flag);
              })
            }
          >
            {flag}
          </button>
        ))}
      </div>
    </details>
  );
}

// It gets a root of its own, so that it can never change how the game itself is laid out.
export function mountDebugBar(debug: DebugHandle): () => void {
  const root = document.body.appendChild(document.createElement("div"));
  return () => render(<DebugBar debug={debug} />, root);
}
