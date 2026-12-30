import { CHARTERS } from "../src/sim/content/charters";
import { CHARTER_IDS, PITCH_KIND_IDS } from "../src/sim/content/ids";
import type { MilestoneId } from "../src/sim/content/milestones";
import { PITCHES } from "../src/sim/content/pitches";
import type { GameState, JobId, SplitId } from "../src/sim/state";
import { MAX_STEP } from "../src/sim/tick";
import { BALANCED } from "./platformPlayer";
import { activePlayer, type PlayerOptions, POLICIES, type Policy, type PolicyId } from "./policies";
import { run } from "./runner";

const SEEDS = [1, 2, 3, 4, 5, 6];
const MAX_SECONDS = 3 * 3600;

// The average minutes that a player needs to get to phase 2.
export function minutesToPhase2(create: () => Policy, seeds: readonly number[] = SEEDS): number {
  const total = seeds.reduce(
    (sum, seed) =>
      sum + run({ seed, policy: create(), maxSeconds: MAX_SECONDS, until: "phase2" }).time,
    0,
  );
  return total / seeds.length / 60;
}

// The average minutes that a player needs from the start to phase 3.
export function minutesToPhase3(
  create: () => Policy,
  seeds: readonly number[] = [1, 2, 3],
  watch?: (state: GameState) => void,
): number {
  const total = seeds.reduce(
    (sum, seed) =>
      sum +
      run({
        seed,
        policy: create(),
        maxSeconds: 2 * MAX_SECONDS,
        until: "phase3",
        ...(watch === undefined ? {} : { watch }),
      }).time,
    0,
  );
  return total / seeds.length / 60;
}

// A cheat, to see what being disliked costs. The studio does all the same things, and people forgive
// all of them.
export function forgive(state: GameState): void {
  if (state.phase === 2) {
    state.resources.goodwill = 60;
  }
}

const only = (job: JobId): Record<JobId, number> => ({
  newGames: 0,
  liveOps: 0,
  engine: 0,
  bugFixing: 0,
  [job]: 100,
});

// The players that show if the share for automatic updates is a real choice. "no updates" never
// presses the button either. "by hand" has the switch off and presses it for every good update.
export const SHARE_CHANGES: readonly [string, Partial<PlayerOptions>][] = [
  ["no updates at all", { autoUpdates: "off", handUpdates: false }],
  ["updates by hand", { autoUpdates: "off" }],
  ["share 5", { autoUpdates: 5 }],
  ["share 15", { autoUpdates: 15 }],
  ["share 30", { autoUpdates: 30 }],
  ["share 50", { autoUpdates: 50 }],
  ["share 80", { autoUpdates: 80 }],
  ["moves the share", { autoUpdates: "state" }],
];

// The players that show if pitches are a real choice.
export const PITCH_CHANGES: readonly [string, Partial<PlayerOptions>][] = [
  ["never answers", { pitches: "never" }],
  ["always the first", { pitches: "first" }],
  ...PITCH_KIND_IDS.map((kind): [string, Partial<PlayerOptions>] => [
    `always ${PITCHES[kind].name.toLowerCase()}`,
    { pitches: kind },
  ]),
  ["rules of thumb", { pitches: "simple" }],
  ["by the studio", { pitches: "state" }],
];

const PLATFORM_CHANGES: readonly [string, Partial<PlayerOptions>][] = [
  ["as is", {}],
  ["ignores trends", { trends: "ignore" }],
  ["one theme forever", { trends: "one" }],
  ["only new games", { allocation: only("newGames") }],
  ["only engine", { allocation: only("engine") }],
  ["only live ops", { allocation: only("liveOps") }],
  ["only bug fixing", { allocation: only("bugFixing") }],
  ["no live ops", { allocation: { ...BALANCED, liveOps: 0 } }],
  ["no engine", { allocation: { ...BALANCED, engine: 0 } }],
  ["no bug fixing", { allocation: { ...BALANCED, bugFixing: 0 } }],
  ["hires programmers", { hiring: "programmers" }],
  ["hires designers", { hiring: "designers" }],
  ["hires what adds most", { hiring: "tuned" }],
  ["clones hits", { cloneHits: true }],
  ["buys no rivals", { buyRivals: false }],
  ["lays off nobody", { layOff: false }],
  ["ignores events", { answerEvents: false }],
  ["never crunches", { crunch: "never" }],
  ["always crunches", { crunch: "always" }],
];

