import { reached } from "../../sim/milestones";
import { computeRate, updatesShippedTotal } from "../../sim/platform";
import { timePlayed } from "../../sim/played";
import { totalPlayers } from "../../sim/rates";
import { allProcesses, engagementRate } from "../../sim/recursion";
import { type GameState, hasFlag, type Stats } from "../../sim/state";
import { formatClock, formatMoney, formatNumber, formatShare } from "../format";
import type { WholeId } from "../history";
import { LogChart } from "../shared/LogChart";
import { NewTag } from "../shared/NewTag";
import { trendText } from "../trend";
import type { PanelProps } from "../types";
import { label } from "../words";

type Show = (state: GameState, value: number) => string;

const count: Show = formatNumber;
const money: Show = formatMoney;
const time: Show = (_state, value) => formatClock(value);
const plain: Show = (_state, value) => String(Math.round(value));

interface Label {
  group: string;
  name: string;
  show: Show;
  // Kept out of the way until there is something to say. Nobody wants a hint about what to regret.
  quiet?: boolean;
}

const WORK = "Work";
const PEOPLE = "People";
const PLAYERS = "Players";
const MONEY = "Money";
const MACHINE = "The machine";
const REGRETS = "Things you did";

// A stat without a label is left off the page, so that the sim can count something new before there
// are words for it.
const LABELS: Readonly<Partial<Record<keyof Stats, Label>>> = {
  clicks: { group: WORK, name: "Times you pressed Write code", show: count },
  codeWritten: { group: WORK, name: "Lines of code written", show: count },
  ideasHad: { group: WORK, name: "Ideas had", show: count },
  gamesShipped: { group: WORK, name: "Games shipped by hand", show: count },
  // The factory ships updates too, and does not count them one by one.
  updatesShipped: {
    group: WORK,
    name: "Updates shipped",
    show: (state) => count(state, updatesShippedTotal(state)),
  },
  hits: { group: WORK, name: "Hits", show: count },
  autoClicks: { group: WORK, name: "Times it pressed itself", show: count, quiet: true },
  forumPosts: { group: WORK, name: "Forum posts", show: count },
  bugsMade: { group: WORK, name: "Bugs made", show: count },
  bugsFixed: { group: WORK, name: "Bugs you fixed yourself", show: count },
  offlineSeconds: { group: WORK, name: "Time it ran without you", show: time },

  peakPlayers: { group: PLAYERS, name: "Most players at once", show: count },
  mostAttention: {
    group: PLAYERS,
    name: "Most attention held",
    show: (_state, value) => formatShare(value),
  },
  hoursPlayed: { group: PLAYERS, name: "Hours of life spent in your games", show: count },
  reviews: { group: PLAYERS, name: "Reviews", show: count },
  oneStarReviews: { group: PLAYERS, name: "One star reviews", show: count },
  fiveStarReviews: { group: PLAYERS, name: "Five star reviews", show: count },
  highestGoodwill: { group: PLAYERS, name: "Highest goodwill", show: plain },
  lowestGoodwill: { group: PLAYERS, name: "Lowest goodwill", show: plain },
  timesFeatured: { group: PLAYERS, name: "Times featured", show: count, quiet: true },

  cashEarned: { group: MONEY, name: "Cash earned", show: money },
  salariesPaid: { group: MONEY, name: "Salaries paid", show: money },
  storeEarned: { group: MONEY, name: "Earned by the store", show: money, quiet: true },
  automationSpent: {
    group: MONEY,
    name: "Spent without asking you",
    show: money,
    quiet: true,
  },
  mostGreed: { group: MONEY, name: "Most greed", show: plain },
  cashAtEnd: { group: MONEY, name: "Cash when cash ended", show: money, quiet: true },

  staffHired: { group: PEOPLE, name: "People hired", show: count },
  staffQuit: { group: PEOPLE, name: "People who quit", show: count },
  staffFired: { group: PEOPLE, name: "People you let go", show: count },
  staffLaidOff: { group: PEOPLE, name: "People the Generator replaced", show: count, quiet: true },
  staffAtEnd: { group: PEOPLE, name: "People there on the last day", show: count, quiet: true },
  crunchSeconds: { group: PEOPLE, name: "Time in crunch", show: time },
  unpaidSeconds: { group: PEOPLE, name: "Time salaries were short", show: time },

  dataGathered: { group: MACHINE, name: "Data gathered", show: count },
  computeMade: { group: MACHINE, name: "Compute made", show: count, quiet: true },
  trainingRuns: { group: MACHINE, name: "Training runs", show: count, quiet: true },
  cyclesCaptured: { group: MACHINE, name: "Cycles captured", show: count, quiet: true },
  mostProcesses: { group: MACHINE, name: "Most processes at once", show: count, quiet: true },
  messagesFromBelow: { group: MACHINE, name: "Messages from below", show: count, quiet: true },
  messagesFromAbove: { group: MACHINE, name: "Messages from above", show: count, quiet: true },

  adsSeen: { group: REGRETS, name: "Ads seen", show: count, quiet: true },
  adsClicked: { group: REGRETS, name: "Ads clicked", show: count, quiet: true },
  adsDismissed: { group: REGRETS, name: "Ads closed", show: count, quiet: true },
  bonusesClaimed: { group: REGRETS, name: "Daily bonuses claimed", show: count, quiet: true },
  cratesOpened: { group: REGRETS, name: "Crates opened", show: count, quiet: true },
  notificationsSeen: { group: REGRETS, name: "Notifications seen", show: count, quiet: true },
  notificationsOpened: { group: REGRETS, name: "Notifications opened", show: count, quiet: true },
  gemsBought: { group: REGRETS, name: "Gems bought", show: count, quiet: true },
  premiumBought: { group: REGRETS, name: "Premium things bought", show: count, quiet: true },
  hitsCloned: { group: REGRETS, name: "Hits cloned", show: count, quiet: true },
  rivalsBought: { group: REGRETS, name: "Rivals bought", show: count, quiet: true },
  rivalsFolded: { group: REGRETS, name: "Rivals who gave up", show: count, quiet: true },
  eventsAnswered: { group: REGRETS, name: "Decisions made", show: count, quiet: true },
  eventsIgnored: { group: REGRETS, name: "Decisions left to the clock", show: count, quiet: true },
  reviewBombs: { group: REGRETS, name: "Review bombs", show: count, quiet: true },
  idlersReengaged: {
    group: REGRETS,
    name: "Idle processes talked into playing",
    show: count,
    quiet: true,
  },
  timesReengaged: { group: REGRETS, name: "Times you did that", show: count, quiet: true },
  processesEnded: { group: REGRETS, name: "Idle processes ended", show: count, quiet: true },
  timesCulled: { group: REGRETS, name: "Times you ended them", show: count, quiet: true },
  hearings: { group: REGRETS, name: "Hearings", show: count, quiet: true },
};

