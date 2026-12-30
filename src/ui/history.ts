import { THEME_IDS, type ThemeId } from "../sim/content/ids";
import { computeRate, engineQuality, openRivals } from "../sim/platform";
import { attentionProgress, type StudioRates, totalPlayers } from "../sim/rates";
import { allProcesses, engagementRate } from "../sim/recursion";
import type { AnyResourceId, GameState } from "../sim/state";
import { FIRST_BOX_FROM } from "./phase2/decades";

export interface Point {
  // Sim time.
  time: number;
  value: number;
}

const FIRST_INTERVAL = 2;

// Thins out instead of dropping the start, so that the line always shows the whole story.
class WholeTrack {
  points: Point[] = [];
  #most: number;
  #interval = FIRST_INTERVAL;
  #latest: Point | null = null;

  constructor(most: number) {
    this.#most = most;
  }

  add(time: number, value: number): void {
    this.#latest = { time, value };
    if (time - (this.points.at(-1)?.time ?? Number.NEGATIVE_INFINITY) < this.#interval) {
      return;
    }
    this.points.push({ time, value });
    if (this.points.length > this.#most) {
      this.points = this.points.filter((_, index) => index % 2 === 0);
      this.#interval *= 2;
    }
  }

  // Late in a long game the points are minutes apart, and the end is the part that matters.
  upToNow(): readonly Point[] {
    const latest = this.#latest;
    return latest === null || latest.time === this.points.at(-1)?.time
      ? this.points
      : [...this.points, latest];
  }
}

// As far back as the forecast of the themes looks ahead, so that the two are easy to compare.
export const RECENT_SECONDS = 360;
const RECENT_INTERVAL = 6;

// Only the last few minutes.
class RecentTrack {
  points: Point[] = [];

  add(time: number, value: number): void {
    if (time - (this.points.at(-1)?.time ?? Number.NEGATIVE_INFINITY) < RECENT_INTERVAL) {
      return;
    }
    this.points = this.points.filter((point) => time - point.time <= RECENT_SECONDS);
    this.points.push({ time, value });
  }
}

const MAX_POINTS = 60;

// Player counts over the life of each game, for the sparklines. The sim keeps no history, so this
// is a view of the state that lives beside it and is lost on a reload.
export class PlayerHistory {
  #tracks = new Map<number, WholeTrack>();
  #state: GameState | null = null;

  sample(state: GameState): void {
    // Another save was loaded, and its ids can mean other games.
    if (state !== this.#state) {
      this.#state = state;
      this.#tracks.clear();
    }
    for (const game of state.games) {
      if (game.retired) {
        this.#tracks.delete(game.id);
        continue;
      }
      let track = this.#tracks.get(game.id);
      if (track === undefined) {
        track = new WholeTrack(MAX_POINTS);
        this.#tracks.set(game.id, track);
      }
      track.add(state.time, game.players);
    }
  }

  of(gameId: number): readonly Point[] {
    return this.#tracks.get(gameId)?.points ?? [];
  }
}

// "codeRate" is the lines a second, which take the place of the pile of code in phase 2.
export type RecentId =
  AnyResourceId | "codeRate" | "players" | `theme-${ThemeId}` | `rival-${number}`;
export type WholeId =
  "attention" | "players" | "cash" | "computeRate" | "processes" | "cycles" | "depth";

const MAX_WHOLE_POINTS = 120;

// Everything else that the Graphs research draws, kept the same way.
export class StudioHistory {
  #recent = new Map<RecentId, RecentTrack>();
  #whole = new Map<WholeId, WholeTrack>();
  #state: GameState | null = null;

  sample(state: GameState, rates: StudioRates): void {
    if (state !== this.#state) {
      this.#state = state;
      this.#recent.clear();
      this.#whole.clear();
    }
    const players = totalPlayers(state);
    for (const [id, value] of Object.entries(state.resources) as [AnyResourceId, number][]) {
      this.#addRecent(id, value);
    }
    this.#addRecent("codeRate", rates.code);
    this.#addRecent("players", players);
    this.#addWhole("players", players);
    // Both are over in phase 3. The lines stop there instead of being squeezed by what comes after.
    if (state.phase < 3) {
      this.#addWhole("cash", state.resources.cash);
    }
    // While the bots run. The lines stop when the servers do.
    if (state.recursion.open && state.ending === null) {
      this.#addWhole("computeRate", computeRate(state));
      this.#addWhole("processes", allProcesses(state));
      this.#addWhole("cycles", engagementRate(state));
      this.#addWhole("depth", state.recursion.depth);
    }
    // Attention stands still for all of phase 3, and moves again when the player lets them go.
    if (state.phase !== 2 && state.ending === null) {
      return;
    }
    // The same number as the boxes of the meter show, so that the line and the boxes agree.
    const progress = attentionProgress(state);
    // From the moment that the first box of the meter starts to fill. Before that, the line would
    // only lie flat at the bottom.
    if (this.#whole.has("attention") || progress >= FIRST_BOX_FROM) {
      this.#addWhole("attention", progress);
    }
    if (state.phase !== 2) {
      return;
    }
    for (const id of THEME_IDS) {
      this.#addRecent(`theme-${id}`, state.portfolio.themes[id].players);
    }
    // The ones that are gone stay in here, but there are only ever a few rivals.
    for (const { id, players: theirs } of openRivals(state)) {
      this.#addRecent(`rival-${id}`, theirs);
    }
  }

  recent(id: RecentId): readonly Point[] {
    return this.#recent.get(id)?.points ?? [];
  }

  whole(id: WholeId): readonly Point[] {
    return this.#whole.get(id)?.upToNow() ?? [];
  }

  #addRecent(id: RecentId, value: number): void {
    let track = this.#recent.get(id);
    if (track === undefined) {
      track = new RecentTrack();
      this.#recent.set(id, track);
    }
    track.add(this.#state?.time ?? 0, value);
  }

  #addWhole(id: WholeId, value: number): void {
    let track = this.#whole.get(id);
    if (track === undefined) {
      track = new WholeTrack(MAX_WHOLE_POINTS);
      this.#whole.set(id, track);
    }
    track.add(this.#state?.time ?? 0, value);
  }
}

const PER_MINUTE = 60;
const COMPARE_SECONDS = 60;
const LEAST_COMPARE_SECONDS = 10;

// How good the engine was over the last minute. The sim has no number for how fast it grows, so this
// looks at what happened.
export class EngineHistory {
  #samples: { time: number; quality: number }[] = [];
  #state: GameState | null = null;

  sample(state: GameState): void {
    if (state !== this.#state) {
      this.#state = state;
      this.#samples = [];
    }
    const { time } = state;
    const samples = this.#samples;
    if (time - (samples.at(-1)?.time ?? Number.NEGATIVE_INFINITY) >= 1) {
      samples.push({ time, quality: engineQuality(state) });
    }
    while (samples.length > 1 && time - (samples[1]?.time ?? 0) >= COMPARE_SECONDS) {
      samples.shift();
    }
  }

  // Null until there is enough to go by.
  growthPerMinute(state: GameState): number | null {
    const then = this.#samples[0];
    return then === undefined || state.time - then.time < LEAST_COMPARE_SECONDS
      ? null
      : ((engineQuality(state) - then.quality) / (state.time - then.time)) * PER_MINUTE;
  }
}
