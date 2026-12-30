import { describe, expect, it } from "vitest";
import { BOT_TIMEOUT, revealedState, runFor, shipOne } from "../../tests/helpers";
import { applyCommand } from "./commands";
import { ACHIEVEMENTS } from "./content/achievements";
import { AD_CLOSE_DELAY_SECONDS, AD_LIFE_SECONDS, CRATES_MAX } from "./content/darkPatterns";
import { SCHEDULED_POSTS_ID } from "./content/ids";
import { REVIEW_TOPICS, REVIEWS_KEPT } from "./content/reviews";
import {
  CRUNCH_BUG_MULT,
  CRUNCH_CODE_MULT,
  CRUNCH_REST_SECONDS,
  CRUNCH_TIRE_SECONDS,
  FORUM_COOLDOWN_SECONDS,
  HYPE_PER_POST,
} from "./content/work";
import { derive } from "./derived";
import {
  averageRating,
  bugHarm,
  bugsMadeRate,
  codeRate,
  goodwillPlayersMult,
  goodwillTarget,
  greedEffects,
  ideaRate,
  incomeRate,
  payrollInfo,
  ratingParts,
  ratingTarget,
  studioRates,
  totalPlayers,
} from "./rates";
import { type GameState, staffCount } from "./state";
import { reviewTopics } from "./systems/reviews";
import { MAX_STEP, STEP, tick } from "./tick";

function studio(seed = 1): GameState {
  const state = revealedState(seed);
  Object.assign(state.owned, { autoCoder: 5, programmer: 5, designer: 2, marketer: 1, qa: 1 });
  state.resources.cash = 100_000;
  return state;
}

// A studio whose one game brings in this many times the salaries.
function earner(times: number): GameState {
  const state = shipOne(studio());
  const [game] = state.games;
  if (game === undefined) {
    throw new Error("There is no game.");
  }
  game.players = 1000;
  game.players *= (times * derive(state).salaryPerSecond) / incomeRate(state);
  return state;
}

describe("payroll", () => {
  it("pays salaries", () => {
    const state = studio();
    runFor(state, 10);
    expect(state.stats.salariesPaid).toBeCloseTo(derive(state).salaryPerSecond * 10);
    expect(state.resources.cash).toBeCloseTo(100_000 - state.stats.salariesPaid);
  });

  it("stops the staff when nothing comes in, but never goes below zero or stops the scripts", () => {
    const state = studio();
    state.resources.cash = 1;
    const before = codeRate(state);
    runFor(state, 10);
    expect(state.staffUnpaid).toBe(true);
    expect(state.resources.cash).toBe(0);
    expect(state.stats.unpaidSeconds).toBeGreaterThan(5);
    expect(codeRate(state)).toBeGreaterThan(0);
    expect(codeRate(state)).toBeLessThan(before);
    expect(staffCount(state)).toBe(9);
  });

  it("starts again by itself when there is cash", () => {
    const state = studio();
    state.staffUnpaid = true;
    state.staffPaidShare = 0;
    state.resources.cash = derive(state).salaryPerSecond + 1;
    tick(state, STEP);
    expect(state.staffUnpaid).toBe(false);
    expect(state.staffPaidShare).toBe(1);
  });

  it.each([STEP, MAX_STEP])(
    "never stops the staff while income covers the salaries, with steps of %s",
    (step) => {
      const state = earner(2);
      state.resources.cash = 0;
      runFor(state, 30, step);
      expect(state.stats.unpaidSeconds).toBe(0);
      expect(payrollInfo(state)).toMatchObject({ paidShare: 1, short: 0, playersNeeded: 0 });
    },
  );

  it.each([STEP, MAX_STEP])(
    "lets the staff do the share of the work that is paid for, with steps of %s",
    (step) => {
      const state = earner(0.5);
      const full = codeRate(state);
      state.resources.cash = 0;
      runFor(state, 30, step);
      const info = payrollInfo(state);
      expect(info.paidShare).toBeCloseTo(info.income / info.due, 1);
      expect(info.paidShare).toBeGreaterThan(0.3);
      expect(info.paidShare).toBeLessThan(0.7);
      expect(state.staffUnpaid).toBe(true);
      const scripts = derive(state).codePerSecond * derive(state).codeMult;
      expect(codeRate(state) - scripts).toBeCloseTo((full - scripts) * info.paidShare);
    },
  );

  it("says what is missing, in cash, players, and time", () => {
    const state = earner(0.5);
    state.resources.cash = 100;
    const info = payrollInfo(state);
    expect(info.short).toBeCloseTo(info.due - info.income);
    expect(info.secondsLeft).toBeCloseTo(100 / info.short);
    const each = info.income / totalPlayers(state);
    expect(info.playersNeeded).toBe(Math.ceil(info.short / each));
  });

  it("has no death spiral: a broke studio with games gets back to work", () => {
    const state = studio();
    for (let i = 0; i < 15; i++) {
      shipOne(state);
    }
    state.resources.cash = 0;
    runFor(state, 300);
    expect(state.stats.salariesPaid).toBeGreaterThan(0);
    expect(state.stats.cashEarned).toBeGreaterThan(0);
  });
});

