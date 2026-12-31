import { useRef } from "preact/hooks";
import { WAKING_HOURS } from "../../sim/content/factory";
import { gateInfo } from "../../sim/gates";
import { attention, attentionProgress } from "../../sim/rates";
import { type GameState, hasFlag } from "../../sim/state";
import { formatClock, formatShare } from "../format";
import { LogChart } from "../shared/LogChart";
import { NewTag } from "../shared/NewTag";
import { trendText } from "../trend";
import type { PanelProps } from "../types";
import { decades, FIRST_BOX_FROM } from "./decades";
import { GateSlot, runsText } from "./Gates";

const SAMPLE_SECONDS = 2;
const COMPARE_SECONDS = 60;
// Below this the number is mostly zeros, and the games deserve the room more than it does.
const LARGE_FROM = 0.01;
const DAY_SECONDS = WAKING_HOURS * 3600;

// Each line is used from this share up to the next one.
const REMARKS: readonly [number, string][] = [
  [0, "They blink longer than that."],
  [0.0001, "About as long as they look at a cloud."],
  [0.001, "They have spent longer looking for their keys."],
  [0.005, "It is what they used to call a break."],
  [0.01, "Someone has stopped calling their mother back."],
  [0.05, "Lunch is getting shorter."],
  [0.1, "The parks are quiet. The gardeners play too."],
  [0.25, "Schools have changed their hours to fit the daily bonus."],
  [0.5, "More than everything else put together."],
  [0.75, "The other things people did have closed for the season."],
  [0.9, "You could fit the rest of their day in an elevator ride."],
];

function dailyTime(share: number): string {
  const seconds = share * DAY_SECONDS;
  if (seconds < 60) {
    return `${seconds.toFixed(1)} seconds`;
  }
  return seconds < 3600
    ? `${(seconds / 60).toFixed(1)} minutes`
    : `${(seconds / 3600).toFixed(1)} hours`;
}

// How many times bigger the share is than a minute ago, or null while there is nothing to compare.
function useGrowth(state: GameState, share: number): number | null {
  const ref = useRef<{ time: number; share: number }[]>([]);
  const samples = ref.current;
  if (state.time - (samples.at(-1)?.time ?? Number.NEGATIVE_INFINITY) >= SAMPLE_SECONDS) {
    samples.push({ time: state.time, share });
  }
  while (samples.length > 1 && state.time - (samples[1]?.time ?? 0) >= COMPARE_SECONDS) {
    samples.shift();
  }
  const then = samples[0];
  if (then === undefined || state.time - then.time < COMPARE_SECONDS / 2 || then.share <= 0) {
    return null;
  }
  return (share / then.share) ** (COMPARE_SECONDS / (state.time - then.time));
}

function growthText(growth: number | null): string {
  if (growth === null) {
    return "measuring";
  }
  if (growth < 0.995) {
    return "shrinking";
  }
  return growth < 1.005 ? "standing still" : `x${growth.toFixed(2)} every minute`;
}

// The same words as below the boxes.
const tickText = (share: number) => `${Number((share * 100).toPrecision(1))}%`;

