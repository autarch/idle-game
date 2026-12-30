import { describe, expect, it } from "vitest";
// The sim modules import each other in a circle, which only works when this one comes first.
import "../sim/commands";
import { EVENTS } from "../sim/content/events";
import { deserialize, serialize } from "../sim/save";
import { createInitialState } from "../sim/state";
import { Session } from "./session";
import { BROKEN_SAVE_KEY, OWNER_KEY, SAVE_KEY, SaveStore } from "./storage";

// One browser: storage and clocks that all tabs share.
class Browser {
  items = new Map<string, string>();
  uptime = 0;
  wall = 1_000_000_000;
  // Writes to this key fail, as they do when storage is full.
  fullFor: string | null = null;

  storage = {
    getItem: (key: string) => this.items.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (key === this.fullFor) {
        throw new Error("Full.");
      }
      this.items.set(key, value);
    },
    removeItem: (key: string) => {
      this.items.delete(key);
    },
  } as Storage;

  open(): Session {
    return new Session(new SaveStore(() => this.storage), {
      uptime: () => this.uptime,
      wall: () => this.wall,
    });
  }

  wait(seconds: number): void {
    this.uptime += seconds * 1000;
    this.wall += seconds * 1000;
  }

  // What the browser does in the other tabs after a write.
  tell(tab: Session, key: string): void {
    tab.onStorage(key, this.items.get(key) ?? null);
  }

  saved() {
    return deserialize(this.items.get(SAVE_KEY) ?? "");
  }
}

const saveWith = (code: number, savedAt: number, offline = false) => {
  const state = createInitialState(1);
  state.resources.code = code;
  state.flags.offlineProgress = offline;
  return serialize(state, savedAt);
};

describe("time", () => {
  it("runs the time since the last beat before it saves", () => {
    const browser = new Browser();
    const session = browser.open();
    browser.wait(20);
    session.save();
    expect(browser.saved().state.time).toBeCloseTo(20);
  });

  it("dates the save back by the time that is still due", () => {
    const browser = new Browser();
    const session = browser.open();
    session.speed = 100;
    browser.wait(200);
    session.save();
    const { state, savedAt } = browser.saved();
    expect(state.time).toBeLessThan(20_000 - 1);
    expect(state.time + (browser.wall - savedAt) / 1000).toBeCloseTo(20_000, 0);
  });

  it("runs the gaps of a hidden tab as time played", () => {
    const browser = new Browser();
    browser.items.set(SAVE_KEY, saveWith(0, browser.wall, true));
    const session = browser.open();
    for (const gap of [60, 61, 240]) {
      browser.wait(gap);
      session.beat();
    }
    expect(session.state.time).toBeCloseTo(361, 0);
    expect(session.state.stats.offlineSeconds).toBe(0);
  });

  it("charges the time to how the page was when it passed", () => {
    const browser = new Browser();
    const session = browser.open();
    session.state.phase = 2;
    session.state.event = { id: 1, event: EVENTS[0]?.id ?? "", openedAt: 0, answerBy: 60 };
    session.setVisible(true);
    const left = () => (session.state.event?.answerBy ?? 0) - session.state.time;
    const start = left();
    browser.wait(5);
    // The player was still there for these seconds, although no beat came before they left.
    session.setVisible(false);
    expect(left()).toBeCloseTo(start - 5, 1);
    browser.wait(60);
    session.beat();
    browser.wait(5);
    session.setVisible(true);
    expect(left()).toBeCloseTo(start - 5, 1);
    expect(session.state.event).not.toBeNull();
    browser.wait(5);
    session.beat();
    expect(left()).toBeCloseTo(start - 10, 1);
  });

  it("pays out for a night as time away, also when no clock stood still", () => {
    const browser = new Browser();
    browser.items.set(SAVE_KEY, saveWith(0, browser.wall, true));
    const session = browser.open();
    browser.wait(3600);
    session.beat();
    expect(session.state.stats.offlineSeconds).toBeCloseTo(3600);
    expect(session.state.time).toBeCloseTo(3600, 0);
  });

  it("pays nothing for such a night before Offline progress", () => {
    const browser = new Browser();
    const session = browser.open();
    browser.wait(3600);
    session.beat();
    expect(session.state.time).toBe(0);
  });

  it("pays out for sleep as time away", () => {
    const browser = new Browser();
    browser.items.set(SAVE_KEY, saveWith(0, browser.wall, true));
    const session = browser.open();
    browser.wall += 3600 * 1000;
    session.beat();
    expect(session.state.stats.offlineSeconds).toBeCloseTo(3600);
  });
});

