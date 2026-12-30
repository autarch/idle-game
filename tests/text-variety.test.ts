import { describe, expect, it } from "vitest";
import { AD_CLICK_LINES } from "../src/sim/content/darkPatterns";
import { GAME_NAME_MAX } from "../src/sim/content/gameNames";
import { REVIEW_MAX_LENGTH } from "../src/sim/content/reviewParts";
import { REVIEWS_KEPT } from "../src/sim/content/reviews";
import { LOG_LINE_MAX } from "../src/sim/lines";
import type { GameState } from "../src/sim/state";
import { POLICIES } from "../tools/policies";
import { run } from "../tools/runner";
import { BOT_TIMEOUT } from "./helpers";
import { endsWell, problemsIn, repeats } from "./text-checks";

// What a player reads in a run, in the order it showed up. The pacing tests ask how fast the game
// goes, and this asks how much of it is new.

interface Read {
  time: number;
  text: string;
}

function readAlong() {
  const seen = new Set<string>();
  const read: Record<string, Read[]> = {};
  const note = (kind: string, id: number, time: number, text: string) => {
    if (!seen.has(`${kind} ${id}`)) {
      seen.add(`${kind} ${id}`);
      read[kind] = [...(read[kind] ?? []), { time, text }];
    }
  };
  const watch = (state: GameState) => {
    for (const { id, time, text, kind } of state.log) {
      note(kind === "story" ? "story" : "log", id, time, text);
    }
    for (const { id, time, text, author } of state.reviews) {
      note("review", id, time, text);
      note("author", id, time, author);
    }
    for (const { id, shippedAt, name } of state.games) {
      note("game", id, shippedAt, name);
    }
    for (const { id, time, name } of state.portfolio.recent) {
      note("release", id, time, name);
    }
    for (const { id, time, text } of state.headlines) {
      note("headline", id, time, text);
    }
    for (const { id, time, text } of state.notifications) {
      note("notification", id, time, text);
    }
    if (state.ad !== null) {
      note("ad", state.ad.id, state.ad.shownAt, state.ad.text);
    }
    for (const rival of state.rivals) {
      note("rival", rival.id, state.time, rival.name);
      if (rival.hit !== null) {
        note("rival hit", rival.id * 1e6 + Math.floor(rival.hit.until), state.time, rival.hit.name);
      }
    }
  };
  const texts = (kind: string, until = Infinity) =>
    (read[kind] ?? []).filter(({ time }) => time <= until).map(({ text }) => text);
  return { watch, texts };
}

const MINUTES = 100;

describe.each([1])("what an active player reads in 100 minutes, seed %i", (seed) => {
  const { watch, texts } = readAlong();
  const state = run({
    seed,
    policy: POLICIES.active.create(),
    maxSeconds: MINUTES * 60,
    watch,
  });

  it("gets far enough to see both phases", { timeout: BOT_TIMEOUT }, () => {
    expect(state.phase).toBe(2);
    expect(texts("review").length).toBeGreaterThan(300);
    expect(texts("game").length).toBeGreaterThan(25);
    expect(texts("release").length).toBeGreaterThan(100);
    expect(texts("log").length).toBeGreaterThan(400);
  });

  it("hardly ever reads the same review twice, and never while the first is on the screen", () => {
    // The old reviews: 158 in the first 40 minutes, and 79% of them had been read before.
    const early = repeats(texts("review", 40 * 60), REVIEWS_KEPT);
    expect(early.share).toBeLessThan(0.02);
    expect(early.close).toBe(0);
    const all = repeats(texts("review"), REVIEWS_KEPT);
    expect(all.share).toBeLessThan(0.03);
    expect(all.close).toBe(0);
  });

  it("reads reviews that are whole and short, by more than one kind of reviewer", () => {
    const reviews = texts("review");
    expect(reviews.flatMap(problemsIn)).toEqual([]);
    expect(reviews.filter((text) => !endsWell(text))).toEqual([]);
    expect(reviews.filter((text) => text.length > REVIEW_MAX_LENGTH)).toEqual([]);
    const authors = texts("author");
    expect(authors.flatMap(problemsIn)).toEqual([]);
    expect(new Set(authors).size).toBeGreaterThan(authors.length * 0.75);
  });

  it("never sees a name twice, and every name fits", () => {
    const names = [...texts("game"), ...texts("release"), ...texts("rival hit")];
    expect(names.flatMap(problemsIn)).toEqual([]);
    expect(names.filter((name) => name.length > GAME_NAME_MAX)).toEqual([]);
    expect(names.filter((name, index) => names.indexOf(name) !== index)).toEqual([]);
    expect(new Set(texts("rival")).size).toBe(texts("rival").length);
  });

  it("does not read a line of the log again within the next ten", () => {
    const log = texts("log");
    expect(repeats(log, 10).close).toBe(0);
    // The old log: 4 lines in the first 40 minutes came again within ten.
    // It was 12.5% of the lines before events, crates, and ad clicks got more to say, and it is 1%
    // now. What still comes again is about crunch, which this player turns on some 40 times. With
    // another seed that is 60 times and 6% of the lines, so the limit leaves room for that.
    // Since the log tells only some of the clicks on an ad, nothing comes again with this seed.
    expect(repeats(log, 10).share).toBeLessThan(0.03);
    // The clicks on an ad were the worst of it: up to 127 clicks and 60 ways to say so.
    const clicks = log.filter((line) => AD_CLICK_LINES.includes(line));
    expect(clicks.length).toBeGreaterThan(8);
    expect(clicks.length).toBeLessThan(AD_CLICK_LINES.length);
    expect(new Set(clicks).size).toBe(clicks.length);
    expect(repeats(texts("log", 40 * 60), 10).share).toBeLessThan(0.02);
    expect(log.flatMap(problemsIn)).toEqual([]);
    expect(log.filter((line) => line.length > LOG_LINE_MAX)).toEqual([]);
  });

  it("does not read the same headline, ad, or notification again soon", () => {
    for (const kind of ["headline", "ad", "notification"]) {
      const lines = texts(kind);
      expect(repeats(lines, 12).close).toBe(0);
      expect(lines.flatMap(problemsIn)).toEqual([]);
    }
    // The old headlines: a third of them had been read before, name of the game and all.
    expect(repeats(texts("headline"), 12).share).toBeLessThan(0.02);
    expect(texts("headline").length).toBeGreaterThan(50);
  });
});
