import { applyCommand } from "../sim/commands";
import { derive } from "../sim/derived";
import { advance, applyOffline, presenceWhen } from "../sim/offline";
import { studioRates } from "../sim/rates";
import { deserialize, serialize } from "../sim/save";
import { createInitialState, type GameState } from "../sim/state";
import { STEP, tick } from "../sim/tick";
import { OWNER_KEY, SAVE_KEY, type SaveStore } from "./storage";
import type { GameHandle } from "./types";

// Keeps the page responsive while it catches up after a long time hidden. What does not fit in one
// beat waits for the next.
const MAX_TICKS_PER_BEAT = 2000;
// The two clocks always differ by a little. More than this means that the computer was asleep.
const SLEEP_SECONDS = 10;
// Browsers wake a hidden tab about once a minute. After a longer gap than this the page was not
// running at all: it was frozen, or the computer was asleep and this clock went on anyway.
const LONGEST_GAP_SECONDS = 5 * 60;
// How long a tab that takes over waits for the last save of the tab before it.
const HANDOVER_MS = 2000;

const HELD_BACK =
  "The game is not saving, because that would destroy your old save. Copy the old text from the " +
  "Save panel first. Saving starts again when you import a save or start again.";

export interface Clocks {
  // Milliseconds that never jump. While the computer sleeps, some systems stop this clock and
  // others do not.
  uptime: () => number;
  // Milliseconds since 1970.
  wall: () => number;
}

// Text can be a save in every way that deserialize looks at, and still break the page each time it is
// drawn. Then a reload would not help either, so find out before it takes the place of a good game.
function checkPlayable(state: GameState): void {
  try {
    if (![1, 2, 3].includes(state.phase)) {
      throw new Error("There is no such phase.");
    }
    const copy = structuredClone(state);
    tick(copy, STEP);
    studioRates(copy, derive(copy));
  } catch {
    throw new Error("This save is damaged, so your game was left as it is.");
  }
}

const newGame = () => createInitialState(Math.floor(Math.random() * 2 ** 32));

// The running game: its state, the time it is owed, and its save. It knows nothing about the page,
// so that all of this can be tested without a browser.
export class Session {
  state: GameState;
  // Goes up when another game takes the place of this one.
  generation = 0;
  // Another tab has the game now.
  stopped = false;
  needsRender = true;
  // Only the debug bar changes this.
  speed = 1;

  #store: SaveStore;
  #clocks: Clocks;
  #lastUptime: number;
  #lastWall: number;
  #secondsDue = 0;
  // Kept apart from the save problem, so that the next good autosave does not hide it.
  #loadProblem: string | null;
  #saveProblem: string | null = null;
  #brokenSave: string | null;
  #mustKeep: boolean;
  #handoverUntil: number;
  #visible = true;

  constructor(store: SaveStore, clocks: Clocks) {
    this.#store = store;
    this.#clocks = clocks;
    this.#lastUptime = clocks.uptime();
    this.#lastWall = clocks.wall();
    this.#handoverUntil = this.#lastWall + HANDOVER_MS;
    store.claim(this.#lastWall);

    const { save, problem, brokenSave, mustKeep } = store.load();
    this.state = save?.state ?? newGame();
    this.#loadProblem = problem;
    this.#brokenSave = brokenSave;
    this.#mustKeep = mustKeep;
    if (save !== null) {
      applyOffline(this.state, (this.#lastWall - save.savedAt) / 1000);
    }
  }

  readonly game: GameHandle = {
    dispatch: (command) => {
      const applied = !this.stopped && applyCommand(this.state, command);
      this.needsRender ||= applied;
      return applied;
    },
    exportSave: () => serialize(this.state, this.#clocks.wall()),
    importSave: (text) => {
      try {
        const { state } = deserialize(text);
        checkPlayable(state);
        this.#replace(state);
        this.save();
        return null;
      } catch (error) {
        return error instanceof Error ? error.message : String(error);
      }
    },
    hardReset: () => {
      this.#replace(newGame());
      this.save();
    },
    problems: () => [this.#loadProblem, this.#saveProblem].filter((problem) => problem !== null),
    brokenSave: () => this.#brokenSave,
    discardBrokenSave: () => {
      this.#store.discardBroken();
      this.#brokenSave = null;
      this.#loadProblem = null;
      this.#mustKeep = false;
      this.save();
    },
  };

  // Runs the ticks that are due.
  beat(): void {
    if (this.stopped) {
      return;
    }
    const uptime = this.#clocks.uptime();
    const wall = this.#clocks.wall();
    const awake = (uptime - this.#lastUptime) / 1000;
    const asleep = Math.max(0, (wall - this.#lastWall) / 1000 - awake);
    const frozen = awake > LONGEST_GAP_SECONDS;
    this.#lastUptime = uptime;
    this.#lastWall = wall;

    const timeBefore = this.state.time;
    if (frozen || asleep > SLEEP_SECONDS) {
      applyOffline(this.state, asleep + (frozen ? awake : 0));
    }
    this.#secondsDue = advance(
      this.state,
      this.#secondsDue + (frozen ? 0 : awake * this.speed),
      MAX_TICKS_PER_BEAT,
      presenceWhen(this.#visible),
    );
    this.needsRender ||= this.state.time !== timeBefore;
  }

  // Call this when the player hides the page or comes back to it. Nobody sees a hidden page, so what
  // waits for the player waits there too. The time until now belongs to how the page was until now.
  setVisible(visible: boolean): void {
    this.checkOwner();
    this.beat();
    this.#visible = visible;
  }

  // A tab that was frozen can wake up before it hears that another one took over.
  checkOwner(): void {
    if (!this.stopped && !this.#store.isOwner()) {
      this.#stop();
    }
  }

  save(): void {
    this.checkOwner();
    if (this.stopped) {
      return;
    }
    this.beat();
    this.#write();
  }

  // Call this when another tab changes something in storage.
  onStorage(key: string | null, value: string | null): void {
    if (this.stopped) {
      return;
    }
    const now = this.#clocks.wall();
    if (key === OWNER_KEY && !this.#store.isOwner()) {
      // The new tab has read a save that can be 30 seconds old, so give it a fresh one. If this
      // tab hears about it late, the new one has moved on, and a save would undo its progress.
      if (now - Number.parseInt(value ?? "", 10) < HANDOVER_MS) {
        this.beat();
        this.#write();
      }
      this.#stop();
    } else if (key === SAVE_KEY && value !== null && now < this.#handoverUntil) {
      try {
        this.#replace(deserialize(value).state);
      } catch {
        // The game that this tab loaded by itself is still fine.
      }
    }
  }

  #replace(next: GameState): void {
    this.state = next;
    this.generation += 1;
    this.needsRender = true;
    // The time so far belongs to the game that is gone.
    this.#secondsDue = 0;
    this.#lastUptime = this.#clocks.uptime();
    this.#lastWall = this.#clocks.wall();
    this.#handoverUntil = 0;
    this.#loadProblem = null;
    this.#mustKeep = false;
  }

  #write(): void {
    this.needsRender = true;
    // Time that is still due counts as time away, or it would be lost when the page closes.
    this.#saveProblem = this.#mustKeep
      ? HELD_BACK
      : this.#store.save(this.state, this.#clocks.wall() - this.#secondsDue * 1000);
  }

  #stop(): void {
    this.stopped = true;
    this.needsRender = true;
  }
}
