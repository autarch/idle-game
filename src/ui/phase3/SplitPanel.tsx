import { useRef } from "preact/hooks";
import { FUN_MAX } from "../../sim/content/recursion";
import { computeRate } from "../../sim/platform";
import { allProcesses, fun, processRoom, splitCompute } from "../../sim/recursion";
import { SPLIT_IDS, type SplitId } from "../../sim/state";
import { formatAmount, formatNumber, formatRate } from "../format";
import { ShareHand, wholeSharesOf } from "../phase2/allocation";
import { NewTag } from "../shared/NewTag";
import type { PanelProps } from "../types";
import { label } from "../words";

interface Share {
  name: string;
  // What the player gets out of it at this moment. The bold part comes first.
  now: (props: PanelProps) => [string, string];
}

const SHARES: Readonly<Record<SplitId, Share>> = {
  games: {
    name: "Make games",
    now: ({ state }) => {
      const now = fun(state);
      return [
        `Fun x${now.toFixed(2)}.`,
        now <= 0
          ? "They have nothing to play, so they are worth nothing."
          : now >= FUN_MAX
            ? "They have more games than they can play. More would not help."
            : "That is what each process is worth, and how slowly it gets bored.",
      ];
    },
  },
  players: {
    name: "Run players",
    now: ({ state, derived }) => {
      const room = processRoom(state, derived);
      const all = allProcesses(state);
      return [
        `Room for ${formatNumber(state, room)}.`,
        all > room * 1.001
          ? "That is fewer than are running. The rest are being shut down."
          : `${formatNumber(state, all)} are running. The room fills up by itself.`,
      ];
    },
  },
  build: {
    name: "Keep to spend",
    now: ({ state, derived }) => [
      `${formatAmount(state, splitCompute(state, "build", derived))} a second goes to the bank.`,
      "It is the only thing left to pay with.",
    ],
  },
};

// The main dial of phase 3: three shares of all the compute there is.
export function SplitPanel(props: PanelProps) {
  const { state, game, derived } = props;
  const handRef = useRef<ShareHand<SplitId> | null>(null);
  handRef.current ??= new ShareHand(SPLIT_IDS);
  const hand = handRef.current;
  const move = (id: SplitId, value: number) =>
    game.dispatch({ type: "setSplit", shares: hand.move(state.recursion.split, id, value) });
  const shares = wholeSharesOf(SPLIT_IDS, state.recursion.split);
  return (
    <section class="panel split-panel">
      <h2>
        <span>
          {label(state, "Compute")}
          <NewTag state={state} since="splitRevealed" />
        </span>
        <span class="heading-note">{formatRate(state, computeRate(state, derived))}</span>
      </h2>
      <ul class="jobs">
        {SPLIT_IDS.map((id) => {
          const { name, now } = SHARES[id];
          const [result, more] = now(props);
          return (
            <li key={id}>
              <div class="split-line">
                <b>{label(state, name)}</b>
                <span class="figure">{shares[id]}%</span>
              </div>
              <input
                type="range"
                aria-label={name}
                aria-valuetext={`${shares[id]}%. ${result}`}
                min={0}
                max={100}
                value={shares[id]}
                onInput={(event) => move(id, event.currentTarget.valueAsNumber)}
              />
              <p class="job-now">
                <b>{result}</b> {more}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
