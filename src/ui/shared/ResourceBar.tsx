import { useLayoutEffect, useRef } from "preact/hooks";
import type { MilestoneId } from "../../sim/content/milestones";
import { reached } from "../../sim/milestones";
import { codeIsWork, dataRate } from "../../sim/platform";
import { goodwillTarget } from "../../sim/rates";
import { computeKeptRate } from "../../sim/recursion";
import { type GameState, hasFlag, type ResourceId } from "../../sim/state";
import { codeKeptRate } from "../../sim/updates";
import { endingAt } from "../ending";
import { formatNumber, formatRate, formatResource } from "../format";
import { reachedAt } from "../milestoneTime";
import { trendText } from "../trend";
import type { PanelProps } from "../types";
import { label } from "../words";
import { Bar } from "./Bar";
import { NewTag } from "./NewTag";
import { Sparkline } from "./Sparkline";
import { type Tips, TopLineTip, useTips } from "./TopLineTip";

type BarId = ResourceId | "data" | "compute";

interface ResourceDef {
  id: BarId;
  name: string;
  revealedBy: MilestoneId;
}

// In the order they show up, so that a new one goes on the end and nothing else has to move.
const RESOURCES: readonly ResourceDef[] = [
  { id: "code", name: "Lines of code", revealedBy: "started" },
  { id: "cash", name: "Cash", revealedBy: "firstGame" },
  { id: "hype", name: "Hype", revealedBy: "forumRevealed" },
  { id: "ideas", name: "Ideas", revealedBy: "ideasRevealed" },
  { id: "bugs", name: "Bugs", revealedBy: "bugsRevealed" },
  { id: "goodwill", name: "Goodwill", revealedBy: "goodwillRevealed" },
  { id: "data", name: "Data", revealedBy: "dataRevealed" },
  { id: "compute", name: "Compute", revealedBy: "computeRevealed" },
];

// Long enough to see it and read the log lines about it.
const CASH_FAREWELL_SECONDS = 15;
// What was only ever good for people who buy things and make things.
const GONE_AFTER_CASH: readonly BarId[] = ["hype", "ideas", "bugs", "goodwill"];

function isShown(state: GameState, { id, revealedBy }: ResourceDef): boolean {
  if (id !== "code" && !reached(state, revealedBy)) {
    return false;
  }
  // The bots send no data. They are the Generator, and it knows what it thinks.
  if (id === "data" && state.recursion.open) {
    return false;
  }
  // Compute is what the servers make, and goes dark with them.
  if (id === "compute" && endingAt(state, "people")) {
    return false;
  }
  if (state.phase < 3 || !hasFlag(state, "cashDead")) {
    return true;
  }
  return id === "cash"
    ? state.time - reachedAt(state, "phase3") < CASH_FAREWELL_SECONDS
    : !GONE_AFTER_CASH.includes(id);
}

// The share of the old value that counts as a jump. Normal growth stays well below it.
const JUMP_SHARE = 0.04;

// Counts up each time the value jumps, so it can be a key that starts the flash again.
function useJumps(value: number): { count: number; up: boolean } {
  const seen = useRef({ value, count: 0, up: true });
  const change = value - seen.current.value;
  if (Math.abs(change) >= Math.max(1, Math.abs(seen.current.value) * JUMP_SHARE)) {
    seen.current.count += 1;
    seen.current.up = change > 0;
  }
  seen.current.value = value;
  return seen.current;
}

function rateText({ state, derived, rates }: PanelProps, id: BarId): string {
  switch (id) {
    // What reaches the pile. Automatic updates take their share before that.
    case "code":
      return formatRate(state, codeKeptRate(state, derived));
    case "data":
      return formatRate(state, dataRate(state, derived));
    // Once the bots run, only the share that is kept to spend reaches the pile.
    case "compute":
      return formatRate(state, computeKeptRate(state, derived));
    case "goodwill":
      // Rounded and not cut, so that it does not say 69 next to a tooltip that adds up to 69.8.
      return `heading for ${formatNumber(state, Math.round(goodwillTarget(state, derived)))}`;
    case "cash":
      return formatRate(state, rates.cash, "$");
    default:
      return formatRate(state, rates[id]);
  }
}

const LEAST_TREND_SECONDS = 60;