describe("scheduled posts", () => {
  it("post by themselves, as often as the button can", () => {
    const [state, without] = [revealedState(), revealedState()];
    state.owned[SCHEDULED_POSTS_ID] = 1;
    for (const each of [state, without]) {
      runFor(each, FORUM_COOLDOWN_SECONDS / 2);
    }
    expect(without.resources.hype).toBe(0);
    expect(state.resources.hype).toBeGreaterThan(HYPE_PER_POST * 0.5);
    expect(state.forumReadyAt).toBeGreaterThan(state.time);
  });
});

describe("crunch", () => {
  it("makes code and bugs faster", () => {
    const state = studio();
    const [code, bugs] = [codeRate(state), bugsMadeRate(state)];
    state.crunch = true;
    expect(codeRate(state)).toBeCloseTo(code * CRUNCH_CODE_MULT);
    expect(bugsMadeRate(state)).toBeCloseTo(bugs * CRUNCH_BUG_MULT);
  });

  it("tires people out, and rest helps", () => {
    const state = studio();
    state.crunch = true;
    runFor(state, CRUNCH_TIRE_SECONDS + 1);
    expect(state.tiredness).toBe(1);
    state.crunch = false;
    runFor(state, CRUNCH_REST_SECONDS + 1);
    expect(state.tiredness).toBe(0);
  });

  it.each([STEP, MAX_STEP])(
    "makes tired staff quit, with steps of %s",
    { timeout: BOT_TIMEOUT },
    (step) => {
      const state = studio();
      state.crunch = true;
      runFor(state, 3600, step);
      expect(state.stats.staffQuit).toBeGreaterThan(3);
      expect(staffCount(state)).toBe(9 - state.stats.staffQuit);
    },
  );

  it("loses nobody without crunch", () => {
    const state = runFor(studio(), 3600, MAX_STEP);
    expect(state.stats.staffQuit).toBe(0);
  });
});

describe("work", () => {
  it("makes code, ideas, hype, and bugs", () => {
    const state = studio();
    const rates = studioRates(state);
    runFor(state, 1);
    expect(state.resources.code).toBeCloseTo(rates.code);
    expect(state.resources.ideas).toBeCloseTo(rates.ideas);
    expect(state.resources.hype).toBeGreaterThan(0);
    expect(state.resources.bugs).toBeGreaterThan(0);
  });

  it("lets QA win, without going below zero bugs", () => {
    const state = studio();
    state.owned.qa = 20;
    state.resources.bugs = 5;
    runFor(state, 10);
    expect(state.resources.bugs).toBe(0);
  });

  it("has no ideas before they show up", () => {
    const state = studio();
    delete state.milestones.ideasRevealed;
    expect(ideaRate(state)).toBe(0);
  });

  it("lets hype fade", () => {
    const state = revealedState();
    state.resources.hype = 100;
    runFor(state, 120);
    expect(state.resources.hype).toBeLessThan(40);
    expect(state.resources.hype).toBeGreaterThan(0);
  });
});

