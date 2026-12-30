import { describe, expect, it } from "vitest";
import { BOT_TIMEOUT } from "../../tests/helpers";
import { problemsIn } from "../../tests/text-checks";
import {
  BLOCKED_ALONE,
  BLOCKED_NAMES,
  CHASE_WITHIN_GAMES,
  FACTORY_STEPS,
  FOLLOW_UP_REST,
  FOLLOW_UPS_IN_A_ROW_MAX,
  GAME_NAME_MAX,
  NAME_SHAPES,
  SUBJECTS,
  THEME_WORDS,
} from "./content/gameNames";
import { THEME_IDS } from "./content/ids";
import { FINAL_DEPTH } from "./content/recursion";
import { RIVAL_STYLES } from "./content/rivals";
import { LAYER_FIRSTS, LAYER_LASTS } from "./content/stack";
import {
  coreOf,
  draftGameName,
  followsOneOf,
  followUpKind,
  layerGameName,
  nameAllowed,
  newGameName,
  newPersonName,
  newReleaseName,
  newReviewerName,
  newRivalHitName,
  newRivalName,
  newStudioName,
  subjectOf,
} from "./names";
import { createGame, createInitialState, type GameState } from "./state";

function take<T>(count: number, make: () => T): T[] {
  return Array.from({ length: count }, make);
}

function expectGoodNames(names: readonly string[]): void {
  expect(names.flatMap(problemsIn)).toEqual([]);
  expect(names.filter((name) => name.length > GAME_NAME_MAX)).toEqual([]);
  expect(names.filter((name) => !nameAllowed(name))).toEqual([]);
  expect(new Set(names).size).toBe(names.length);
}

// Ships a game with this name, the way the command does, without the rest of the command.
function ship(state: GameState, name: string, appeal = 1): void {
  const id = state.games.length + 1;
  state.games.push(createGame({ id, name, shippedAt: state.time, size: 1, quality: 1, appeal }));
}

