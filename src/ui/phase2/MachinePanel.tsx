import { MACHINES } from "../../sim/content/generator";
import type { MilestoneId } from "../../sim/content/milestones";
import type { RepeatableDef } from "../../sim/content/types";
import { BULK_BUY_COUNT } from "../../sim/content/work";
import { reached } from "../../sim/milestones";
import { automationOn, computeRate, dataRate } from "../../sim/platform";
import { repeatableCost } from "../../sim/purchases";
import { boostMult } from "../../sim/rates";
import { hasFlag, ownedCount } from "../../sim/state";
import { costProgress, secondsUntil } from "../afford";
import { formatAmount, formatClock, formatCost, formatRate } from "../format";
import { CommandButton } from "../shared/CommandButton";
import { Flavor } from "../shared/Flavor";
import { NewTag } from "../shared/NewTag";
import type { PanelProps } from "../types";

export const MACHINE_KEYS: Readonly<Record<string, string>> = {
  gpu: "G",
  trainingRun: "N",
  cooling: "H",
  satellite: "U",
};
const VERBS: Readonly<Record<string, string>> = {
  gpu: "Buy",
  trainingRun: "Train",
  cooling: "Build",
  satellite: "Launch",
};
const REVEALED_BY: Readonly<Record<string, MilestoneId>> = {
  gpu: "computeRevealed",
  trainingRun: "generatorOn",
  cooling: "coolingRevealed",
  satellite: "satelliteRevealed",
};

// What it says about itself after each training run. The last one stays.
const REMARKS: readonly string[] = [
  "It has made one game. The game is about a door. The door is very good.",
  "It asks what 'fun' is for.",
  "It has played every game you ever made. It has notes.",
  "It found a bug in you. It is not urgent.",
  "It has stopped asking questions. It says it has enough.",
  "It finishes your sentences now. They are better.",
  "It would like more people to learn from. There are not many left.",
];
const RUNS_PER_REMARK = 2;

function BuyMachine({
  state,
  game,
  def,
  count,
}: PanelProps & { def: RepeatableDef; count: number }) {
  const cost = repeatableCost(state, def, count);
  const verb = VERBS[def.id] ?? "Buy";
  const many = count > 1;
  return (
    <CommandButton
      state={state}
      game={game}
      command={{ type: "buyRepeatable", id: def.id, count }}
      class="buy"
      hotkey={many ? undefined : MACHINE_KEYS[def.id]}
      label={`${verb}${many ? ` ${count}` : ""}: ${def.name}, ${formatCost(state, cost)}`}
      progress={costProgress(state, cost)}
    >
      {many ? `x${count}` : verb}
      <small>{formatCost(state, cost)}</small>
    </CommandButton>
  );
}

function MachineRow(props: PanelProps & { def: RepeatableDef }) {
  const { state, def, rates, derived } = props;
  const wait = secondsUntil(state, repeatableCost(state, def, 1), rates, derived);
  const since = REVEALED_BY[def.id];
  const itself = automationOn(state, def.id === "gpu" ? "purchasing" : "training");
  // Money is over in phase 3, and so is anything that is sold for it.
  if (state.phase > 2) {
    return (
      <li class="hire">
        <div class="hire-name">
          <b>{def.name}</b>
          <span class="owned">{ownedCount(state, def.id)}</span>
        </div>
        <p class="hire-note muted">{def.blockedText ?? "Nobody sells these anymore."}</p>
      </li>
    );
  }
  return (
    <li class="hire">
      <div class="hire-name">
        <b>{def.name}</b>
        <span class="owned">{ownedCount(state, def.id)}</span>
        {since !== undefined && <NewTag state={state} since={since} />}
      </div>
      <div class={`hire-buttons ${Object.keys(def.baseCost).length > 1 ? "wide" : ""}`}>
        {hasFlag(state, "bulkBuy") && <BuyMachine {...props} count={BULK_BUY_COUNT} />}
        <BuyMachine {...props} count={1} />
      </div>
      <p class="hire-note">
        <span>
          {def.description}
          {itself && " It buys itself when it can."}
          {hasFlag(state, "rates") && wait !== null && wait > 0 && ` ${formatClock(wait)} to go.`}
          <Flavor text={def.flavor} />
        </span>
      </p>
    </li>
  );
}

export function MachinePanel(props: PanelProps) {
  const { state, derived } = props;
  const awake = reached(state, "generatorOn");
  const runs = ownedCount(state, "trainingRun");
  const boost = boostMult(state, "compute");
  return (
    <section class={`panel machine-panel ${awake ? "awake" : ""}`}>
      <h2>
        <span>
          {awake ? "The Generator" : "The data center"}
          <NewTag state={state} since={awake ? "generatorOn" : "computeRevealed"} />
        </span>
        <span class="heading-note">
          {formatRate(state, computeRate(state, derived))} compute
          {boost !== 1 && ` (x${boost.toFixed(1)} right now)`}
        </span>
      </h2>
      {awake ? (
        <div class="generator">
          {/* It looks back. Each training run opens the eye a little more. */}
          <span class="eye" aria-hidden="true">
            <span style={{ transform: `scale(${Math.min(1, 0.25 + runs * 0.06)})` }} />
          </span>
          <p>
            {REMARKS[Math.min(REMARKS.length - 1, Math.floor(runs / RUNS_PER_REMARK))]}
            <span class="muted">
              {" "}
              {formatAmount(state, dataRate(state, derived))} data goes in each second.
            </span>
          </p>
        </div>
      ) : (
        <p class="muted">A cold room that hums. It is not doing anything yet. It is waiting.</p>
      )}
      <ul class="hires">
        {MACHINES.filter((def) => def.visibleWhen(state)).map((def) => (
          <MachineRow key={def.id} def={def} {...props} />
        ))}
      </ul>
    </section>
  );
}
