import { deserialize, type SaveFile, serialize } from "../sim/save";
import type { GameState } from "../sim/state";

export const SAVE_KEY = "idle-game-maker.save";
// A save that will not load is copied here, so a bug in loading never destroys someone's game.
export const BROKEN_SAVE_KEY = "idle-game-maker.broken-save";
// Names the one tab that may save, and when it said so.
export const OWNER_KEY = "idle-game-maker.owner";

export interface LoadResult {
  save: SaveFile | null;
  problem: string | null;
  // The text of a save that did not load, from this visit or an older one.
  brokenSave: string | null;
  // The only copy of a save that did not load is still under SAVE_KEY.
  mustKeep: boolean;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

// `storage` is a function because a browser that blocks storage throws as soon as somebody reads
// window.localStorage.
export class SaveStore {
  #storage: () => Storage;
  #tab = Math.random().toString(36).slice(2);
  #claimed = false;

  constructor(storage: () => Storage) {
    this.#storage = storage;
  }

  // Makes this the tab that saves. The other tabs hear about it through the storage event.
  claim(now: number): void {
    try {
      this.#storage().setItem(OWNER_KEY, `${now} ${this.#tab}`);
      this.#claimed = true;
    } catch {
      this.#claimed = false;
    }
  }

  isOwner(): boolean {
    // If the claim could not be written, the name in storage says nothing about who is newest.
    if (!this.#claimed) {
      return true;
    }
    try {
      const owner = this.#storage().getItem(OWNER_KEY);
      return owner === null || owner.split(" ")[1] === this.#tab;
    } catch {
      return true;
    }
  }

  load(): LoadResult {
    let text: string | null = null;
    let brokenSave: string | null = null;
    try {
      text = this.#storage().getItem(SAVE_KEY);
      brokenSave = this.#storage().getItem(BROKEN_SAVE_KEY);
      const save = text === null ? null : deserialize(text);
      return { save, problem: null, brokenSave, mustKeep: false };
    } catch (error) {
      if (text === null) {
        const problem = `Your browser will not let this page save. ${messageOf(error)}`;
        return { save: null, problem, brokenSave, mustKeep: false };
      }
      let mustKeep = false;
      try {
        this.#storage().setItem(BROKEN_SAVE_KEY, text);
      } catch {
        mustKeep = true;
      }
      const problem = `Your save could not be loaded. ${messageOf(error)} It is in the Save panel.`;
      return { save: null, problem, brokenSave: text, mustKeep };
    }
  }

  discardBroken(): void {
    try {
      this.#storage().removeItem(BROKEN_SAVE_KEY);
    } catch {
      // Then it could not be written there either.
    }
  }

  // Returns what went wrong, or null if it worked.
  save(state: GameState, savedAt: number): string | null {
    try {
      this.#storage().setItem(SAVE_KEY, serialize(state, savedAt));
      return null;
    } catch (error) {
      return `The game could not be saved. ${messageOf(error)}`;
    }
  }
}