describe("game names", { timeout: BOT_TIMEOUT }, () => {
  it("makes 2,000 names that are all different, fit, and read right", {
    timeout: BOT_TIMEOUT,
  }, () => {
    const state = createInitialState(11);
    expectGoodNames(
      take(2000, () => {
        const name = newGameName(state);
        ship(state, name);
        return name;
      }),
    );
  });

  it("does not lean on one shape", () => {
    const state = createInitialState(12);
    const drafts = take(2000, () => draftGameName(state));
    const counts = new Map<string, number>();
    for (const draft of drafts) {
      const group = draft?.group ?? "none";
      counts.set(group, (counts.get(group) ?? 0) + 1);
    }
    expect(counts.get("none") ?? 0).toBeLessThan(40);
    expect(counts.size).toBeGreaterThanOrEqual(Object.keys(NAME_SHAPES).length);
    expect(Math.max(...counts.values()) / drafts.length).toBeLessThan(0.15);
    // The old generator had one shape and 20,480 names.
    expect(new Set(drafts.map((draft) => draft?.name)).size).toBeGreaterThan(1850);
  });

  it("does not come back to a subject or a shape soon", () => {
    const state = createInitialState(13);
    const drafts = take(600, () => draftGameName(state)).flatMap((draft) => draft ?? []);
    // Names of one word, like "Overtime", are about nothing.
    const about = drafts.filter(({ subject }) => subject !== "");
    about.forEach((draft, index) => {
      const before = about.slice(Math.max(0, index - 25), index);
      expect(before.map(({ subject }) => subject)).not.toContain(draft.subject);
    });
    // Two names in a row are never from the same group of shapes.
    const twice = drafts.filter((draft, index) => draft.group === drafts[index - 1]?.group);
    expect(twice.length).toBeLessThan(drafts.length * 0.02);
  });

  it("knows what a name is about", () => {
    expect(subjectOf("Idle Slugs")).toEqual({ one: "Slug", many: "Slugs" });
    expect(subjectOf("Slug Tycoon 2")).toEqual({ one: "Slug", many: "Slugs" });
    expect(subjectOf("Overtime")).toBeUndefined();
    for (const name of take(200, () => newGameName(createInitialState(14)))) {
      const subject = subjectOf(name);
      expect(subject === undefined || name.includes(subject.one)).toBe(true);
    }
    // The first word of each entry is the form for one, and names are built from those two forms.
    expect(SUBJECTS.filter((entry) => entry.trim() === "")).toEqual([]);
  });

  it("makes sequels of the studio's own games, and only once there are some", () => {
    const state = createInitialState(15);
    const first = take(4, () => {
      const name = newGameName(state);
      ship(state, name);
      return name;
    });
    expect(first.filter((name) => followsOneOf(name, state.games) !== undefined)).toEqual([]);
    const later = take(400, () => {
      const name = newGameName(state);
      const follows = followsOneOf(name, state.games);
      ship(state, name);
      return follows;
    });
    const kinds = new Set(later);
    expect(kinds).toContain("sequel");
    expect(kinds).toContain("remake");
    expect(kinds).toContain("spinOff");
    const share = later.filter((kind) => kind !== undefined).length / later.length;
    expect(share).toBeGreaterThan(0.05);
    expect(share).toBeLessThan(0.3);
    expect(followUpKind("Idle Slugs 2")).toBe("sequel");
    expect(followUpKind("Idle Slugs")).toBeUndefined();
  });

  it("runs after a hit with more games about the same thing", () => {
    const count = (appeal: number) => {
      const state = createInitialState(16);
      ship(state, "Idle Slugs", appeal);
      return take(300, () => newGameName(state)).filter((name) => /Slug/.test(name)).length;
    };
    expect(count(100)).toBeGreaterThan(count(1) + 40);
  });

  it("gives one game only so many follow-ups before other games get a turn", () => {
    const state = createInitialState(17);
    for (let i = 0; i < 4; i++) {
      ship(state, newGameName(state));
    }
    // A hit so big that it would get nearly every sequel there is, going by its players alone.
    ship(state, "Idle Slugs");
    for (const game of state.games.slice(-1)) {
      game.peakPlayers = 1e9;
    }
    const lines: string[] = [];
    for (let i = 0; i < 400; i++) {
      const name = newGameName(state);
      if (followsOneOf(name, state.games) !== undefined) {
        lines.push(coreOf(name));
      }
      ship(state, name);
    }
    const ofTheHit = lines.filter((line) => line === "Idle Slugs").length;
    expect(ofTheHit).toBeGreaterThan(5);
    expect(ofTheHit).toBeLessThan(lines.length * 0.6);
    const turns = FOLLOW_UPS_IN_A_ROW_MAX + FOLLOW_UP_REST;
    lines.forEach((line, index) => {
      const lately = lines.slice(Math.max(0, index + 1 - turns), index + 1);
      expect(lately.filter((each) => each === line).length).toBeLessThanOrEqual(
        FOLLOW_UPS_IN_A_ROW_MAX,
      );
    });
  });

  it("stops running after a hit, also when the games that do so are hits as well", () => {
    const state = createInitialState(18);
    ship(state, "Idle Slugs", 100);
    const subjects = take(300, () => {
      const name = newGameName(state);
      ship(state, name, 100);
      return subjectOf(name)?.many;
    });
    // How many of the games up to each one, as far back as a run can reach, are about the same.
    const span = CHASE_WITHIN_GAMES + FOLLOW_UPS_IN_A_ROW_MAX + 1;
    const alike = subjects.map((subject, index) =>
      subject === undefined
        ? 0
        : subjects
            .slice(Math.max(0, index + 1 - span), index + 1)
            .filter((each) => each === subject).length,
    );
    // The hit and the games that ran after it. It still happens, and it stops there, but for the
    // odd game that is about the same thing by chance.
    const full = FOLLOW_UPS_IN_A_ROW_MAX + 1;
    expect(alike.filter((count) => count === full).length).toBeGreaterThan(10);
    expect(alike.filter((count) => count > full).length).toBeLessThan(subjects.length * 0.01);
  });

  it("never uses the name of a real game", () => {
    expect(BLOCKED_NAMES.filter((name) => name !== name.toLowerCase())).toEqual([]);
    expect(nameAllowed("Cookie Clicker Deluxe")).toBe(false);
    expect(nameAllowed("Idle Slugs")).toBe(true);
    expect(nameAllowed("x".repeat(GAME_NAME_MAX + 1))).toBe(false);
  });

  it.each([
    "Lunar Lander",
    "Lunar Lander 2",
    "Asteroids",
    "Asteroids 3",
    "Asteroids: Winter Edition",
    "Dungeon Boss",
    "Dungeon Rush 4",
    "Robot Factory",
    "Cat Cafe",
    "Stray",
    "Moss II",
  ])("refuses the real name %s", (name) => {
    expect(nameAllowed(name)).toBe(false);
  });

  it("allows a word that is a real name by itself inside a longer name", () => {
    expect(BLOCKED_ALONE.filter((name) => name !== name.toLowerCase())).toEqual([]);
    for (const name of ["Idle Moss", "Seventeen Asteroids", "Stray Llama"]) {
      expect(nameAllowed(name)).toBe(true);
    }
  });
});

