import { useRef } from "preact/hooks";
import { reached } from "../../sim/milestones";
import { engineQuality, fadeRate, releaseRate, settledPlayers } from "../../sim/platform";
import {
  bugsFixedRate,
  bugsMadeRate,
  jobShare,
  jobUnlocked,
  portfolioPlayers,
  ratingParts,
} from "../../sim/rates";
import { JOB_IDS, type JobId } from "../../sim/state";
import { formatAmount, formatClock, formatNumber } from "../format";
import { NewTag } from "../shared/NewTag";
import type { PanelProps } from "../types";
import { SliderHand, wholeShares } from "./allocation";

interface Job {
  name: string;
  does: string;
  locked: string;
  // What the player gets out of it at this moment. The bold part comes first.
  now: (props: PanelProps & { engineGrowth: number | null }) => [string, string];
}

const PER_MINUTE = 60;

const halfLife = (rate: number) => formatClock(Math.LN2 / rate);

const JOBS: Readonly<Record<JobId, Job>> = {
  newGames: {
    name: "New games",
    does: "More to play. More players.",
    locked: "",
    now: ({ state, derived }) => {
      const settled = Object.values(settledPlayers(state, derived));
      const heading = settled.reduce((sum, players) => sum + players, 0);
      return [
        `${formatAmount(state, releaseRate(state, derived) * PER_MINUTE)} games a minute.`,
        `They have ${formatNumber(state, portfolioPlayers(state))} players, heading for ${formatNumber(state, heading)}.`,
      ];
    },
  },
  engine: {
    name: "Engine",
    does: "Makes every new game better, forever.",
    locked: "Needs a production board.",
    now: ({ state, engineGrowth }) => [
      `New games pull x${engineQuality(state).toFixed(2)} the players.`,
      jobShare(state, "engine") === 0
        ? "Nobody works on it, so it stays there."
        : engineGrowth === null
          ? "Measuring how fast that grows."
          : `That grows by ${engineGrowth.toFixed(engineGrowth < 0.1 ? 3 : 2)} a minute.`,
    ],
  },
  bugFixing: {
    name: "Bug fixing",
    does: "Fewer bugs, more stars.",
    locked: "Needs a bug tracker.",
    now: ({ state, derived }) => {
      const made = bugsMadeRate(state, derived);
      const fixed = bugsFixedRate(state, derived);
      const stars = Math.abs(ratingParts(state, derived).bugs);
      return [
        stars < 0.005 ? "Bugs cost you no stars." : `Bugs cost you ${stars.toFixed(2)} stars.`,
        // Past this point more bug fixing does nothing, once the old bugs are gone.
        fixed >= made
          ? `All ${formatAmount(state, made)} new bugs a second get fixed. More would not help for long.`
          : `${formatAmount(state, fixed)} of ${formatAmount(state, made)} new bugs a second get fixed. The rest stay until their game is retired.`,
      ];
    },
  },
  liveOps: {
    name: "Live ops",
    does: "Seasonal hats. Games stay fresh for longer.",
    locked: "Needs a live ops team.",
    now: ({ state, derived }) => {
      const without = { ...state, allocation: { ...state.allocation, liveOps: 0 } };
      return [
        `Half of what a game pulls is gone after ${halfLife(fadeRate(state, derived))}.`,
        jobShare(state, "liveOps") === 0
          ? "Nobody works on it."
          : `Without this job it would be ${halfLife(fadeRate(without, derived))}.`,
      ];
    },
  },
};

export function AllocationPanel(props: PanelProps) {
  const { state, game, engineHistory } = props;
  const engineGrowth = engineHistory.growthPerMinute(state);
  const handRef = useRef<SliderHand | null>(null);
  handRef.current ??= new SliderHand();
  const hand = handRef.current;
  const isUnlocked = (job: JobId) => jobUnlocked(state, job);
  const move = (job: JobId, value: number) =>
    game.dispatch({
      type: "setAllocation",
      shares: hand.move(state.allocation, job, value, isUnlocked),
    });
  const shares = wholeShares(state.allocation);
  return (
    <section class="panel allocation-panel">
      <h2>
        <span>
          What the factory does
          <NewTag state={state} since="slidersRevealed" />
        </span>
        <span class="heading-note">always 100%</span>
      </h2>
      <ul class="jobs">
        {JOB_IDS.map((job) => {
          const { name, does, locked, now } = JOBS[job];
          const share = shares[job];
          const [result, more] = now({ ...props, engineGrowth });
          return isUnlocked(job) ? (
            <li key={job}>
              <div class="split-line">
                <b>
                  {name}
                  {job === "bugFixing" && <NewTag state={state} since="bugFixingRevealed" />}
                  {job === "liveOps" && <NewTag state={state} since="liveOpsRevealed" />}
                </b>
                <span class="figure">{share}%</span>
              </div>
              <input
                type="range"
                aria-label={name}
                aria-valuetext={`${share}%. ${result}`}
                min={0}
                max={100}
                value={share}
                disabled={!reached(state, "slidersRevealed")}
                onInput={(event) => move(job, event.currentTarget.valueAsNumber)}
              />
              <p class="job-now">
                <b>{result}</b> {more}
              </p>
              <p class="muted">{does}</p>
            </li>
          ) : (
            <li key={job} class="locked">
              <div class="split-line">
                <b>{name}</b>
                <span class="figure">locked</span>
              </div>
              <p class="muted">{locked}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
