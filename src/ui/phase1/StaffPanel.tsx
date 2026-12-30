import { useEffect, useState } from "preact/hooks";
import { CODERS } from "../../sim/content/coders";
import {
  LAYOFF_CASH_MULT,
  LAYOFF_COMPUTE_MULT,
  LAYOFF_DATA_MULT,
} from "../../sim/content/generator";
import type { StaffId } from "../../sim/content/ids";
import type { MilestoneId } from "../../sim/content/milestones";
import { STAFF } from "../../sim/content/staff";
import type { RepeatableDef } from "../../sim/content/types";
import { BULK_BUY_COUNT } from "../../sim/content/work";
import { reached } from "../../sim/milestones";
import { automationUnlocked, canLayOff } from "../../sim/platform";
import { repeatableCost } from "../../sim/purchases";
import { hasFlag, ownedCount } from "../../sim/state";
import { costProgress } from "../afford";
import { formatCost, formatMoney } from "../format";
import { OneMoreNote } from "../phase2/Design";
import { CommandButton } from "../shared/CommandButton";
import { Flavor } from "../shared/Flavor";
import { NewTag } from "../shared/NewTag";
import type { GameHandle, PanelProps } from "../types";
import { PayNote } from "./PayAlert";

const REVEALED_BY: Readonly<Record<string, MilestoneId>> = {
  autoCoder: "coderRevealed",
  programmer: "programmersRevealed",
  designer: "designersRevealed",
  marketer: "marketersRevealed",
  qa: "qaRevealed",
};

// How long "sure?" stays before it goes back to being harmless.
const SURE_MS = 4000;

function FireButton({ game, id, title }: { game: GameHandle; id: StaffId; title: string }) {
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (sure) {
      const timer = setTimeout(() => setSure(false), SURE_MS);
      return () => clearTimeout(timer);
    }
  }, [sure]);
  return (
    <button
      type="button"
      class="link fire"
      aria-label={sure ? `Sure? Let one ${title} go` : `Let one ${title} go`}
      onBlur={() => setSure(false)}
      onClick={() => {
        if (sure) {
          game.dispatch({ type: "fireStaff", id });
        }
        setSure(!sure);
      }}
    >
      {sure ? "sure?" : "let one go"}
    </button>
  );
}

// Not a "sure?" on the same spot, since this one can't be made good by hiring someone.
function LayOff({ state, game, id, title }: PanelProps & { id: StaffId; title: string }) {
  const [asking, setAsking] = useState(false);
  const count = ownedCount(state, id);
  const people = count === 1 ? `1 ${title}` : `${count} ${title}s`;
  return (
    <div class="layoff">
      <p>
        <b>The Generator can do this job.</b>{" "}
        {count === 0
          ? "There is nobody left to tell."
          : `It is faster, and it does not have lunch. Your ${people} do not know yet.`}
      </p>
      {count > 0 &&
        (asking ? (
          <>
            <p>
              This is for good. Nobody will be hired as a {title} here again. You save their
              salaries, and the Generator gets their desks: x{LAYOFF_COMPUTE_MULT} compute, x
              {LAYOFF_CASH_MULT} cash from games and x{LAYOFF_DATA_MULT} data. People will hear, and
              like you less.
            </p>
            <div class="buttons">
              <CommandButton
                state={state}
                game={game}
                command={{ type: "layOff", id }}
                class="lay-off"
              >
                Let all {people} go
              </CommandButton>
              <button type="button" onClick={() => setAsking(false)}>
                Not today
              </button>
            </div>
          </>
        ) : (
          <button type="button" onClick={() => setAsking(true)}>
            Consider it
          </button>
        ))}
    </div>
  );
}

interface BuyProps extends PanelProps {
  def: RepeatableDef;
  count: number;
  verb: string;
}

function BuyButton({ state, game, def, count, verb }: BuyProps) {
  const cost = repeatableCost(state, def, count);
  return (
    <CommandButton
      state={state}
      game={game}
      command={{ type: "buyRepeatable", id: def.id, count }}
      class="buy"
      label={`${verb} ${count} ${def.name}, ${formatCost(state, cost)}`}
      progress={costProgress(state, cost)}
    >
      {count === 1 ? verb : `x${count}`}
      <small>{formatCost(state, cost)}</small>
    </CommandButton>
  );
}

function Row(props: Omit<BuyProps, "count"> & { salary?: number }) {
  const { state, game, def, salary } = props;
  const owned = ownedCount(state, def.id);
  const staff = STAFF.find(({ id }) => id === def.id);
  const short = salary !== undefined && state.staffUnpaid && owned > 0;
  const since = REVEALED_BY[def.id];
  const laidOff = staff === undefined ? undefined : state.laidOff[staff.id];
  if (laidOff !== undefined) {
    return (
      <li class="hire laid-off">
        <div class="hire-name">
          <b>{def.name}</b>
          <span class="owned">{laidOff} let go</span>
        </div>
        <p class="hire-note muted">{def.blockedText}</p>
      </li>
    );
  }
  return (
    <li class={`hire ${short ? "short-paid" : ""}`}>
      <div class="hire-name">
        <b>{def.name}</b>
        <span class="owned">{owned}</span>
        {since !== undefined && <NewTag state={state} since={since} />}
      </div>
      <div class="hire-buttons">
        {hasFlag(state, "bulkBuy") && <BuyButton {...props} count={BULK_BUY_COUNT} />}
        <BuyButton {...props} count={1} />
      </div>
      <div class="hire-note">
        <p>
          {def.description}
          {salary !== undefined && ` ${formatMoney(state, salary)}/s each.`}
          {short && <b> Working at {Math.floor(state.staffPaidShare * 100)}%.</b>}
          <OneMoreNote state={state} derived={props.derived} id={def.id} />
          <Flavor text={def.flavor} />
        </p>
        {staff !== undefined && owned > 0 && (
          <FireButton game={game} id={staff.id} title={staff.title} />
        )}
      </div>
      {staff !== undefined && canLayOff(state, staff.id) && (
        <LayOff id={staff.id} title={staff.title} {...props} />
      )}
    </li>
  );
}

export function StaffPanel(props: PanelProps) {
  const { state, derived, rates } = props;
  const hasStaff = reached(state, "programmersRevealed");
  return (
    <section class={`panel staff-panel ${state.staffUnpaid ? "unpaid" : ""}`}>
      <h2>
        <span>{hasStaff ? "Staff" : "Help"}</span>
        {hasStaff && (
          <span class="heading-note">
            salaries {formatMoney(state, derived.salaryPerSecond)}/s
            {hasFlag(state, "rates") && <>, games earn {formatMoney(state, rates.income)}/s</>}
          </span>
        )}
      </h2>
      <div class="scroll">
        {hasStaff && <PayNote {...props} />}
        {automationUnlocked(state, "hiring") && (
          <p class="hiring-note">
            {state.automation.hiring
              ? "HR hires for you. If you let someone go, HR takes it personally and stops."
              : "HR has stopped hiring. You can turn it back on with the other automation."}
          </p>
        )}
        <ul class="hires">
          {CODERS.filter((def) => def.visibleWhen(state)).map((def) => (
            <Row key={def.id} def={def} verb="Buy" {...props} />
          ))}
          {STAFF.filter((def) => def.visibleWhen(state)).map((def) => (
            <Row key={def.id} def={def} verb="Hire" salary={def.salaryPerSecond} {...props} />
          ))}
        </ul>
      </div>
    </section>
  );
}
