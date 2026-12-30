import { charterInfo } from "../../sim/charters";
import { FINAL_DEPTH, LAYER_ENGAGEMENT } from "../../sim/content/recursion";
import type { Derived } from "../../sim/derived";
import { reached } from "../../sim/milestones";
import {
  atWall,
  cyclesPerProcess,
  engagementRate,
  pastLastWall,
  secondsToWall,
  waryMult,
} from "../../sim/recursion";
import { type GameState, hasFlag } from "../../sim/state";
import { formatClock, formatNumber, formatShare } from "../format";
import { LogChart } from "../shared/LogChart";
import { NewTag } from "../shared/NewTag";
import { TopLineTip, useTips } from "../shared/TopLineTip";
import { trendText } from "../trend";
import type { PanelProps } from "../types";
import { label } from "../words";
import { charterName } from "./Charters";

// How far the first bots must be before the page guesses when they are done. They start slowly and
// speed up a lot, so an early guess would be ten times too long, and somebody might believe it.
const GUESS_FROM = 0.2;
// Nothing keeps its speed for longer than this, so a clock would only look like bad news.
const LONGEST_GUESS_SECONDS = 3 * 3600;

// What stands between the deepest layer and its wall, in words.
function wallText(state: GameState, derived: Derived, wait: number): string {
  const { depth } = state.recursion;
  if (state.ending !== null) {
    return "The servers are stopping.";
  }
  if (atWall(state)) {
    if (depth === 1) {
      return "They have played everything there is.";
    }
    if (depth >= FINAL_DEPTH) {
      return "Everyone down there is playing. It did not ask you for anything.";
    }
    const { unsignedIn } = charterInfo(state, derived);
    return unsignedIn !== null
      ? `Everyone down there is playing. The next layer needs a charter from you, or it starts plain in ${formatClock(Math.ceil(unsignedIn))}.`
      : "Everyone down there is playing. It is waiting for you.";
  }
  if (depth === 1 && state.recursion.progress < GUESS_FROM && Number.isFinite(wait)) {
    return "Most of the games are still new to them.";
  }
  const when = !Number.isFinite(wait)
    ? "nobody is playing"
    : wait > LONGEST_GUESS_SECONDS
      ? "a long time, at this speed"
      : `about ${formatClock(wait)} at this speed`;
  return depth === 1 ? `Until they have played everything: ${when}.` : `Until its wall: ${when}.`;
}

// The number that phase 3 is about, in the place where the attention of people used to be.
export function CyclesPanel(props: PanelProps) {
  const { state, derived, studioHistory } = props;
  const tips = useTips();
  const { depth, progress, processes, wary, beyond } = state.recursion;
  const worse = Math.round((1 - waryMult(wary)) * 100);
  const rate = engagementRate(state, derived);
  const each = cyclesPerProcess(state, derived);
  const hasWall = reached(state, "wallMeterRevealed");
  const charter = charterName(state);
  const past = studioHistory.whole("cycles");
  const show = (value: number) => formatNumber(state, value);
  const meter = (
    <>
      <div class="attention-now tip-anchor tip-below">
        <h2>
          {label(state, "Synthetic attention")}
          <NewTag state={state} since="syntheticOn" />
        </h2>
        {state.ending === null && (
          <TopLineTip {...props} id="cycles" name="Synthetic attention" tips={tips} />
        )}
        <p class="attention-share">{show(rate)}</p>
        <p class="heading-note">cycles a second</p>
        <p class="attention-text">
          {state.ending !== null ? (
            <>
              <b>{show(processes)}</b> processes are still running.{" "}
            </>
          ) : (
            <>
              <b>{show(processes)}</b> processes play, and each is worth{" "}
              {each < 100 ? each.toFixed(2) : show(each)}
              {depth > 1 && `, which is x${LAYER_ENGAGEMENT} for each layer`}.{" "}
            </>
          )}
          {worse > 0 && state.ending === null && (
            <>
              They saw what happened to the idle ones, and play <b>{worse}% worse</b>.{" "}
            </>
          )}
          <span class="muted">{show(state.stats.cyclesCaptured)} cycles captured so far.</span>
        </p>
      </div>
      {hasWall && (
        <div class="wall">
          <p class="split-line">
            <b>
              {depth === 1 ? "Games they have played" : `Depth ${depth}`}
              {charter !== undefined && ` (${charter})`}
              <NewTag state={state} since="wallMeterRevealed" />
            </b>
            <span class="figure">
              {depth === 1 ? formatShare(progress) : `${formatShare(progress)} of the way`}
            </span>
          </p>
          <span
            class="wall-bar"
            role="progressbar"
            aria-label={depth === 1 ? "Games played" : "Way to the wall"}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
          >
            <span style={{ transform: `scaleX(${progress})` }} />
          </span>
          <p class="muted wall-text">{wallText(state, derived, secondsToWall(state, derived))}</p>
          {/* What it is has no name on purpose. The one thing the player must see is that it
              fills with what they capture, so that the split and the idle ones still matter. */}
          {pastLastWall(state) && state.ending === null && (
            <div class="beyond">
              <p class="split-line">
                <b>Below that</b>
                <span class="figure">{Math.floor(beyond * 100)}%</span>
              </p>
              <span
                class="wall-bar"
                role="progressbar"
                aria-label="Below that"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.floor(beyond * 100)}
              >
                <span style={{ transform: `scaleX(${beyond})` }} />
              </span>
              <p class="muted wall-text">Every cycle they play goes there now.</p>
            </div>
          )}
        </div>
      )}
    </>
  );
  return (
    <section class={`panel attention-panel cycles-panel ${atWall(state) ? "at-wall" : ""}`}>
      {hasFlag(state, "graphs") && past.length > 1 ? (
        <div class="attention-split">
          <div>{meter}</div>
          <LogChart
            points={past}
            label={trendText("Cycles a second", past, show)}
            show={show}
            floor={1}
            mostTicks={4}
          />
        </div>
      ) : (
        meter
      )}
    </section>
  );
}
