import { parseArgs } from "node:util";
import { applyCommand } from "../src/sim/commands";
import { KEEPSAKE_IDS, type KeepsakeId } from "../src/sim/content/ids";
import { MILESTONES, type MilestoneId } from "../src/sim/content/milestones";
import { finalStats, gameTitle } from "../src/sim/endings";
import { gamesShippedTotal } from "../src/sim/platform";
import { attention } from "../src/sim/rates";
import { createInitialState, type GameState } from "../src/sim/state";
import {
  charterExperiments,
  experiments,
  pitchExperiments,
  platformExperiments,
  recursionExperiments,
} from "./experiments";
import { POLICIES, type PolicyId } from "./policies";
import { dryWatcher, type Gap, longestRevealGap, run } from "./runner";

const USAGE = `Usage: just autoplay [--policy NAME] [--seed N] [--hours N] [--until MILESTONE_ID]
                     [--ending wait|ship|letGo] [--runs N] [--keep ID|first|none|each]
       just autoplay --experiments [--phase 2|3] [--pitches] [--charters]

Plays to the final choice of phase 3 and stops there. With --ending ship the bot ships the game
and plays it again, --runs times in all (2 if not given). With --ending letGo it shuts the servers
down and watches to the end. --keep says what the bot keeps from the run before: the id of a
keepsake, "first" for the first on the card, or "none". With "each" it plays run 1 once and then
run 2 once for each thing on the card and once with nothing, and prints the times side by side.

--experiments compares greed settings, crunch habits, and dark patterns over a few seeds. With
--phase 2 it compares trends, sliders, rivals, and the other choices of phase 2, which takes many
minutes. With --phase 2 --pitches it compares the ways to answer pitches and nothing else. With
--phase 3 it compares the split of compute, what to do with idlers, and the research of phase 3,
and then the ways to sign charters. With --phase 3 --charters it prints only that last table.

Policies:
${Object.entries(POLICIES)
  .map(([id, { description }]) => `  ${id}: ${description}`)
  .join("\n")}`;

function fail(message: string): never {
  console.error(`${message}\n\n${USAGE}`);
  process.exit(1);
}

function readArgs() {
  try {
    return parseArgs({
      options: {
        policy: { type: "string", default: "active" },
        seed: { type: "string", default: "1" },
        hours: { type: "string", default: "8" },
        until: { type: "string", default: "finalChoice" },
        ending: { type: "string", default: "wait" },
        runs: { type: "string" },
        keep: { type: "string", default: "first" },
        phase: { type: "string", default: "1" },
        experiments: { type: "boolean", default: false },
        pitches: { type: "boolean", default: false },
        charters: { type: "boolean", default: false },
        help: { type: "boolean", default: false },
      },
    }).values;
  } catch (error) {
    return fail(error instanceof Error ? error.message : String(error));
  }
}

function formatTime(seconds: number): string {
  const whole = Math.floor(seconds);
  const parts = [Math.floor(whole / 3600), Math.floor(whole / 60) % 60, whole % 60];
  return parts.map((part) => String(part).padStart(2, "0")).join(":");
}

const formatGap = ({ from, to, seconds }: Gap) =>
  `${Math.round(seconds)} s, from ${formatTime(from)} to ${formatTime(to)}`;

const args = readArgs();
if (args.help) {
  console.log(USAGE);
  process.exit(0);
}
if (args.experiments) {
  const tables: Record<string, () => string> = {
    "1": experiments,
    "2": args.pitches ? pitchExperiments : platformExperiments,
    // The charters have a table of their own, since they need more than one way down to show.
    "3": args.charters
      ? charterExperiments
      : () => `${recursionExperiments()}\n\n${charterExperiments()}`,
  };
  console.log((tables[args.phase] ?? experiments)());
  process.exit(0);
}
if (!Object.hasOwn(POLICIES, args.policy)) {
  fail(`There is no policy named ${args.policy}.`);
}
const seed = Number(args.seed);
const hours = Number(args.hours);
if (!Number.isInteger(seed) || !(hours > 0)) {
  fail("--seed must be a whole number and --hours must be more than 0.");
}
const until = MILESTONES.find(({ id }) => id === args.until)?.id;
if (until === undefined) {
  fail(`There is no milestone with the id ${args.until}.`);
}
const { ending } = args;
if (ending !== "wait" && ending !== "ship" && ending !== "letGo") {
  fail("--ending must be wait, ship, or letGo.");
}
const runs = Number(args.runs ?? (ending === "ship" ? 2 : 1));
if (!Number.isInteger(runs) || runs < 1) {
  fail("--runs must be a whole number, and at least 1.");
}

const KEEPS: readonly string[] = [...KEEPSAKE_IDS, "first", "none", "each"];
if (!KEEPS.includes(args.keep)) {
  fail(`--keep must be one of ${KEEPS.join(", ")}.`);
}
const keepsake = (args.keep === "each" ? "first" : args.keep) as KeepsakeId | "first" | "none";

// When the attention meter first showed each of these, to see the shape of the climb.
const SHARES = [0.0001, 0.001, 0.01, 0.1, 0.25, 0.5, 0.75, 0.9, 0.95];

function printPhase3(state: GameState, phase3: number): void {
  const { finalChoice } = state.milestones;
  const end = finalChoice ?? state.time;
  const { recursion, stats } = state;
  const minutes = ((end - phase3) / 60).toFixed(1);
  const open = finalChoice === undefined ? "" : ", and the final choice is open";
  console.log(`Phase 3 so far: ${minutes} minutes, to depth ${recursion.depth}${open}
Longest wait for something new on the screen in phase 3: ${formatGap(longestRevealGap(state, phase3, end))}
Idle processes: brought back ${stats.timesReengaged} times, ended ${stats.timesCulled} times
Messages: ${stats.messagesFromBelow} from below, ${stats.messagesFromAbove} from above`);
}