describe("games", () => {
  const playersWith = (change: (state: GameState) => void) => {
    const state = shipOne(revealedState());
    change(state);
    return totalPlayers(runFor(state, 60));
  };

  it("brings more players with hype and goodwill, and fewer with bugs", () => {
    const normal = playersWith(() => {});
    expect(playersWith((state) => (state.resources.hype = 100))).toBeGreaterThan(normal);
    expect(playersWith((state) => (state.resources.goodwill = 100))).toBeGreaterThan(normal);
    expect(playersWith((state) => (state.resources.bugs = 100))).toBeLessThan(normal);
  });

  it("brings players back with an update", () => {
    const state = runFor(shipOne(revealedState()), 200);
    const before = totalPlayers(state);
    state.resources.code = 1000;
    expect(applyCommand(state, { type: "updateGame", id: state.games[0]?.id ?? 0 })).toBe(true);
    runFor(state, 60);
    expect(totalPlayers(state)).toBeGreaterThan(before);
  });

  it("keeps ratings between 1 and 5", () => {
    const state = shipOne(revealedState());
    state.greed = 100;
    state.resources.bugs = 1e9;
    state.resources.goodwill = 0;
    expect(ratingTarget(ratingParts(state), { appeal: 0.85 })).toBe(1);
    runFor(state, 60);
    expect(averageRating(state)).toBeGreaterThanOrEqual(1);
    const parts = { base: 9, research: 0, greed: 0, bugs: 0, goodwill: 0 };
    expect(ratingTarget(parts, { appeal: 1 })).toBe(5);
  });

  it("takes some of the bugs along when a game is retired", () => {
    const state = shipOne(revealedState());
    state.resources.bugs = 50;
    runFor(state, 3600, MAX_STEP);
    expect(state.games[0]?.retired).toBe(true);
    expect(state.resources.bugs).toBe(0);
    expect(averageRating(state)).toBeNull();
  });
});

describe("greed", () => {
  it("trades players, stars, and goodwill for cash now", () => {
    const [low, high] = [greedEffects(10), greedEffects(90)];
    expect(high.cashMult).toBeGreaterThan(low.cashMult);
    expect(high.churnMult).toBeGreaterThan(low.churnMult);
    expect(high.stars).toBeLessThan(low.stars);
    expect(high.goodwill).toBeLessThan(low.goodwill);
  });

  it("hurts less with more tolerance, for the same cash", () => {
    const [plain, tolerant] = [greedEffects(60), greedEffects(60, 1.5)];
    expect(tolerant.cashMult).toBe(plain.cashMult);
    expect(tolerant.churnMult).toBeLessThan(plain.churnMult);
    expect(tolerant.stars).toBeGreaterThan(plain.stars);
  });

  it("pays more at once", () => {
    const state = runFor(shipOne(revealedState()), 60);
    const before = incomeRate(state);
    state.greed = 90;
    expect(incomeRate(state)).toBeGreaterThan(before);
  });
});

describe("goodwill", () => {
  const settled = (change: (state: GameState) => void) => {
    const state = shipOne(revealedState());
    change(state);
    runFor(state, 600);
    return state;
  };

  it("goes down with greed and dark patterns, and up with a pledge", {
    timeout: BOT_TIMEOUT,
  }, () => {
    const normal = settled(() => {}).resources.goodwill;
    expect(settled((state) => (state.greed = 90)).resources.goodwill).toBeLessThan(normal);
    expect(settled((state) => (state.owned.lootBoxes = 1)).resources.goodwill).toBeLessThan(normal);
    const fair = settled((state) => (state.owned.fairPlayPledge = 1));
    expect(fair.resources.goodwill).toBeGreaterThan(normal);
    expect(fair.stats.highestGoodwill).toBeGreaterThanOrEqual(fair.resources.goodwill);
  });

  it("is never fatal", () => {
    const hated = settled((state) => {
      state.greed = 100;
      Object.assign(state.owned, { dailyBonus: 1, interstitialAds: 1, lootBoxes: 1 });
    });
    expect(goodwillTarget(hated)).toBe(0);
    expect(goodwillPlayersMult(hated)).toBeGreaterThan(0.5);
    expect(hated.stats.cashEarned).toBeGreaterThan(0);
    expect(hated.stats.mostGreed).toBe(100);
  });
});