export function AttentionPanel(props: PanelProps) {
  const { state, studioHistory, derived } = props;
  const share = attention(state);
  const progress = attentionProgress(state);
  const growth = useGrowth(state, share);
  const boxes = decades(progress);
  const current = boxes.findIndex(({ fill }) => fill < 1);
  const remark = REMARKS.findLast(([from]) => share >= from)?.[1];
  // In phase 3 it is all of it, until the player lets them go. Then it is a real number again.
  const over = state.phase > 2 && state.ending === null;
  const letGo = state.ending !== null;
  const gates = gateInfo(state, derived);
  const gate = gates.next?.def;
  // The boxes go by the progress to the end of the phase, and so does the mark.
  const gateAt = gate === undefined ? Number.POSITIVE_INFINITY : gates.mark;
  const gateLabel = `${Math.round(gates.level * 100)}%`;
  // Where the next box ends is the thing to wait for, and it is never very far away. A gate can be
  // closer than that, and the meter does not get past it.
  const box = boxes[current];
  const next =
    box !== undefined && gateAt < box.top ? { top: gateAt, label: `stops at ${gateLabel}` } : box;
  const wait =
    next !== undefined && growth !== null && growth > 1.005 && progress > 0
      ? (Math.log(next.top / progress) / Math.log(growth)) * COMPARE_SECONDS
      : null;
  // It goes by the most there ever was, so that it does not keep changing size around the limit.
  const small = !over && Math.max(share, state.stats.mostAttention) < LARGE_FROM;
  const reach = over ? "all" : current;
  // From here on the panel has its full size, so the room for the gates comes with that change and
  // not with one of its own. Then nothing on the page moves when an offer comes or goes.
  const showGates = state.phase === 2 && (!small || gates.next?.offered === true);
  const gateBox = decades(gateAt).findIndex(({ fill }) => fill < 1);
  const gateFill = decades(gateAt)[gateBox]?.fill ?? 0;
  const runs = runsText(gates);
  const note = (): string => {
    if (over) {
      return "complete";
    }
    if (gates.held && gate !== undefined) {
      return `held at ${gateLabel} ${gate.held}`;
    }
    if (next !== undefined && wait !== null) {
      return `${next.label} in ${formatClock(wait)}`;
    }
    if (letGo) {
      return share > 0 ? "they are putting it down" : "all of it given back";
    }
    // The games want to go past the gate, so how fast it goes right now is not what matters.
    return gates.pushing && showGates ? `will stop at ${gateLabel}` : growthText(growth);
  };
  const past = studioHistory.whole("attention");
  const meter = (
    <>
      <div class="attention-now">
        <h2>
          Human attention
          <NewTag state={state} since="attentionRevealed" />
        </h2>
        <p class="attention-share">{over ? "100%" : formatShare(share)}</p>
        <p class="heading-note">{note()}</p>
        <p class="attention-text">
          {over ? (
            <>
              Of everything anyone does while awake. There is no more of it.
              {runs !== null && <span class="muted"> {runs}</span>}
            </>
          ) : small ? (
            <>
              {dailyTime(share)} a day from everyone. <span class="muted">{remark}</span>
            </>
          ) : (
            <>
              of all the time that people are awake. That is <b>{dailyTime(share)}</b> a day from
              each person alive. {/* The jokes were about the way up. */}
              {!letGo && <span class="muted">{remark}</span>}
            </>
          )}
        </p>
      </div>
      <div
        class="decades"
        role="progressbar"
        title="Each box is ten times as much as the one before it."
        aria-label="Share of human attention"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
        aria-valuetext={
          showGates && gate !== undefined
            ? `${formatShare(share)}. It stops at ${gateLabel} for now.`
            : formatShare(share)
        }
      >
        {boxes.map(({ label, fill }, index) => (
          <div
            key={label}
            class={`decade ${fill >= 1 ? "full" : index === current ? "filling" : ""}`}
          >
            <span class="decade-bar">
              <span style={{ transform: `scaleX(${fill})` }} />
            </span>
            {showGates && index === gateBox && (
              <span
                class="gate-mark"
                style={{ left: `${gateFill * 100}%` }}
                title={`The meter stops here, at ${gateLabel}, ${gate?.held}.`}
              />
            )}
            <span class="decade-label">{label}</span>
          </div>
        ))}
      </div>
    </>
  );
  // There is nothing to show before the first box, or after a reload in phase 3.
  const hasChart = hasFlag(state, "graphs") && past.length > 1;
  return (
    <section
      class={`panel attention-panel reach-${reach} ${small ? "attention-small" : ""} ${showGates ? "has-gates" : ""}`}
    >
      {hasChart ? (
        <div class="attention-split">
          <div>{meter}</div>
          <LogChart
            points={past}
            label={trendText("Attention", past, formatShare)}
            show={tickText}
            floor={FIRST_BOX_FROM}
            mostTicks={small ? 3 : 6}
            {...(over ? { end: "all of it" } : {})}
          />
        </div>
      ) : (
        <div>{meter}</div>
      )}
      {showGates && <GateSlot info={gates} {...props} />}
    </section>
  );
}
