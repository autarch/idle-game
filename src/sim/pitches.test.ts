import { describe, expect, it } from "vitest";
import { BOT_TIMEOUT, phase2State, phase3State, runFor } from "../../tests/helpers";
import { applyCommand, type Command, canApply } from "./commands";
import { GREED_REFERENCE } from "./content/greed";
import { PITCH_KIND_IDS, type PitchKindId, THEME_IDS } from "./content/ids";
import { OFFLINE_FACTORY_SECONDS, OFFLINE_MAX_SECONDS } from "./content/offline";
import {
  NEW_GENRE_THEMES,
  PITCH_AUTO_STRENGTH,
  PITCH_AUTO_WAIT_SECONDS,
  PITCH_OPTIONS,
  PITCH_SECONDS,
  PITCHES,
  POLISH_BUG_SHARE,
  POLISH_GRUDGE,
  SEQUEL_FLOOD,
  TIE_IN_GRUDGE,
} from "./content/pitches";
import { fitsTheme, themeSubjects, themesNamed } from "./names";
import { applyOffline } from "./offline";
import {
  drawPitch,
  newGenreThemes,
  pitchEffects,
  pitchInfo,
  pitchPull,
  pitchRedrawCost,
  pitchSpeed,
  takePitch,
} from "./pitches";
import { designCoverage, secondsOfIncome, settledPlayers, themeAppeal } from "./platform";
import { codeRate, ideaRate } from "./rates";
import { nextRandom } from "./rng";
import { deserialize, serialize } from "./save";
import type { GameState, PitchOption } from "./state";
import { MAX_STEP, STEP, tick } from "./tick";

// A studio in phase 2 where the factory runs and designers do design work.
function studio(designers = 20): GameState {
  const state = phase2State();
  state.owned.buildServer = 1;
  state.owned.designer = designers;
  state.owned.programmer = 20;
  state.resources.cash = 1e9;
  return state;
}

function waitForPitch(state: GameState, step = STEP): number {
  const start = state.time;
  for (let i = 0; i < 100_000 && state.pitch.offer === null; i++) {
    tick(state, step);
  }
  return state.time - start;
}

const option = (kind: PitchKindId, theme: PitchOption["theme"] = null): PitchOption => ({
  kind,
  theme,
  title: "A",
  text: "B",
});

// Puts one idea of each given kind on the table.
function offer(state: GameState, ...options: PitchOption[]): GameState {
  state.pitch.offer = { options, at: state.time, redrawn: false };
  state.pitch.progress = 1;
  return state;
}