describe("bug harm", () => {
  it("is small for a few bugs and close to 1 for a lot of them", () => {
    const state = shipOne(revealedState());
    expect(bugHarm(state)).toBe(0);
    state.resources.bugs = 3;
    expect(bugHarm(state)).toBeLessThan(0.1);
    state.resources.bugs = 1000;
    expect(bugHarm(state)).toBeGreaterThan(0.95);
  });
});

describe("reviews", () => {
  it("come in, mostly near the rating, and do not pile up forever", () => {
    const state = shipOne(revealedState());
    for (let i = 0; i < 30; i++) {
      runFor(shipOne(state), 60, MAX_STEP);
    }
    expect(state.stats.reviews).toBeGreaterThan(REVIEWS_KEPT);
    expect(state.reviews).toHaveLength(REVIEWS_KEPT);
    for (const { stars, text, author } of state.reviews) {
      expect([1, 2, 3, 4, 5]).toContain(stars);
      expect(text).not.toBe("");
      expect(author).not.toBe("");
    }
  });

  it("complain about what is really wrong", () => {
    const state = shipOne(revealedState());
    const game = state.games[0];
    if (game === undefined) {
      throw new Error("There is no game.");
    }
    const topics = (stars: number) => reviewTopics(state, game, stars, derive(state));
    expect(topics(1)).toEqual(["bad"]);
    expect(topics(5)).toEqual(["good"]);
    state.greed = 100;
    state.resources.bugs = 1000;
    state.resources.goodwill = 0;
    state.flags.lootBoxes = true;
    expect(topics(1)).toEqual(expect.arrayContaining(["greedy", "buggy", "loot", "hated"]));
    for (const topic of topics(1)) {
      expect(REVIEW_TOPICS[topic].length).toBeGreaterThan(3);
    }
  });
});

describe("dark patterns", () => {
  it("shows one ad at a time for the player's own games, and ads leave by themselves", () => {
    const state = shipOne(revealedState());
    state.flags.interstitialAds = true;
    for (let i = 0; i < 6000 && state.ad === null; i++) {
      tick(state, STEP);
    }
    const ad = state.ad;
    expect(ad?.gameName).toBe(state.games[0]?.name);
    expect(ad?.closableAt).toBeCloseTo((ad?.shownAt ?? 0) + AD_CLOSE_DELAY_SECONDS);
    expect(ad?.text).not.toContain("{");
    runFor(state, AD_LIFE_SECONDS + 1);
    expect(state.ad?.id).not.toBe(ad?.id);
  });

  it("hands out crates up to a limit", () => {
    const state = revealedState();
    state.flags.lootBoxes = true;
    runFor(state, 3600, MAX_STEP);
    expect(state.loot.crates).toBe(CRATES_MAX);
  });

  it("does nothing at all to a player who never researched them", () => {
    const state = runFor(shipOne(revealedState()), 3600, MAX_STEP);
    expect(state).toMatchObject({ ad: null, loot: { crates: 0 }, stats: { adsSeen: 0 } });
  });
});

describe("achievements", () => {
  it("are tracked from the start, but only talked about after the research", () => {
    const state = shipOne(revealedState());
    tick(state, STEP);
    expect(state.achievements.helloWorld).toBeCloseTo(STEP);
    expect(state.log.some(({ kind }) => kind === "achievement")).toBe(false);

    state.flags.achievements = true;
    state.stats.clicks = 1000;
    tick(state, STEP);
    expect(state.log.filter(({ kind }) => kind === "achievement")).toHaveLength(1);
  });

  it("have ids that are used once", () => {
    expect(new Set(ACHIEVEMENTS.map(({ id }) => id)).size).toBe(ACHIEVEMENTS.length);
  });
});