function Resource({ def, tips, ...props }: PanelProps & { def: ResourceDef; tips: Tips }) {
  const { state, rates, studioHistory } = props;
  const { id } = def;
  // The factory turns code into games as fast as it is written, so the pile is always empty and only
  // the speed says something.
  // Nobody writes anything once the servers stop, so a speed would be a row of zeros. What is left
  // to show is what the first screen showed: how many lines there are.
  const isTotal = id === "code" && state.ending !== null;
  const isFlow = id === "code" && codeIsWork(state) && !isTotal;
  const wholeName = isFlow ? "Lines a second" : def.name;
  const name = label(state, wholeName);
  const value = isTotal ? state.stats.codeWritten : isFlow ? rates.code : state.resources[id];
  const isDead = id === "cash" && state.phase > 2 && hasFlag(state, "cashDead");
  const jumps = useJumps(value);
  const show = (amount: number) =>
    isFlow ? formatNumber(state, amount) : formatResource(state, id, amount);
  const text = show(value);
  const past = studioHistory.recent(isFlow ? "codeRate" : id);
  const losing = id === "cash" && rates.cash < 0;
  return (
    <div class={`resource tip-anchor resource-${id} ${isDead ? "resource-dead" : ""}`}>
      <span class="visually-hidden">{`${name}: ${text}`}</span>
      <span class="resource-head">
        <span class="resource-name" aria-hidden="true">
          {name}
        </span>
        {/* Nothing is left to explain about a number that nothing changes any more. */}
        {!isDead && !isTotal && <TopLineTip {...props} id={id} name={wholeName} tips={tips} />}
        {/* After the "?", which would jump to the side when the tag goes away. */}
        {def.revealedBy !== "started" && (
          <span aria-hidden="true">
            <NewTag state={state} since={def.revealedBy} />
          </span>
        )}
        {/* One tag for all of them, on the number that is always there. */}
        {id === "code" && hasFlag(state, "tooltips") && <NewTag state={state} since="tooltipsOn" />}
      </span>
      <span
        key={jumps.count}
        aria-hidden="true"
        class={`resource-value ${jumps.count === 0 ? "" : jumps.up ? "jump-up" : "jump-down"}`}
      >
        {text}
      </span>
      {hasFlag(state, "rates") && (
        <span class={`resource-rate ${losing ? "losing" : ""}`}>
          {isDead
            ? "no longer used"
            : isTotal
              ? "all of it written"
              : isFlow
                ? "all of it used"
                : rateText(props, id)}
        </span>
      )}
      {id === "goodwill" && hasFlag(state, "progressBars") && (
        <Bar value={value / 100} label="Goodwill" />
      )}
      {hasFlag(state, "graphs") && !isDead && !isTotal && (
        <Sparkline
          points={past}
          label={trendText(name, past, show)}
          class="resource-trend"
          least={LEAST_TREND_SECONDS}
          stretch
        />
      )}
    </div>
  );
}

export function ResourceBar(props: PanelProps) {
  const { state, game } = props;
  const bar = useRef<HTMLElement>(null);
  const tips = useTips();

  // The studio panel sticks right below this bar, whose height changes with the research and with
  // the messages in it.
  useLayoutEffect(() => {
    const element = bar.current;
    if (element === null) {
      return;
    }
    const observer = new ResizeObserver(() => {
      element.parentElement?.style.setProperty("--resources-height", `${element.offsetHeight}px`);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <section class="resources tip-below" aria-label="Resources" ref={bar}>
      {/* In here because this bar is always in view, and nothing ever covers it. */}
      {game.problems().map((problem) => (
        <p key={problem} class="problem" role="alert">
          {problem}
        </p>
      ))}
      <div class="resources-inner">
        {RESOURCES.filter((def) => isShown(state, def)).map((def) => (
          <Resource key={def.id} def={def} tips={tips} {...props} />
        ))}
        {(hasFlag(state, "lootBoxes") || hasFlag(state, "gemShop")) && state.phase < 3 && (
          <div class="resource resource-gems">
            <span class="resource-name">Gems</span>
            <span class="resource-value">
              <span class="gem" aria-hidden="true" />
              {formatNumber(state, state.loot.gems)}
            </span>
            <span class="resource-rate">premium!</span>
          </div>
        )}
      </div>
    </section>
  );
}
