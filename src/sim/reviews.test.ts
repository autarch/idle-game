import { describe, expect, it } from "vitest";
import { BOT_TIMEOUT, phase2State, revealedState, shipOne } from "../../tests/helpers";
import { endsWell, problemsIn, repeats } from "../../tests/text-checks";
import { THEME_IDS } from "./content/ids";
import {
  FACT_CLAIMS,
  type FactId,
  LIFE_DETAILS,
  OPENINGS,
  PLAIN_CLAIMS,
  REVIEW_MAX_LENGTH,
  SIGN_OFFS,
  VOICES,
} from "./content/reviewParts";
import { REVIEW_TOPICS, REVIEWS_KEPT } from "./content/reviews";
import { derive } from "./derived";
import { reviewFacts, writeReview } from "./reviews";
import { createGame, type GameState } from "./state";

const STARS = [1, 2, 3, 4, 5];

// Writes reviews the way the system does, and keeps the last ones on the screen.
function reviewsOf(state: GameState, count: number, pick: (index: number) => number = () => 0) {
  const derived = derive(state);
  return Array.from({ length: count }, (_, index) => {
    const game = state.games[pick(index) % state.games.length];
    if (game === undefined) {
      throw new Error("no game to review");
    }
    const stars = STARS[index % STARS.length] ?? 3;
    const review = writeReview(state, game, stars, derived);
    state.reviews.push({ id: index, time: state.time, gameName: game.name, stars, ...review });
    state.reviews.splice(0, Math.max(0, state.reviews.length - REVIEWS_KEPT));
    return { ...review, stars };
  });
}

// A studio with a few games of different kinds, to give the reviews something to say.
function garage(seed = 1): GameState {
  const state = revealedState(seed);
  shipOne(state);
  for (const name of ["Idle Slugs", "Idle Slugs 2", "Overtime", "Soup Tycoon Remastered"]) {
    const id = state.games.length + 1;
    state.games.push(createGame({ id, name, shippedAt: state.time, size: 1, quality: 1 }));
  }
  state.stats.gamesShipped = state.games.length;
  return state;
}

// The same studio with every trick switched on and everyone angry.
function worstGarage(seed = 1): GameState {
  const state = garage(seed);
  state.greed = 100;
  state.crunch = true;
  state.resources.goodwill = -100;
  state.resources.bugs = 1e6;
  for (const flag of ["dailyBonus", "interstitialAds", "lootBoxes"] as const) {
    state.flags[flag] = true;
  }
  for (const game of state.games) {
    game.freshness = 0;
    game.updates = 3;
    game.shippedAt = -10_000;
  }
  return state;
}

function expectGoodReviews(reviews: readonly { author: string; text: string }[]): void {
  const texts = reviews.map(({ text }) => text);
  expect(texts.flatMap(problemsIn)).toEqual([]);
  expect(reviews.map(({ author }) => author).flatMap(problemsIn)).toEqual([]);
  expect(reviews.filter(({ author }) => author === "" || author.includes("#"))).toEqual([]);
  expect(texts.filter((text) => !endsWell(text))).toEqual([]);
  expect(texts.filter((text) => text.length > REVIEW_MAX_LENGTH)).toEqual([]);
}