// Plays one run of the game, up to `until`, and prints what happened in it.
function playRun(state: GameState): void {
  const climb: { share: number; time: number }[] = [];
  const dry = dryWatcher();
  const wallStart = performance.now();
  run({
    seed,
    from: state,
    policy: POLICIES[args.policy as PolicyId].create({ keepsake }),
    maxSeconds: hours * 3600,
    watch: (now) => {
      dry.watch(now);
      const next = SHARES[climb.length];
      if (next !== undefined && now.phase < 3 && attention(now) >= next) {
        climb.push({ share: next, time: now.time });
      }
    },
    until,
  });
  const wallSeconds = (performance.now() - wallStart) / 1000;
  const phase2 = state.milestones.phase2 ?? Infinity;
  const phase3 = state.milestones.phase3 ?? Infinity;

  const inOrder = MILESTONES.toSorted(
    (a, b) => (state.milestones[a.id] ?? Infinity) - (state.milestones[b.id] ?? Infinity),
  );
  for (const { id, name } of inOrder) {
    const time = state.milestones[id];
    console.log(`${time === undefined ? "   never" : formatTime(time)}  ${name} (${id})`);
  }
  console.log(`
Ended at ${formatTime(state.time)} in phase ${state.phase}
Attention:     ${climb.map(({ share, time }) => `${100 * share}% at ${formatTime(time)}`).join(", ") || "none"}
Games shipped: ${gamesShippedTotal(state)}
Code written:  ${Math.floor(state.stats.codeWritten)}
Cash earned:   $${Math.floor(state.stats.cashEarned)}
Longest wait for something new on the screen in phase 1: ${formatGap(longestRevealGap(state, 0, phase2))}
The same in phase 2: ${formatGap(longestRevealGap(state, phase2, phase3))}
Longest time in phase 1 with nothing to buy: ${formatGap(dry.longest())}`);
  if (state.phase === 3) {
    printPhase3(state, phase3);
  }
  console.log(`Took ${wallSeconds.toFixed(2)} s to simulate`);
}

// Shuts the servers down and watches until nothing moves.
function letThemGo(state: GameState): void {
  if (!applyCommand(state, { type: "letThemGo" })) {
    console.log("\nThe final choice is not open, so there is nothing to let go of.");
    return;
  }
  const from = state.time;
  const before = Object.keys(state.flags).length;
  run({ seed, from: state, policy: { act: () => [] }, maxSeconds: from + 3600 });
  const after = (id: MilestoneId) => `${Math.round((state.milestones[id] ?? Number.NaN) - from)} s`;
  const left = Object.keys(state.flags);
  const stats = finalStats(state).map(({ label, value }) => `  ${label}: ${Math.floor(value)}`);
  console.log(`
Let them go at ${formatTime(from)}
People look up after ${after("peopleOut")}, the page comes apart after ${after("stripStarted")}, the end after ${after("theEnd")}
Attention at the end: ${(100 * attention(state)).toFixed(1)}%
Flags: ${before} before, ${left.length} after (${left.join(", ")})
${stats.join("\n")}`);
}

// Plays the run after a shipped game once for each thing on the card, and once with nothing, from
// the same moment. Prints one line for each.
function playEachKeepsake(shipped: GameState, first: number): void {
  const at = (time: number | undefined) => (time === undefined ? "   never" : formatTime(time));
  console.log(
    `\nRun 2 with each keepsake. Run 1 got to the final choice at ${formatTime(first)}.\n`,
  );
  console.log(
    `${"".padEnd(10)}${"phase 2".padStart(10)}${"phase 3".padStart(10)}${"final".padStart(10)}  of run 1`,
  );
  for (const keep of [...shipped.legacy.keepsakeOffer, "none" as const]) {
    const state = structuredClone(shipped);
    run({
      seed,
      from: state,
      policy: POLICIES[args.policy as PolicyId].create({ keepsake: keep }),
      maxSeconds: hours * 3600,
      until: "finalChoice",
    });
    const { phase2, phase3, finalChoice } = state.milestones;
    const share = finalChoice === undefined ? "" : `${Math.round((100 * finalChoice) / first)}%`;
    console.log(
      `${keep.padEnd(10)}${at(phase2).padStart(10)}${at(phase3).padStart(10)}${at(finalChoice).padStart(10)}  ${share}`,
    );
  }
}

const state = createInitialState(seed);
const times: number[] = [];
for (let index = 0; index < runs; index++) {
  const gap = index === 0 ? "" : "\n";
  console.log(`${gap}Policy ${args.policy}, seed ${seed}, run ${index + 1}: ${gameTitle(state)}\n`);
  playRun(state);
  times.push(state.milestones.finalChoice ?? Number.NaN);
  // The bot waits at the last two buttons, so that the run can be printed before it is gone.
  if (ending !== "ship" || index === runs - 1 || !applyCommand(state, { type: "shipIt" })) {
    break;
  }
  if (args.keep === "each") {
    playEachKeepsake(state, times[0] ?? Number.NaN);
    process.exit(0);
  }
}
if (times.length > 1) {
  const [first = Number.NaN] = times;
  const faster = (time: number) => `${Math.round(100 * (1 - time / first))}% faster than run 1`;
  const parts = times.map(
    (time, index) =>
      `run ${index + 1} at ${formatTime(time)}${index === 0 ? "" : ` (${faster(time)})`}`,
  );
  console.log(`\nThe final choice: ${parts.join(", ")}`);
}
if (ending === "letGo") {
  letThemGo(state);
}