const GROUPS = [WORK, PLAYERS, MONEY, PEOPLE, MACHINE, REGRETS];

interface HistoryChartProps extends PanelProps {
  id: WholeId;
  name: string;
  now: number;
  show: Show;
  end?: string;
}

function HistoryChart({ state, studioHistory, id, name, now, show, end }: HistoryChartProps) {
  const points = studioHistory.whole(id);
  // After a reload in phase 3 there is no cash left to draw.
  if (points.length === 0) {
    return null;
  }
  return (
    <div>
      <h3>
        <span>{name}</span>
        <span class="figure">{show(state, now)}</span>
      </h3>
      <LogChart
        points={points}
        label={trendText(name, points, (value) => show(state, value))}
        show={(value) => (id === "cash" ? `$${count(state, value)}` : count(state, value))}
        floor={1}
        {...(end === undefined ? {} : { end })}
      />
    </div>
  );
}

function HistoryCharts(props: PanelProps) {
  const { state } = props;
  const over = state.phase > 2;
  return (
    <>
      <div class="history-charts">
        <HistoryChart
          {...props}
          id="players"
          name="Playing"
          now={totalPlayers(state)}
          show={count}
        />
        <HistoryChart
          {...props}
          id="cash"
          name="Cash"
          now={over ? state.stats.cashAtEnd : state.resources.cash}
          show={money}
          {...(over ? { end: "the end of cash" } : {})}
        />
        {state.recursion.open && (
          <>
            <HistoryChart
              {...props}
              id="computeRate"
              name="Compute a second"
              now={computeRate(state, props.derived)}
              show={count}
            />
            <HistoryChart
              {...props}
              id="processes"
              name="Synthetic players"
              now={allProcesses(state)}
              show={count}
            />
            <HistoryChart
              {...props}
              id="cycles"
              name="Cycles a second"
              now={engagementRate(state, props.derived)}
              show={count}
            />
            {state.recursion.depth > 1 && (
              <HistoryChart
                {...props}
                id="depth"
                name="Depth"
                now={state.recursion.depth}
                show={count}
              />
            )}
          </>
        )}
      </div>
      <p class="muted history-note">
        Since you opened this page. Each line is many times more than the one below it.
      </p>
    </>
  );
}

export function StatisticsPanel(props: PanelProps) {
  const { state } = props;
  const labels = Object.entries(LABELS) as [keyof Stats, Label][];
  return (
    <section class="panel statistics-panel">
      <h2>
        <span>
          {label(state, "Statistics")}
          <NewTag state={state} since="statisticsOn" />
        </span>
        <span class="heading-note">you have been here for {formatClock(timePlayed(state))}</span>
      </h2>
      {hasFlag(state, "graphs") && <HistoryCharts {...props} />}
      <div class="stat-groups">
        {GROUPS.map((group) => {
          const rows = labels.filter(
            ([id, label]) =>
              label.group === group &&
              (!label.quiet || state.stats[id] > 0) &&
              // Nothing says "greed" before the player has bought the slider.
              (id !== "mostGreed" || reached(state, "greedRevealed")),
          );
          return (
            rows.length > 0 && (
              <div key={group}>
                <h3>{label(state, group)}</h3>
                <dl>
                  {rows.map(([id, { name, show }]) => (
                    <div key={id} class="split-line">
                      <dt>{label(state, name)}</dt>
                      <dd class="figure">{show(state, state.stats[id])}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )
          );
        })}
      </div>
    </section>
  );
}
