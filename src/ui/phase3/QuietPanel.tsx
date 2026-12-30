import { ONE_OFFS_BY_ID } from "../../sim/content";
import { HUMANS } from "../../sim/content/factory";
import { PROPOSAL_SECONDS, SYNTHETIC_ID } from "../../sim/content/recursion";
import { reached } from "../../sim/milestones";
import { computeRate, dataRate } from "../../sim/platform";
import { factoryRuns } from "../../sim/rates";
import { formatAmount, formatCost, formatMoney, formatNumber } from "../format";
import { reachedAt } from "../milestoneTime";
import type { PanelProps } from "../types";

// When the page notices that they are gone, as a share of the wait for the proposal. The sim ends
// all of them in one tick. Told one by one, they give the first minute something that happens.
const STAFF_AT = 0.25;
const REVIEWS_AT = 0.55;

// The first minutes of phase 3, before there are bots. It says what stopped, what still runs, and
// what there is to do, which for a while is nothing.
export function QuietPanel({ state, derived }: PanelProps) {
  const { cashAtEnd, staffAtEnd } = state.stats;
  const proposal = ONE_OFFS_BY_ID.get(SYNTHETIC_ID);
  const waited = Math.min(1, (state.time - reachedAt(state, "phase3")) / PROPOSAL_SECONDS);
  const people = `${formatNumber(state, staffAtEnd)} ${staffAtEnd === 1 ? "person" : "people"}`;
  const stopped = [
    {
      name: "Cash",
      at: 0,
      before: "",
      after: (
        <>
          Nobody goes to work, so nobody has any. You had <s>{formatMoney(state, cashAtEnd)}</s>.
        </>
      ),
    },
    {
      name: "Staff",
      at: STAFF_AT,
      before: staffAtEnd > 0 ? `${people} here, looking for their coats.` : "The lights are on.",
      after:
        staffAtEnd > 0
          ? `The last ${people} went home to play.`
          : "There was nobody left to tell. The lights are off.",
    },
    {
      name: "Reviews",
      at: REVIEWS_AT,
      before: "Somebody is still typing one.",
      after: "The last one stops in the middle of a word. It had four stars so far.",
    },
  ];
  return (
    <section class="panel quiet-panel">
      <h2>Everyone is playing</h2>
      <dl class="still-running">
        {stopped.map(({ name, at, before, after }) => (
          <div key={name} class={waited >= at ? "has-stopped" : ""}>
            <dt>{name}</dt>
            <dd>{waited >= at ? after : before}</dd>
          </div>
        ))}
        <div>
          <dt>Still running</dt>
          <dd>
            {factoryRuns(state)
              ? "The factory. It ships games to people who already have every game."
              : "The games. Everyone is in them."}
          </dd>
        </div>
        <div>
          <dt>Still on</dt>
          <dd>
            The machine. It takes in {formatAmount(state, dataRate(state, derived))} data a second
            and makes {formatAmount(state, computeRate(state, derived))} compute.
          </dd>
        </div>
        <div>
          <dt>For you to do</dt>
          <dd>
            {reached(state, "generatorProposes") && proposal !== undefined ? (
              <>
                The Generator has a proposal. It is under Research, and it costs{" "}
                {formatCost(state, proposal.cost)}.
              </>
            ) : (
              <>
                Nothing. The Generator is counting people. It is at{" "}
                {formatNumber(state, Math.floor(HUMANS * waited))}.
              </>
            )}
          </dd>
        </div>
      </dl>
    </section>
  );
}