describe("replacing the game", () => {
  it("raises the generation, which is the key of App", () => {
    const session = new Browser().open();
    expect(session.game.importSave("nonsense")).not.toBeNull();
    expect(session.generation).toBe(0);
    expect(session.game.importSave(saveWith(5, 0))).toBeNull();
    expect(session.generation).toBe(1);
    expect(session.state.resources.code).toBe(5);
    session.game.hardReset();
    expect(session.generation).toBe(2);
  });
});

describe("importing a damaged save", () => {
  const damaged: [string, (state: Record<string, unknown>) => void][] = [
    ["a phase that does not exist", (state) => Object.assign(state, { phase: 7 })],
    ["a phase between two others", (state) => Object.assign(state, { phase: 1.5 })],
  ];
  for (const [name, damage] of damaged) {
    it(`refuses ${name} and keeps the game`, () => {
      const browser = new Browser();
      const session = browser.open();
      session.save();
      const before = browser.items.get(SAVE_KEY);
      const file = JSON.parse(saveWith(5, 0));
      damage(file.state);
      expect(session.game.importSave(JSON.stringify(file))).toContain("damaged");
      expect(session.generation).toBe(0);
      expect(browser.items.get(SAVE_KEY)).toBe(before);
    });
  }

  it("repairs a rival that is not there", () => {
    const browser = new Browser();
    const session = browser.open();
    const file = JSON.parse(saveWith(5, 0));
    Object.assign(file.state, { phase: 2, rivals: [null] });
    expect(session.game.importSave(JSON.stringify(file))).toBeNull();
    expect(session.state.resources.code).toBe(5);
    expect(session.state.rivals).not.toContain(null);
  });
});

describe("a save that will not load", () => {
  it("is kept and offered", () => {
    const browser = new Browser();
    browser.items.set(SAVE_KEY, "broken");
    const session = browser.open();
    expect(session.game.brokenSave()).toBe("broken");
    session.save();
    expect(browser.items.get(BROKEN_SAVE_KEY)).toBe("broken");
    expect(browser.saved().state.time).toBe(0);
    // Still offered on the next visit.
    expect(browser.open().game.brokenSave()).toBe("broken");
  });

  it("can be thrown away", () => {
    const browser = new Browser();
    browser.items.set(SAVE_KEY, "broken");
    const session = browser.open();
    session.game.discardBrokenSave();
    expect(session.game.brokenSave()).toBeNull();
    expect(session.game.problems()).toEqual([]);
    expect(browser.items.has(BROKEN_SAVE_KEY)).toBe(false);
    expect(browser.open().game.brokenSave()).toBeNull();
  });

  it("is not saved over when there is no copy", () => {
    const browser = new Browser();
    browser.items.set(SAVE_KEY, "broken");
    browser.fullFor = BROKEN_SAVE_KEY;
    const session = browser.open();
    session.save();
    expect(browser.items.get(SAVE_KEY)).toBe("broken");
    expect(session.game.problems()).toHaveLength(2);
    session.game.hardReset();
    expect(browser.saved().state.time).toBe(0);
    expect(session.game.problems()).toEqual([]);
  });
});

describe("two tabs", () => {
  it("hands the game to the newer tab without losing anything", () => {
    const browser = new Browser();
    const older = browser.open();
    older.state.resources.code = 42;
    const newer = browser.open();
    expect(newer.state.resources.code).toBe(0);
    browser.tell(older, OWNER_KEY);
    expect(older.stopped).toBe(true);
    browser.tell(newer, SAVE_KEY);
    expect(newer.state.resources.code).toBe(42);
    expect(newer.stopped).toBe(false);
  });

  it("never lets a tab that wakes up late save over the newer one", () => {
    const browser = new Browser();
    const older = browser.open();
    const newer = browser.open();
    newer.state.resources.code = 42;
    browser.wait(60);
    newer.save();
    browser.tell(older, OWNER_KEY);
    older.save();
    expect(older.stopped).toBe(true);
    expect(browser.saved().state.resources.code).toBe(42);
  });

  it("stops a tab that looks when it wakes up", () => {
    const browser = new Browser();
    const older = browser.open();
    older.checkOwner();
    expect(older.stopped).toBe(false);
    browser.open();
    older.checkOwner();
    expect(older.stopped).toBe(true);
  });

  it("stops a tab that saves before it hears the news", () => {
    const browser = new Browser();
    const older = browser.open();
    const newer = browser.open();
    newer.state.resources.code = 42;
    newer.save();
    older.save();
    expect(older.stopped).toBe(true);
    expect(browser.saved().state.resources.code).toBe(42);
  });
});