describe("pitches", () => {
  it("come from designers, once the factory runs and design work is on the screen", () => {
    const state = studio();
    expect(pitchSpeed(state)).toBeGreaterThan(0);
    expect(pitchInfo(state).open).toBe(true);

    const noFactory = studio();
    noFactory.owned.buildServer = 0;
    expect(pitchSpeed(noFactory)).toBe(0);

    const early = studio();
    delete early.milestones.designRevealed;
    expect(pitchSpeed(early)).toBe(0);

    const nobody = studio(0);
    expect(pitchSpeed(nobody)).toBe(0);
    expect(pitchInfo(nobody).secondsLeft).toBe(Infinity);
  });

  it("come faster with more designers, with less from each one more", () => {
    const few = studio(5);
    const some = studio(20);
    const many = studio(80);
    expect(designCoverage(some)).toBeGreaterThan(designCoverage(few));
    expect(pitchSpeed(some)).toBeGreaterThan(pitchSpeed(few));
    expect(pitchSpeed(many)).toBeGreaterThanOrEqual(pitchSpeed(some));
    expect(pitchSpeed(many)).toBeLessThan(2 * pitchSpeed(few) + 1);
  });

  it.each([STEP, MAX_STEP])("put three different ideas on the table, with a step of %f", (step) => {
    const state = studio();
    const waited = waitForPitch(state, step);
    // The first one is quick, so that the player meets pitches soon.
    expect(waited).toBeGreaterThan(10);
    expect(waited).toBeLessThan(PITCH_SECONDS * 2);
    const { options } = pitchInfo(state);
    expect(options).toHaveLength(PITCH_OPTIONS);
    expect(new Set(options.map(({ kind }) => kind)).size).toBe(PITCH_OPTIONS);
    for (const each of options) {
      expect(each.title.length).toBeGreaterThan(0);
      expect(each.text.length).toBeGreaterThan(0);
      expect(each.title).not.toContain("{");
      expect(each.text).not.toContain("{");
      expect(each.effects.length).toBeGreaterThan(0);
    }
    expect(state.milestones.pitchesRevealed).toBeDefined();
  });

  it("wait for an answer for as long as it takes, also while nobody is there", () => {
    const state = studio();
    waitForPitch(state);
    const waiting = structuredClone(state.pitch.offer);
    for (let i = 0; i < 3600; i++) {
      tick(state, MAX_STEP, i % 2 === 0 ? "nobody" : "staff");
    }
    expect(state.pitch.offer).toEqual(waiting);
    expect(state.pitch.progress).toBe(1);
    expect(pitchInfo(state).secondsLeft).toBe(0);
    // And the designers only start on the next one after the answer.
    expect(applyCommand(state, { type: "answerPitch", index: 0 })).toBe(true);
    expect(state.pitch.offer).toBeNull();
    expect(state.pitch.progress).toBe(0);
    expect(state.stats.pitchesTaken).toBe(1);
    expect(waitForPitch(state)).toBeGreaterThan(PITCH_SECONDS / 2);
  });

  it("refuses an answer that is not on the table", () => {
    const state = studio();
    expect(canApply(state, { type: "answerPitch", index: 0 })).toBe(false);
    waitForPitch(state);
    for (const index of [-1, 3, 0.5, Number.NaN]) {
      expect(canApply(state, { type: "answerPitch", index })).toBe(false);
    }
    expect(canApply(state, { type: "answerPitch", index: 2 })).toBe(true);
  });

  it("a sequel goes to the biggest theme and crowds it", () => {
    const state = studio();
    state.portfolio.themes.robots.players = 1e6;
    const drawn = Array.from({ length: 20 }, () => drawPitch(state).options).flat();
    const sequels = drawn.filter(({ kind }) => kind === "sequel");
    expect(sequels.length).toBeGreaterThan(0);
    expect(sequels.every(({ theme }) => theme === "robots")).toBe(true);

    const { stock, flood } = state.portfolio.themes.robots;
    offer(state, option("sequel", "robots"));
    const [added] = pitchEffects(state, option("sequel", "robots"));
    applyCommand(state, { type: "answerPitch", index: 0 });
    expect(added?.amount).toBeGreaterThan(0);
    expect(state.portfolio.themes.robots.stock).toBeCloseTo(stock + (added?.amount ?? 0));
    expect(state.portfolio.themes.robots.flood).toBeCloseTo(Math.min(1, flood + SEQUEL_FLOOD));
  });

  it("a new genre is in one of the themes where the studio has the fewest games", () => {
    const state = studio();
    THEME_IDS.forEach((id, index) => {
      state.portfolio.themes[id].stock = 100 * (THEME_IDS.length - index);
    });
    const fewest = THEME_IDS.slice(-NEW_GENRE_THEMES);
    expect(newGenreThemes(state)).toEqual(fewest);
    const drawn = Array.from({ length: 40 }, () => drawPitch(state).options).flat();
    const themes = drawn.filter(({ kind }) => kind === "newGenre").map(({ theme }) => theme);
    expect(themes.length).toBeGreaterThan(0);
    expect(new Set(themes)).toEqual(new Set(fewest));
    // Themes with the same number of games all count, so the order of the ids picks none.
    for (const id of THEME_IDS) {
      state.portfolio.themes[id].stock = id === "cats" ? 5 : 0;
    }
    expect(newGenreThemes(state)).toEqual(THEME_IDS.filter((id) => id !== "cats"));
    // What it is worth depends on the theme, and the card says how much.
    const info = pitchInfo(offer(state, option("newGenre", "swamps")));
    expect(info.options[0]?.appeal).toBeCloseTo(themeAppeal(state, "swamps"));
  });

  it("a card says how many players its games would bring", () => {
    const state = studio();
    for (const id of THEME_IDS) {
      state.portfolio.themes[id].stock = 1000;
    }
    const before = settledPlayers(state);
    const [games, crowd] = pitchEffects(state, option("sequel", "robots"));
    expect(games?.players).toBeGreaterThan(0);
    expect(crowd?.players).toBeNull();
    // It is what the players of the theme head for once the games are there, and once the theme
    // is as crowded as the sequel makes it.
    state.portfolio.themes.robots.stock += games?.amount ?? 0;
    state.portfolio.themes.robots.flood += crowd?.amount ?? 0;
    const after = settledPlayers(state);
    const more = THEME_IDS.reduce((sum, id) => sum + after[id] - before[id], 0);
    expect(games?.players).toBeCloseTo(more);
    expect(after.robots - before.robots).toBeGreaterThan(0);
    for (const kind of ["polish", "tieIn", "survey"] as const) {
      expect(pitchEffects(state, option(kind)).every(({ players }) => players === null)).toBe(true);
    }
  });

  it("a polish pass promises only the goodwill that it can win back", () => {
    const state = studio();
    const grudge = (held: number) => {
      state.grudge = held;
      return pitchEffects(state, option("polish")).find(({ what }) => what === "grudge")?.amount;
    };
    expect(grudge(10)).toBe(POLISH_GRUDGE);
    expect(grudge(2)).toBe(-2);
    expect(grudge(0)).toBeCloseTo(0);
  });

  it("a sequel counts the crowding it adds in the players it promises", () => {
    const state = studio();
    for (const id of THEME_IDS) {
      state.portfolio.themes[id].players = 1e5;
      state.portfolio.themes[id].stock = 1e4;
    }
    const players = (kind: PitchKindId) =>
      pitchEffects(state, option(kind, "cats")).find(({ what }) => what === "stock")?.players ?? 0;
    const stock = (kind: PitchKindId) =>
      pitchEffects(state, option(kind, "cats")).find(({ what }) => what === "stock")?.amount ?? 0;
    // The same games without the crowding would bring more. A new genre adds no crowding.
    const each = players("newGenre") / stock("newGenre");
    expect(players("sequel") / stock("sequel")).toBeLessThan(each);
    // What the card says is what the studio heads for once the idea is taken.
    const before = settledPlayers(state);
    const promised = players("sequel");
    offer(state, option("sequel", "cats"));
    applyCommand(state, { type: "answerPitch", index: 0 });
    const after = settledPlayers(state);
    const gained = THEME_IDS.reduce((sum, id) => sum + after[id] - before[id], 0);
    expect(gained).toBeCloseTo(promised, 3);
  });

  it("a polish pass takes out bugs, a tie-in pays and costs goodwill, a survey gives data", () => {
    const state = studio();
    state.owned.analytics = 1;
    state.resources.bugs = 1000;
    state.grudge = 10;
    for (const id of THEME_IDS) {
      state.portfolio.themes[id].players = 1e5;
    }
    offer(state, option("polish"));
    applyCommand(state, { type: "answerPitch", index: 0 });
    expect(state.resources.bugs).toBeCloseTo(1000 * (1 - POLISH_BUG_SHARE));
    expect(state.grudge).toBeLessThan(10);

    const { cash } = state.resources;
    const { grudge } = state;
    const pay = pitchEffects(state, option("tieIn"))[0]?.amount ?? 0;
    expect(pay).toBe(secondsOfIncome(state, 240));
    expect(pay).toBeGreaterThan(0);
    offer(state, option("tieIn"));
    applyCommand(state, { type: "answerPitch", index: 0 });
    expect(state.resources.cash).toBeCloseTo(cash + pay);
    expect(state.grudge).toBeCloseTo(grudge + TIE_IN_GRUDGE);

    const { data } = state.resources;
    const gain = pitchEffects(state, option("survey"))[0]?.amount ?? 0;
    expect(gain).toBeGreaterThan(0);
    offer(state, option("survey"));
    applyCommand(state, { type: "answerPitch", index: 0 });
    expect(state.resources.data).toBeCloseTo(data + gain);
  });

  it("other ideas cost ideas, once for each pitch", () => {
    const state = studio();
    waitForPitch(state);
    const cost = pitchRedrawCost(state);
    expect(cost).toBeGreaterThan(0);
    state.resources.ideas = cost - 1;
    expect(canApply(state, { type: "redrawPitch" })).toBe(false);
    expect(pitchInfo(state).canRedraw).toBe(false);
    state.resources.ideas = cost;
    expect(pitchInfo(state).canRedraw).toBe(true);
    const before = structuredClone(state.pitch.offer);
    expect(applyCommand(state, { type: "redrawPitch" })).toBe(true);
    expect(state.resources.ideas).toBeCloseTo(0);
    expect(state.pitch.offer?.options).toHaveLength(PITCH_OPTIONS);
    expect(state.pitch.offer).not.toEqual(before);
    expect(state.pitch.offer?.redrawn).toBe(true);
    expect(pitchInfo(state).redrawn).toBe(true);
    state.resources.ideas = 1e9;
    expect(canApply(state, { type: "redrawPitch" })).toBe(false);
  });

  it("the Generator gets less out of an idea, and all of what is bad about it", () => {
    const state = offer(studio(), option("tieIn"));
    for (const id of THEME_IDS) {
      state.portfolio.themes[id].players = 1e5;
    }
    const pay = pitchEffects(state, option("tieIn"))[0]?.amount ?? 0;
    const { cash } = state.resources;
    const { grudge } = state;
    expect(pay).toBeGreaterThan(0);
    takePitch(state, 0, PITCH_AUTO_STRENGTH);
    expect(state.pitch.offer).toBeNull();
    expect(state.pitch.progress).toBe(0);
    expect(state.stats.pitchesAuto).toBe(1);
    expect(state.stats.pitchesTaken).toBe(0);
    expect(state.resources.cash).toBeCloseTo(cash + pay * PITCH_AUTO_STRENGTH);
    expect(state.grudge).toBeCloseTo(grudge + TIE_IN_GRUDGE);
  });

  it.each([STEP, MAX_STEP])(
    "the Generator answers after its wait and not before, with a step of %f",
    (step) => {
      const byHand = offer(studio(), option("polish"));
      const byMachine = structuredClone(byHand);
      byMachine.owned.generatorDesign = 1;
      expect(pitchInfo(byHand).autoIn).toBeNull();
      expect(pitchInfo(byMachine).autoIn).toBe(PITCH_AUTO_WAIT_SECONDS);

      runFor(byHand, PITCH_AUTO_WAIT_SECONDS - 2, step);
      runFor(byMachine, PITCH_AUTO_WAIT_SECONDS - 2, step);
      expect(byMachine.pitch.offer).not.toBeNull();
      expect(pitchInfo(byMachine).autoIn).toBeCloseTo(2);
      runFor(byHand, 4, step);
      runFor(byMachine, 4, step);
      expect(byMachine.pitch.offer).toBeNull();
      expect(byMachine.stats.pitchesAuto).toBe(1);
      expect(byMachine.pitch.waited).toBe(0);
      // Without the research the pitch only waits.
      expect(byHand.pitch.offer).not.toBeNull();
      expect(byHand.stats.pitchesAuto).toBe(0);
    },
  );

  // The player always sees the whole countdown before the Generator takes a pitch from them.
  it("a pitch that was on the table when the Generator learned design gets the whole wait", () => {
    const state = offer(studio(), option("polish"), option("survey"));
    runFor(state, 3 * PITCH_AUTO_WAIT_SECONDS);
    expect(state.pitch.offer).not.toBeNull();
    state.owned.generatorDesign = 1;
    expect(pitchInfo(state).autoIn).toBe(PITCH_AUTO_WAIT_SECONDS);
    tick(state, STEP);
    expect(state.pitch.offer).not.toBeNull();
    expect(state.stats.pitchesAuto).toBe(0);
    expect(pitchInfo(state).autoIn).toBeCloseTo(PITCH_AUTO_WAIT_SECONDS - STEP);
    runFor(state, PITCH_AUTO_WAIT_SECONDS - 2);
    expect(state.pitch.offer).not.toBeNull();
    runFor(state, 4);
    expect(state.stats.pitchesAuto).toBe(1);
  });

  it("switching the Generator back on starts its wait again", () => {
    const state = offer(studio(), option("polish"), option("survey"));
    state.owned.generatorDesign = 1;
    runFor(state, PITCH_AUTO_WAIT_SECONDS / 2);
    expect(pitchInfo(state).autoIn).toBeCloseTo(PITCH_AUTO_WAIT_SECONDS / 2);
    expect(applyCommand(state, { type: "setPitchAuto", on: false })).toBe(true);
    runFor(state, 3 * PITCH_AUTO_WAIT_SECONDS);
    expect(state.pitch.offer).not.toBeNull();
    expect(applyCommand(state, { type: "setPitchAuto", on: true })).toBe(true);
    expect(pitchInfo(state).autoIn).toBe(PITCH_AUTO_WAIT_SECONDS);
    tick(state, STEP);
    expect(state.pitch.offer).not.toBeNull();
    runFor(state, PITCH_AUTO_WAIT_SECONDS - 2);
    expect(state.stats.pitchesAuto).toBe(0);
    runFor(state, 4);
    expect(state.stats.pitchesAuto).toBe(1);
    // Other ideas also get the whole wait.
    state.resources.ideas = 1e9;
    offer(state, option("polish"), option("survey"));
    runFor(state, PITCH_AUTO_WAIT_SECONDS / 2);
    expect(applyCommand(state, { type: "redrawPitch" })).toBe(true);
    expect(pitchInfo(state).autoIn).toBe(PITCH_AUTO_WAIT_SECONDS);
  });

  it("the Generator leaves the pitch alone when the player says so", () => {
    const state = offer(studio(), option("polish"));
    expect(canApply(state, { type: "setPitchAuto", on: false })).toBe(false);
    state.owned.generatorDesign = 1;
    expect(pitchInfo(state).auto).toBe(true);
    expect(applyCommand(state, { type: "setPitchAuto", on: false })).toBe(true);
    expect(pitchInfo(state).auto).toBe(false);
    expect(pitchInfo(state).autoIn).toBeNull();
    for (let i = 0; i < 3 * PITCH_AUTO_WAIT_SECONDS; i++) {
      tick(state, MAX_STEP);
    }
    expect(state.pitch.offer).not.toBeNull();
  });

  it("the designers and the Generator keep the hours of the studio", () => {
    // In a hidden tab the studio works, so the Generator answers.
    const hidden = offer(studio(), option("polish"));
    hidden.owned.generatorDesign = 1;
    runFor(hidden, PITCH_AUTO_WAIT_SECONDS + 2, MAX_STEP, "staff");
    expect(hidden.stats.pitchesAuto).toBe(1);

    // When everyone has gone home, nobody pitches and nobody answers.
    const empty = offer(studio(), option("polish"));
    empty.owned.generatorDesign = 1;
    runFor(empty, PITCH_AUTO_WAIT_SECONDS / 2, MAX_STEP, "staff");
    expect(empty.pitch.waited).toBeGreaterThan(0);
    runFor(empty, 20 * PITCH_AUTO_WAIT_SECONDS, MAX_STEP, "nobody");
    expect(empty.stats.pitchesAuto).toBe(0);
    expect(empty.pitch.offer).not.toBeNull();
    // And a player who comes back gets the whole wait.
    expect(pitchInfo(empty).autoIn).toBe(PITCH_AUTO_WAIT_SECONDS);

    const thinking = studio();
    thinking.pitch.progress = 0.5;
    runFor(thinking, 10 * PITCH_SECONDS, MAX_STEP, "nobody");
    expect(thinking.pitch.progress).toBe(0.5);
    expect(thinking.pitch.offer).toBeNull();
  });

  // It plays some hours, so it gets the time that a bot gets.
  it("time away is never better than being there", { timeout: BOT_TIMEOUT }, () => {
    const start = studio();
    start.owned.generatorDesign = 1;
    start.owned.analytics = 1;
    start.flags.offlineProgress = true;
    runFor(start, 600, MAX_STEP);
    const taken = (state: GameState) => state.stats.pitchesAuto - start.stats.pitchesAuto;

    const away = structuredClone(start);
    applyOffline(away, OFFLINE_MAX_SECONDS);
    // The studio works for its hour and the Generator answers in that time. Then it stops.
    expect(taken(away)).toBeGreaterThan(0);
    expect(taken(away)).toBeLessThanOrEqual(
      Math.ceil(OFFLINE_FACTORY_SECONDS / PITCH_AUTO_WAIT_SECONDS),
    );
    const info = pitchInfo(away);
    expect(info.autoIn === null || info.autoIn === PITCH_AUTO_WAIT_SECONDS).toBe(true);

    // Somebody who sits in front of the page and does nothing gets as many answers in two hours,
    // or more, and each is worth the same. Somebody who picks gets all of each idea.
    const there = structuredClone(start);
    runFor(there, 2 * OFFLINE_FACTORY_SECONDS, MAX_STEP, "player");
    expect(taken(there)).toBeGreaterThanOrEqual(taken(away));

    // With the Generator told to keep out, time away answers nothing.
    const asked = structuredClone(start);
    asked.pitch.auto = false;
    applyOffline(asked, 2 * OFFLINE_FACTORY_SECONDS);
    expect(taken(asked)).toBe(0);
    expect(asked.stats.pitchesTaken).toBe(start.stats.pitchesTaken);
  });

  // An idea is worth what the card says whatever the player does in the instant before they take
  // it. A switch that made it worth more for that instant would be the way to play.
  describe("no switch changes an offer in an instant", () => {
    function table(): GameState {
      const state = studio();
      Object.assign(state.owned, {
        analytics: 1,
        autoUpdates: 1,
        productionBoard: 1,
        bugTracker: 1,
        liveOpsTeam: 1,
      });
      state.resources.bugs = 500;
      state.resources.ideas = 1e9;
      // Something to forgive, or a polish pass would promise no goodwill.
      state.grudge = 10;
      state.greed = GREED_REFERENCE - 20;
      THEME_IDS.forEach((id, index) => {
        state.portfolio.themes[id].players = 1e4 * (index + 1);
        state.portfolio.themes[id].stock = 1e3 * (index + 1);
        state.portfolio.themes[id].target = index < 2;
      });
      // Long enough for the studio to settle into its rates.
      runFor(state, 30);
      const robots = option("newGenre", "robots");
      const kinds = [option("sequel", "swamps"), robots, option("polish"), option("tieIn")];
      return offer(state, ...kinds, option("survey"));
    }

    // Not the players on a card. Those say what the games would bring as the studio is right
    // now, and greed does change how long people stay. The player gets the same games.
    const seen = (state: GameState) => {
      const { options, redrawCost, canRedraw } = pitchInfo(state);
      const effects = options.flatMap((each) =>
        each.effects.map(({ what, amount, theme }) => ({ what, amount, theme })),
      );
      return { effects, redrawCost, canRedraw };
    };

    const flicks: [string, Command[]][] = [
      ["crunch", [{ type: "setCrunch", on: true }]],
      ["the greed slider, up", [{ type: "setGreed", value: 100 }]],
      ["the greed slider, down", [{ type: "setGreed", value: 0 }]],
      ["the update share", [{ type: "setAutoUpdates", on: true, share: 50 }]],
      ["the hiring focus", [{ type: "setHiringFocus", focus: "designers" }]],
      [
        "the work sliders",
        [
          {
            type: "setAllocation",
            shares: { newGames: 10, liveOps: 30, engine: 30, bugFixing: 30 },
          },
        ],
      ],
      [
        "the theme targets",
        [
          ...THEME_IDS.map((id) => ({ type: "setThemeTarget", id, on: true }) as const),
          { type: "setThemeTarget", id: "cats", on: false },
          { type: "setThemeTarget", id: "space", on: false },
        ],
      ],
    ];

    it.each(flicks)("%s", (_name, commands) => {
      const state = table();
      const before = seen(state);
      expect(before.effects.every(({ amount }) => amount !== 0)).toBe(true);
      expect(before.redrawCost).toBeGreaterThan(0);
      const moved = commands.filter((command) => applyCommand(state, command));
      expect(moved.length).toBeGreaterThan(0);
      expect(seen(state)).toEqual(before);
    });

    it("and crunch does move the studio, only not the offer", () => {
      const state = table();
      const calm = { code: codeRate(state), ideas: ideaRate(state), pull: pitchPull(state) };
      applyCommand(state, { type: "setCrunch", on: true });
      expect(codeRate(state)).toBeGreaterThan(calm.code);
      expect(ideaRate(state)).not.toBe(calm.ideas);
      expect(pitchPull(state)).toBe(calm.pull);
    });

    it("the theme targets do not steer the new genre", () => {
      const plain = table();
      const flicked = structuredClone(plain);
      const best = THEME_IDS.reduce((a, b) =>
        themeAppeal(flicked, b) > themeAppeal(flicked, a) ? b : a,
      );
      for (const id of THEME_IDS) {
        applyCommand(flicked, { type: "setThemeTarget", id, on: id !== best });
      }
      applyCommand(flicked, { type: "setThemeTarget", id: best, on: false });
      for (let i = 0; i < 30; i++) {
        offer(plain, option("polish"));
        offer(flicked, option("polish"));
        expect(applyCommand(plain, { type: "redrawPitch" })).toBe(true);
        expect(applyCommand(flicked, { type: "redrawPitch" })).toBe(true);
        expect(flicked.pitch.offer?.options.map(({ kind, theme }) => [kind, theme])).toEqual(
          plain.pitch.offer?.options.map(({ kind, theme }) => [kind, theme]),
        );
      }
    });
  });

  describe("the title of an idea with a theme", () => {
    // A studio whose releases are named after other themes as often as not, the way knock-offs of
    // a rival's hit are.
    function mixedUp(): GameState {
      const state = studio();
      const names = [
        "More Rockets Vol. 8525",
        "Not Turnip Tycoon",
        "Swamp Clicker 2",
        "Idle Robots: Zero",
        "Goblin Garden",
        "Frogs, Again",
        "Cat Empire",
        "The Last Gadget",
      ];
      state.portfolio.recent = THEME_IDS.flatMap((theme, at) =>
        names.map((name, index) => ({
          id: 1000 + at * names.length + index,
          time: state.time,
          name,
          theme,
        })),
      );
      for (const [index, theme] of THEME_IDS.entries()) {
        state.portfolio.themes[theme].players = 1000 * (index + 1);
      }
      return state;
    }

    it("never talks about another theme than the one it lands in", () => {
      const state = mixedUp();
      let seen = 0;
      for (let i = 0; i < 400; i++) {
        // Each theme gets its turn at being the biggest, which is where a sequel goes.
        const big = THEME_IDS[i % THEME_IDS.length] ?? "cats";
        state.portfolio.themes[big].players = 1e6 + i;
        for (const { kind, theme, title } of drawPitch(state).options) {
          if (theme === null) {
            continue;
          }
          seen += 1;
          expect(["sequel", "newGenre"]).toContain(kind);
          expect(
            themesNamed(title).filter((named) => named !== theme),
            title,
          ).toEqual([]);
        }
      }
      expect(seen).toBeGreaterThan(300);
    });

    it("still takes the name of an old game for a sequel, when one fits", () => {
      const state = mixedUp();
      state.portfolio.themes.dungeons.players = 1e9;
      const titles = new Set<string>();
      for (let i = 0; i < 200; i++) {
        for (const { kind, title } of drawPitch(state).options) {
          if (kind === "sequel") {
            titles.add(title);
          }
        }
      }
      expect([...titles].some((title) => title.includes("Goblin Garden"))).toBe(true);
      expect([...titles].some((title) => title.includes("Rockets"))).toBe(false);
    });

    it("gets a name from the words of its theme when there is no game to follow", () => {
      const state = studio();
      state.portfolio.recent = [];
      const named = new Set<string>();
      for (let i = 0; i < 300; i++) {
        for (const { kind, theme, title } of drawPitch(state).options) {
          if (kind === "newGenre" && theme !== null) {
            expect(fitsTheme(title, theme), title).toBe(true);
            for (const id of themesNamed(title)) {
              named.add(id);
            }
          }
        }
      }
      // Most of them say which theme they are for.
      expect(named.size).toBeGreaterThanOrEqual(3);
    });

    it("takes nothing from the stream for rules", () => {
      // Two draws for each idea, as before the titles were made to fit: one for its kind and one
      // for the theme of a new genre. The bots of phases 1 and 2 depend on that count.
      for (const state of [studio(), mixedUp()]) {
        const counted = structuredClone(state);
        drawPitch(state);
        for (let i = 0; i < 2 * PITCH_OPTIONS; i++) {
          nextRandom(counted);
        }
        expect(state.rng).toBe(counted.rng);
      }
    });

    it("has no word that two themes share", () => {
      for (const theme of THEME_IDS) {
        for (const { one, many } of themeSubjects(theme)) {
          expect(themesNamed(one), one).toEqual([theme]);
          expect(themesNamed(many), many).toEqual([theme]);
        }
      }
    });
  });

  it("are gone in phase 3", () => {
    const state = phase3State();
    offer(state, option("polish"));
    expect(canApply(state, { type: "answerPitch", index: 0 })).toBe(false);
    tick(state, STEP);
    expect(state.pitch.offer).toBeNull();
    expect(pitchInfo(state).open).toBe(false);
  });

  it("survive a save, and a damaged one is mended", () => {
    const state = offer(studio(), option("newGenre", "swamps"), option("polish"));
    const loaded = deserialize(serialize(state, 0)).state;
    expect(loaded.pitch).toEqual(state.pitch);

    const damaged = JSON.parse(serialize(state, 0));
    damaged.state.pitch.offer.options = [
      null,
      { kind: "no such kind", theme: null, title: "A", text: "B" },
      { kind: "newGenre", theme: "no such theme", title: "A", text: "B" },
      { kind: "polish", theme: null, title: 5, text: "B" },
      { kind: "survey", theme: null, title: "A", text: "B" },
    ];
    damaged.state.pitch.progress = 7;
    damaged.state.pitch.waited = -3;
    // A pitch from the future. Whoever goes by its age would never get to it.
    damaged.state.pitch.offer.at = damaged.state.time + 1e9;
    const mended = deserialize(JSON.stringify(damaged)).state;
    expect(mended.pitch.offer?.options).toEqual([option("survey")]);
    expect(mended.pitch.progress).toBe(1);
    expect(mended.pitch.waited).toBe(0);
    expect(mended.pitch.offer?.at).toBe(mended.time);

    // An idea about a theme needs one, and the others have none.
    damaged.state.pitch.offer.options = [
      { kind: "sequel", theme: null, title: "A", text: "B" },
      { kind: "newGenre", theme: null, title: "A", text: "B" },
      { kind: "newGenre", title: "A", text: "B" },
      { kind: "polish", theme: "cats", title: "A", text: "B" },
      { kind: "sequel", theme: "cats", title: "A", text: "B" },
    ];
    expect(deserialize(JSON.stringify(damaged)).state.pitch.offer?.options).toEqual([
      option("polish"),
      option("sequel", "cats"),
    ]);
    damaged.state.pitch.offer.options = [{ kind: "sequel", theme: null, title: "A", text: "B" }];
    damaged.state.pitch.waited = 12;
    const none = deserialize(JSON.stringify(damaged)).state;
    expect(none.pitch.offer).toBeNull();
    expect(none.pitch.waited).toBe(0);

    damaged.state.pitch.offer.options = [null];
    expect(deserialize(JSON.stringify(damaged)).state.pitch.offer).toBeNull();
    damaged.state.pitch.offer = "soon";
    expect(deserialize(JSON.stringify(damaged)).state.pitch.offer).toBeNull();
    damaged.state.pitch = null;
    expect(deserialize(JSON.stringify(damaged)).state.pitch).toEqual({
      progress: 0,
      offer: null,
      auto: true,
      waited: 0,
    });
  });

  it("has words for every kind", () => {
    for (const id of PITCH_KIND_IDS) {
      const def = PITCHES[id];
      expect(def.titles.length).toBeGreaterThan(4);
      expect(def.texts.length).toBeGreaterThan(5);
      expect(def.taken.length).toBeGreaterThan(4);
      expect(def.description.length).toBeGreaterThan(20);
    }
  });
});