describe("names in phase 2", { timeout: BOT_TIMEOUT }, () => {
  // The factory at each step, from batches by hand to games that write themselves.
  const factories = [0, ...FACTORY_STEPS.keys()].map((_, level) => {
    const state = createInitialState(20 + level);
    state.phase = 2;
    for (const id of FACTORY_STEPS.slice(0, level)) {
      state.owned[id] = 1;
    }
    return state;
  });

  it.each(THEME_IDS)("names games about %s at every step of the factory", (theme) => {
    for (const state of factories) {
      expectGoodNames(take(400, () => newReleaseName(state, theme)));
    }
  });

  it("uses the words of the theme", () => {
    for (const theme of THEME_IDS) {
      const words = THEME_WORDS[theme];
      const all = [words.label, ...words.subjects.flatMap((entry) => entry.split("/"))];
      const state = createInitialState(30);
      const names = take(300, () => newReleaseName(state, theme));
      const themed = names.filter((name) =>
        all.some((word) => name.toLowerCase().includes(word.toLowerCase().slice(0, 4))),
      );
      expect(themed.length / names.length).toBeGreaterThan(0.7);
    }
  });

  it("gets lazier as the factory speeds up", () => {
    const lazy = (state: GameState) =>
      take(600, () => newReleaseName(state, "dungeons")).filter((name) =>
        /\d{3}|_|TODO|Untitled|Game\b|final|copy|New /i.test(name),
      ).length;
    const counts = [factories[0], factories.at(-1)].map((state) =>
      lazy(structuredClone(state as GameState)),
    );
    expect(counts[1]).toBeGreaterThan((counts[0] ?? 0) * 3);
  });

  it("names the hits of every kind of rival", () => {
    const state = createInitialState(31);
    for (const style of Object.keys(RIVAL_STYLES)) {
      for (const theme of THEME_IDS) {
        expectGoodNames(take(100, () => newRivalHitName(state, { style, theme } as never)));
      }
    }
  });

  it("names rivals with words that no other rival has", () => {
    const state = createInitialState(32);
    const taken: string[] = [];
    for (let i = 0; i < 8; i++) {
      const name = newRivalName(state, taken);
      for (const word of name.split(" ")) {
        expect(taken.join(" ")).not.toContain(word);
      }
      taken.push(name);
    }
  });
});

describe("names in phase 3", { timeout: BOT_TIMEOUT }, () => {
  it("names the games of every layer, with fewer letters far down", () => {
    const state = createInitialState(40);
    const lengths = [2, FINAL_DEPTH].map((depth) => {
      const names = take(1500, () => layerGameName(state, depth));
      expect(names.flatMap(problemsIn)).toEqual([]);
      expect(names.filter((name) => name.length > GAME_NAME_MAX)).toEqual([]);
      expect(new Set(names).size).toBeGreaterThan(1300);
      return names.join("").length;
    });
    expect(lengths[1]).toBeLessThan(lengths[0] ?? 0);
  });

  it("names a studio for every layer", () => {
    const state = createInitialState(41);
    const taken: string[] = [];
    for (let depth = 2; depth <= FINAL_DEPTH; depth++) {
      taken.push(newStudioName(state, LAYER_FIRSTS, LAYER_LASTS, taken));
    }
    expect(new Set(taken.flatMap((name) => name.split(" "))).size).toBeGreaterThan(
      taken.length * 1.5,
    );
  });
});

describe("names of people", () => {
  it("never gives two members of staff the same name", () => {
    const state = createInitialState(50);
    const names = take(800, () => newPersonName(state));
    expect(new Set(names).size).toBe(names.length);
    expect(names.flatMap(problemsIn)).toEqual([]);
  });

  it("names reviewers in more than one way", () => {
    const state = createInitialState(51);
    const names = take(2000, () => newReviewerName(state));
    expect(names.flatMap(problemsIn)).toEqual([]);
    expect(names.filter((name) => name.includes("#"))).toEqual([]);
    expect(new Set(names).size).toBeGreaterThan(1500);
    // Handles, people who used their own name, and people who would not say.
    expect(names.filter((name) => /^[a-z_]+\d*$/.test(name)).length).toBeGreaterThan(800);
    expect(
      names.filter((name) => /^[A-Z]\w* [A-Z]\.$|^[A-Z]\. [A-Z]/.test(name)).length,
    ).toBeGreaterThan(150);
  });
});
