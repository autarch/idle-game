import { MILESTONES, type MilestoneDef, type MilestoneId } from "./content/milestones";
import { hasGhost } from "./content/research";
import { timePlayed } from "./played";
import { type GameState, hasFlag } from "./state";

// Ghost data: the last run next to this one. Only a run after "Ship it" has it, and only once the
// research for it is done. The times are in state.legacy.lastMilestones. Both runs are on the
// clock of the player (`timePlayed`): the time from the start of each run, without the time away.
// So a night away in either run does not put the other one hours ahead. The timer in the header
// is another clock, since it counts all the runs.

// One step of the game, with when the last run got there and when this one did.
export interface GhostStep {
  id: MilestoneId;
  name: string;
  // Seconds into the last run, on the clock of the player.
  last: number;
  // Seconds into this run on that clock, or null while this run is not there yet.
  now: number | null;
}

// The last run next to this one, for the research that shows it.
export interface GhostInfo {
  // False without the research, and in a game with no run before it. Then the rest is empty.
  on: boolean;
  // The latest step that both runs got to. `ahead` is how many seconds sooner this run was there.
  // It is negative for a run that is behind. Both are null before the first such step.
  at: GhostStep | null;
  ahead: number | null;
  // The step that the last run got to next, of the ones that this run has not reached, and how
  // many seconds from now that was. Negative when the last run was there already. Null when this
  // run has done everything that the last one did. A step that the last run took before `at` and
  // this run did not is left out. This run went another way there, such as past a dark pattern,
  // and the line would say "due 45 minutes ago" until the end.
  next: GhostStep | null;
  nextIn: number | null;
  // Every step that the last run got to and that put something new on the screen, in the order
  // in which that run got to them.
  steps: GhostStep[];
}

export function ghostInfo(state: GameState): GhostInfo {
  if (!hasFlag(state, "ghost") || !hasGhost(state)) {
    return { on: false, at: null, ahead: null, next: null, nextIn: null, steps: [] };
  }
  const { lastMilestones } = state.legacy;
  const all: readonly (MilestoneDef & { id: MilestoneId })[] = MILESTONES;
  const steps = all
    .flatMap(({ id, name, reveal }): GhostStep[] => {
      const last = lastMilestones[id];
      // The first steps are in the first second of every run, and say nothing.
      return last === undefined || last < 1 || reveal !== true
        ? []
        : [{ id, name, last, now: state.playedAt[id] ?? state.milestones[id] ?? null }];
    })
    .toSorted((a, b) => a.last - b.last);
  const done = steps.filter(({ now }) => now !== null);
  const at = done.reduce<GhostStep | null>(
    (latest, step) => (latest === null || (step.now ?? 0) >= (latest.now ?? 0) ? step : latest),
    null,
  );
  const from = at?.last ?? 0;
  const next = steps.find(({ now, last }) => now === null && last >= from) ?? null;
  return {
    on: true,
    at,
    ahead: at === null ? null : at.last - (at.now ?? 0),
    next,
    nextIn: next === null ? null : next.last - timePlayed(state),
    steps,
  };
}