// Shows if the choices in phase 2 are real ones.
export function platformExperiments(): string {
  const lines = PLATFORM_CHANGES.map(([name, changes]) => {
    const dark = minutesToPhase3(() => activePlayer(changes));
    const clean = minutesToPhase3(() => activePlayer({ ...changes, darkPatterns: false }));
    return `${name.padEnd(30)}${dark.toFixed(1).padStart(8)}${clean.toFixed(1).padStart(8)}`;
  });
  const forgiven = minutesToPhase3(() => activePlayer({}), [1, 2, 3], forgive);
  return [
    "Average minutes to phase 3 over 3 seeds. The limit is 360.\n",
    `${"".padEnd(30)}${"active".padStart(8)}${"clean".padStart(8)}`,
    ...lines,
    `${"always forgiven".padEnd(30)}${forgiven.toFixed(1).padStart(8)}`,
  ].join("\n");
}

// Shows if the choices in phase 1 are real ones.
export function experiments(): string {
  const greeds = [0, 25, 50, 75, 100];
  const crunches = ["never", "bursts", "always"] as const;
  const rows: [string, () => Policy][] = [
    ["active", POLICIES.active.create],
    ["clean", POLICIES.clean.create],
    ["casual", POLICIES.casual.create],
    ...greeds.map((greed): [string, () => Policy] => [
      `active, greed ${greed}`,
      () => activePlayer({ greed }),
    ]),
    ...greeds.map((greed): [string, () => Policy] => [
      `clean, greed ${greed}`,
      () => activePlayer({ greed, darkPatterns: false }),
    ]),
    ...crunches.map((crunch): [string, () => Policy] => [
      `active, crunch ${crunch}`,
      () => activePlayer({ crunch }),
    ]),
    ...crunches.map((crunch): [string, () => Policy] => [
      `clean, crunch ${crunch}`,
      () => activePlayer({ crunch, darkPatterns: false }),
    ]),
    ...SHARE_CHANGES.map(([name, changes]): [string, () => Policy] => [
      `active, ${name}`,
      () => activePlayer(changes),
    ]),
    ...SHARE_CHANGES.map(([name, changes]): [string, () => Policy] => [
      `clean, ${name}`,
      () => activePlayer({ ...changes, darkPatterns: false }),
    ]),
  ];
  const lines = rows.map(
    ([name, create]) => `${name.padEnd(30)}${minutesToPhase2(create).toFixed(1)}`,
  );
  return [`Average minutes to phase 2 over ${SEEDS.length} seeds\n`, ...lines].join("\n");
}

// A game at the first moment of phase 2, as an active player gets there. Hand it to
// minutesInPhase2 as often as needed, so that the garage is only played once for each seed.
export function phase2Start(seed: number, darkPatterns = true): GameState {
  return run({
    seed,
    policy: activePlayer({ darkPatterns }),
    maxSeconds: MAX_SECONDS,
    until: "phase2",
  });
}

// The minutes that an active player with these changes needs for phase 2, from each of these
// starts, on average.
export function minutesInPhase2(
  starts: readonly GameState[],
  changes: Partial<PlayerOptions>,
  darkPatterns = true,
): number {
  const total = starts.reduce((sum, start) => {
    const end = playOn(start, activePlayer({ ...changes, darkPatterns }), 360, "phase3");
    return sum + (end.phase >= 3 ? end.time - start.time : Infinity);
  }, 0);
  return total / starts.length / 60;
}