// These write thousands of reviews, which is slow when every other test is running too.
describe("reviews", { timeout: BOT_TIMEOUT }, () => {
  it.each([
    ["a small studio", garage],
    ["a studio that does everything wrong", worstGarage],
  ])("reads right for %s, thousands of times", (_, make) => {
    const state = make(3);
    expectGoodReviews(reviewsOf(state, 2500, (index) => Math.floor(index / 7)));
  });

  it("reads right in phase 2, for every theme and as the world goes quiet", {
    timeout: BOT_TIMEOUT,
  }, () => {
    for (const share of [0, 0.1, 0.4, 0.9]) {
      const state = phase2State(4);
      state.owned.generator = share > 0.3 ? 1 : 0;
      state.stats.staffLaidOff = share > 0.3 ? 5 : 0;
      for (const flag of ["pushNotifications", "energy", "gemShop", "sleepMode"] as const) {
        state.flags[flag] = true;
      }
      state.games = THEME_IDS.map((theme, index) => ({
        ...createGame({ id: index + 1, name: "Sleepy Paws 2", shippedAt: 0, size: 1, quality: 1 }),
        theme,
      }));
      const derived = derive(state);
      const facts = reviewFacts(state, { ...state.games[0], theme: "cats" } as never, derived);
      expect(facts).toContain("massProduced");
      expect(facts).toContain("theme");
      expectGoodReviews(reviewsOf(state, 1000, (index) => index));
    }
  });

  it("hardly ever says the same thing twice", () => {
    const state = garage(5);
    const texts = reviewsOf(state, 600, (index) => Math.floor(index / 5)).map(({ text }) => text);
    const { share, close } = repeats(texts, REVIEWS_KEPT);
    expect(close).toBe(0);
    expect(share).toBeLessThan(0.03);
    // No review in a row starts the same way either.
    const starts = texts.map((text) => text.split(". ")[0]);
    expect(starts.filter((start, index) => start === starts[index - 1])).toEqual([]);
  });

  it("is never the same as a review that is on the screen, even with little to say", () => {
    // One game with no subject and only five-star reviews is the smallest pool there is.
    const state = revealedState(6);
    state.games.push(createGame({ id: 1, name: "Overtime", shippedAt: 0, size: 1, quality: 1 }));
    const derived = derive(state);
    const texts: string[] = [];
    for (let index = 0; index < 1500; index++) {
      const review = writeReview(state, state.games[0] as never, 5, derived);
      expect(texts.slice(-REVIEWS_KEPT)).not.toContain(review.text);
      texts.push(review.text);
      state.reviews.push({ id: index, time: 0, gameName: "Overtime", stars: 5, ...review });
      state.reviews.splice(0, Math.max(0, state.reviews.length - REVIEWS_KEPT));
    }
    expect(new Set(texts).size).toBeGreaterThan(450);
  });

  it("knows what is true of the game and the studio", () => {
    const calm = garage(7);
    const facts = (state: GameState, name: string) => {
      const game = state.games.find((each) => each.name === name);
      return reviewFacts(state, game as never, derive(state));
    };
    expect(facts(calm, "Idle Slugs")).toContain("subject");
    expect(facts(calm, "Overtime")).not.toContain("subject");
    expect(facts(calm, "Idle Slugs 2")).toContain("sequel");
    expect(facts(calm, "Idle Slugs")).not.toContain("sequel");
    expect(facts(calm, "Soup Tycoon Remastered")).not.toContain("remake");
    expect(facts(calm, "Idle Slugs")).toEqual(expect.arrayContaining(["oneDeveloper", "fresh"]));
    for (const fact of ["greedy", "buggy", "stale", "crunch", "ads", "loot", "hated"] as const) {
      expect(facts(calm, "Idle Slugs")).not.toContain(fact);
    }
    const worst = worstGarage(7);
    expect(facts(worst, "Idle Slugs")).toEqual(
      expect.arrayContaining<FactId>([
        "greedy",
        "buggy",
        "stale",
        "old",
        "updated",
        "crunch",
        "dailyBonus",
        "ads",
        "loot",
        "hated",
      ]),
    );
  });

  it("talks about the game: its subject, its sequels, and the tricks that are on", () => {
    const share = (state: GameState, name: string, pattern: RegExp) => {
      const index = state.games.findIndex((game) => game.name === name);
      const texts = reviewsOf(state, 600, () => index).map(({ text }) => text);
      return texts.filter((text) => pattern.test(text)).length / texts.length;
    };
    expect(share(garage(8), "Idle Slugs", /slugs/)).toBeGreaterThan(0.05);
    expect(share(garage(8), "Overtime", /slugs/)).toBe(0);
    expect(share(garage(8), "Idle Slugs 2", /first one|sequel|last one|again/i)).toBeGreaterThan(
      0.03,
    );
    const tricks = /\bads?\b|crate|bonus|spoon/i;
    expect(share(worstGarage(8), "Overtime", tricks)).toBeGreaterThan(
      share(garage(8), "Overtime", tricks) + 0.1,
    );
  });

  it("gives each voice its own names", () => {
    const state = garage(9);
    const byLine = new Map<string, RegExp>();
    for (const voice of Object.values(VOICES)) {
      const names = voice.authors.map((name) => name.replace(/[.*+?^$()[\]\\]/g, "\\$&"));
      const pattern = new RegExp(`^(${names.join("|").replace(/#/g, "\\d")})$`);
      for (const line of Object.values(voice.lines).flat()) {
        byLine.set(line, pattern);
      }
    }
    const reviews = reviewsOf(state, 3000, (index) => index);
    const voiced = reviews.filter(({ text }) => byLine.has(text));
    expect(voiced.length).toBeGreaterThan(250);
    for (const { text, author } of voiced) {
      expect(author).toMatch(byLine.get(text) as RegExp);
    }
  });

  it("has a great many reviews to give", () => {
    // What can be built from parts for one game, counted the cheap way: claims times lives times
    // last words, for each number of stars. It leaves out the openings and the whole lines.
    const claims = (mood: "low" | "mid" | "high") =>
      PLAIN_CLAIMS[mood].length +
      Object.values(FACT_CLAIMS).reduce(
        (sum, byMood) => sum + ((byMood as Record<string, readonly string[]>)[mood]?.length ?? 0),
        0,
      );
    const space = STARS.reduce((sum, stars) => {
      const mood = stars >= 4 ? "high" : stars === 3 ? "mid" : "low";
      return sum + claims(mood) * (LIFE_DETAILS.length + 1) * ((SIGN_OFFS[stars]?.length ?? 0) + 1);
    }, 0);
    expect(space).toBeGreaterThan(100_000);
    expect(OPENINGS.length).toBeGreaterThan(20);
    expect(Object.values(REVIEW_TOPICS).flat().length).toBeGreaterThan(180);
  });
});