// Shows if the pitches are a real choice. It has a table of its own, since the one for phase 2
// already takes many minutes. The garage is played once for each seed and studio, and every row
// goes on from there, so the numbers are minutes in phase 2.
export function pitchExperiments(seeds: readonly number[] = [1, 2, 3]): string {
  const studios = [true, false].map((darkPatterns) => ({
    darkPatterns,
    starts: seeds.map((seed) => phase2Start(seed, darkPatterns)),
  }));
  const lines = PITCH_CHANGES.map(([name, changes]) => {
    const cells = studios.map(({ darkPatterns, starts }) =>
      showMinutes(minutesInPhase2(starts, changes, darkPatterns)),
    );
    return `${name.padEnd(30)}${cells.join("")}`;
  });
  return [
    `Average minutes in phase 2 over ${seeds.length} seeds, from the same start. The limit is 360.\n`,
    `${"".padEnd(30)}${"active".padStart(8)}${"clean".padStart(8)}`,
    ...lines,
  ].join("\n");
}

// A game at the first moment of phase 3, as this kind of player gets there. It takes a few seconds
// to play, so make it once and hand it to playOn as often as needed.
export function phase3Start(id: PolicyId, seed: number): GameState {
  return run({ seed, policy: POLICIES[id].create(), maxSeconds: 2 * MAX_SECONDS, until: "phase3" });
}

// Plays on from a game in progress, which is left as it was. The policy must be a new one. See
// RunOptions for `step`.
export function playOn(
  start: GameState,
  policy: Policy,
  maxMinutes: number,
  until: MilestoneId = "finalChoice",
  step?: number,
): GameState {
  return run({
    seed: 0,
    from: structuredClone(start),
    policy,
    maxSeconds: start.time + maxMinutes * 60,
    until,
    ...(step === undefined ? {} : { step }),
  });
}

// Minutes from the start of phase 3 to the last two buttons. Infinity when the player did not get
// there in time.
export function minutesToChoice(state: GameState): number {
  const { phase3, finalChoice } = state.milestones;
  return phase3 === undefined || finalChoice === undefined ? Infinity : (finalChoice - phase3) / 60;
}

const split = (games: number, players: number, build: number): Partial<PlayerOptions> => ({
  split: { games, players, build } satisfies Record<SplitId, number>,
});

export const RECURSION_CHANGES: readonly [string, Partial<PlayerOptions>][] = [
  ["as is (staged split, mix)", {}],
  ["all on games", split(100, 0, 0)],
  ["all on players", split(0, 100, 0)],
  ["all on build", split(0, 0, 100)],
  ["80 games, 10, 10", split(80, 10, 10)],
  ["10, 80 players, 10", split(10, 80, 10)],
  ["10, 10, 80 build", split(10, 10, 80)],
  ["60 games, 20, 20", split(60, 20, 20)],
  ["20, 60 players, 20", split(20, 60, 20)],
  ["20, 20, 60 build", split(20, 20, 60)],
  ["34, 33, 33 forever", split(34, 33, 33)],
  ["30, 30, 40 forever", split(30, 30, 40)],
  ["25, 25, 50 forever", split(25, 25, 50)],
  ["40, 40, 20 forever", split(40, 40, 20)],
  ["brings idlers back", { idlers: "reengage" }],
  ["ends idlers", { idlers: "cull" }],
  ["brings them back each tick", { idlers: "reengage at once" }],
  ["ends them each tick", { idlers: "cull at once" }],
  ["ignores idlers", { idlers: "ignore" }],
  ["no overhead research", { overhead: false }],
  ["no prestige", { prestige: false }],
];

// A player who is not there after this many minutes of phase 3 counts as never.
export const RECURSION_LIMIT_MINUTES = 200;

const showMinutes = (minutes: number) =>
  (Number.isFinite(minutes) ? minutes.toFixed(1) : "never").padStart(8);

// Shows if the choices in phase 3 are real ones.
export function recursionExperiments(): string {
  const starts = [phase3Start("active", 1), phase3Start("clean", 1)] as const;
  const lines = RECURSION_CHANGES.map(([name, changes]) => {
    const [dark, clean] = starts.map((start, index) =>
      minutesToChoice(
        playOn(
          start,
          activePlayer({ ...changes, darkPatterns: index === 0 }),
          RECURSION_LIMIT_MINUTES,
          "finalChoice",
          // Phase 3 comes out the same to a few tenths of a minute with large steps, in a fifth of
          // the time.
          MAX_STEP,
        ),
      ),
    );
    return `${name.padEnd(28)}${showMinutes(dark ?? Infinity)}${showMinutes(clean ?? Infinity)}`;
  });
  return [
    `Minutes from the start of phase 3 to the final choice, seed 1. The limit is ${RECURSION_LIMIT_MINUTES}.\n`,
    `${"".padEnd(28)}${"active".padStart(8)}${"clean".padStart(8)}`,
    ...lines,
  ].join("\n");
}

// The players that show if the charters are a real choice.
export const CHARTER_CHANGES: readonly [string, Partial<PlayerOptions>][] = [
  ["never signs", { charters: "never" }],
  ["always the first", { charters: "first" }],
  ...CHARTER_IDS.map((kind): [string, Partial<PlayerOptions>] => [
    `always ${CHARTERS[kind].name.toLowerCase()}`,
    { charters: kind },
  ]),
  ["rules of thumb", { charters: "simple" }],
  ["by the stack", { charters: "state" }],
  ["tries each one out first", { charters: "ahead" }],
];

// A game at the moment that the studio has invented prestige, as an active player gets there
// from this start of phase 3. The first charter comes at the next wall.
export function prestigeStart(start: GameState, darkPatterns = true): GameState {
  return playOn(
    start,
    activePlayer({ darkPatterns }),
    RECURSION_LIMIT_MINUTES,
    "prestigeOn",
    MAX_STEP,
  );
}

// How many ways down each start is played. Which drafts are on the table is luck, and six walls
// are not many, so one way down says little about a way to sign.
export const CHARTER_DEALS = 4;

// The same moment of prestige with other luck from there on: other drafts at every wall. Phases 1
// and 2 take most of the time of a bot run, and this gets several ways down out of one of them.
export function dealsFrom(
  phase3: GameState,
  darkPatterns: boolean,
  deals = CHARTER_DEALS,
): GameState[] {
  const start = prestigeStart(phase3, darkPatterns);
  return Array.from({ length: deals }, (_, deal) => {
    const dealt = structuredClone(start);
    // The first deal is the game as it was played.
    dealt.rng = (dealt.rng + deal * 7919) >>> 0;
    return dealt;
  });
}

export const prestigeStarts = (
  seeds: readonly number[],
  darkPatterns: boolean,
  deals = CHARTER_DEALS,
): GameState[] =>
  seeds.flatMap((seed) =>
    dealsFrom(phase3Start(darkPatterns ? "active" : "clean", seed), darkPatterns, deals),
  );

// The minutes that an active player with these changes needs from prestige to the final choice,
// from each of these starts, on average.
export function minutesFromPrestige(
  starts: readonly GameState[],
  changes: Partial<PlayerOptions>,
  darkPatterns = true,
): number {
  const total = starts.reduce((sum, start) => {
    const policy = activePlayer({ ...changes, darkPatterns });
    const end = playOn(start, policy, RECURSION_LIMIT_MINUTES, "finalChoice", MAX_STEP);
    const { finalChoice } = end.milestones;
    return sum + (finalChoice === undefined ? Infinity : finalChoice - start.time);
  }, 0);
  return total / starts.length / 60;
}

// Shows if the charters are a real choice. Phases 1 and 2 and the first part of phase 3 are played
// once for each seed and studio, and every row goes on from the moment of prestige.
export function charterExperiments(seeds: readonly number[] = [1, 2, 3]): string {
  const studios = [true, false].map((darkPatterns) => ({
    darkPatterns,
    starts: prestigeStarts(seeds, darkPatterns),
  }));
  const lines = CHARTER_CHANGES.map(([name, changes]) => {
    const cells = studios.map(({ darkPatterns, starts }) =>
      showMinutes(minutesFromPrestige(starts, changes, darkPatterns)),
    );
    return `${name.padEnd(30)}${cells.join("")}`;
  });
  return [
    `Average minutes from prestige to the final choice over ${seeds.length} seeds and ${CHARTER_DEALS} deals of drafts for each.\n`,
    `${"".padEnd(30)}${"active".padStart(8)}${"clean".padStart(8)}`,
    ...lines,
  ].join("\n");
}
