import { renderToString } from "preact-render-to-string";
import { describe, expect, it } from "vitest";
import { phase2State, revealedState, shipOne } from "../../tests/helpers";
import { applyCommand } from "../sim/commands";
import { ACHIEVEMENTS } from "../sim/content/achievements";
import { EVENTS } from "../sim/content/events";
import { FLAGS } from "../sim/content/flags";
import { MACHINES } from "../sim/content/generator";
import { STAFF } from "../sim/content/staff";
import { derive } from "../sim/derived";
import { crunchEffects, greedEffects, nextGameCode, payrollInfo, studioRates } from "../sim/rates";
import { createInitialState, type GameState } from "../sim/state";
import { tick } from "../sim/tick";
import { App } from "./App";
import { formatMoney, formatNumber } from "./format";
import { EngineHistory, PlayerHistory, StudioHistory } from "./history";
import { AttentionPanel } from "./phase2/AttentionPanel";
import { RivalsPanel } from "./phase2/RivalsPanel";
import { StatisticsPanel } from "./phase2/StatisticsPanel";
import { loadPrefs } from "./prefs";
import type { GameHandle } from "./types";

const game: GameHandle = {
  dispatch: () => false,
  exportSave: () => "",
  importSave: () => null,
  hardReset: () => {},
  problems: () => [],
  brokenSave: () => null,
  discardBrokenSave: () => {},
};

const draw = (state: GameState) => renderToString(<App state={state} game={game} />);

describe("App", () => {
  it("starts with one button and no games", () => {
    const html = draw(createInitialState(1));
    expect(html).toContain("Lines of code: 0");
    expect(html).toContain("Write code");
    expect(html).not.toContain("Ship game");
    expect(html).not.toContain("Your games");
  });

  it("shows the shipped game and keeps the ship button", () => {
    const state = createInitialState(1);
    state.stats.codeWritten = 130;
    state.resources.code = 130;
    applyCommand(state, { type: "shipGame" });
    tick(state, 0.1);
    const html = draw(state);
    expect(html).toContain(`Ship game (${Math.ceil(nextGameCode(state))} lines)`);
    expect(html).toContain(`<td>${state.games[0]?.name}</td>`);
  });

  it("puts a class on the root for each flag", () => {
    const state = createInitialState(1);
    state.flags.color = true;
    expect(draw(state)).toContain('class="app phase-1 flag-color"');
  });

  it("draws every phase 1 panel once everything is revealed", () => {
    const html = draw(shipOne(revealedState()));
    for (const heading of ["Your games", "Greed", "Crunch", "Staff", "Research", "Reviews"]) {
      expect(html).toContain(heading);
    }
    // These need research as well, so a reveal alone must not show them.
    for (const absent of ["Achievements", "daily bonus", "Open a crate", "No dark patterns"]) {
      expect(html).not.toContain(absent);
    }
  });

  it("draws with every flag on", () => {
    const state = shipOne(revealedState());
    // Compression changes the words that this looks for. phase3.test.tsx has it.
    for (const flag of FLAGS) {
      state.flags[flag] = flag !== "compression";
    }
    state.loot = {
      crates: 2,
      gems: 15,
      junk: { "A spoon": 3 },
      lastDrop: { id: 900, name: "A spoon", rarity: "common", text: "It is a spoon." },
    };
    const html = draw(state);
    for (const text of ["Achievements", "Daily bonus", "Open a crate", "A spoon", "Max"]) {
      expect(html).toContain(text);
    }
    expect(html).toContain("No dark patterns");
  });

  it("shows each flag alone, since research can be bought in any order", () => {
    for (const flag of FLAGS) {
      const state = shipOne(revealedState());
      state.flags[flag] = true;
      expect(draw(state)).toContain(`flag-${flag}`);
    }
  });

  it("covers the page with an ad that cannot be closed at once", () => {
    const state = shipOne(revealedState());
    state.ad = {
      id: 901,
      gameId: state.games[0]?.id ?? 0,
      gameName: "Slug Tycoon",
      text: "Doctors hate it.",
      shownAt: state.time,
      closableAt: state.time + 3,
    };
    expect(draw(state)).toContain("Doctors hate it.");
    expect(draw(state)).toMatch(/ad-close"[^>]*disabled/);
    state.time += 3;
    expect(draw(state)).not.toMatch(/ad-close"[^>]*disabled/);
  });

  it("shows every problem, and offers the save that would not load", () => {
    const html = renderToString(
      <App
        state={createInitialState(1)}
        game={{ ...game, problems: () => ["Bad load.", "Bad save."], brokenSave: () => "{" }}
      />,
    );
    for (const text of [
      "Bad load.",
      "Bad save.",
      "Show the save that would not load",
      "Throw it away",
    ]) {
      expect(html).toContain(text);
    }
  });

  it("shows what greed does now and on both sides of now", () => {
    const state = revealedState();
    state.greed = 15;
    const html = draw(state);
    for (const greed of [state.greed - 10, state.greed, state.greed + 10]) {
      expect(html).toContain(`x${greedEffects(greed).cashMult.toFixed(2)}`);
    }
  });

  it("says how short the pay is, and what would fix it", () => {
    const state = shipOne(revealedState());
    state.owned.programmer = 10;
    expect(draw(state)).not.toContain("unpaid-alert");
    state.staffUnpaid = true;
    state.staffPaidShare = 0.62;
    const { due, playersNeeded } = payrollInfo(state);
    expect(playersNeeded).toBeGreaterThan(0);
    const html = draw(state);
    expect(html).toContain("62% of their pay");
    expect(html).toContain(`Salaries are ${formatMoney(state, due)}/s`);
    expect(html).toContain(`${formatNumber(state, playersNeeded)} more players`);
  });

  it("says nothing about greed before the price tags are bought", () => {
    const state = shipOne(revealedState());
    delete state.milestones.greedRevealed;
    // The research may say what it unlocks. Everything else has to wait.
    state.owned.priceTags = 1;
    state.flags.achievements = true;
    state.flags.statistics = true;
    const before = draw(state);
    expect(before).toContain("A new game starts from");
    expect(before.replaceAll(/<details class="done-list">.*?<\/details>/g, "")).not.toMatch(
      /greed/i,
    );
    state.milestones.greedRevealed = state.time;
    const after = draw(state);
    expect(after).toContain('Greed<span class="new-tag">');
    expect(after).toMatch(/>greed [+-]/);
  });

  it("shows the crunch numbers of the phase", () => {
    for (const state of [revealedState(), phase2State()]) {
      const { code, bugs, ideas } = crunchEffects(state);
      expect(draw(state)).toContain(`code x${code}, bugs x${bugs}, ideas x${ideas}`);
    }
  });

  it("marks the whole page while the studio is in crunch", () => {
    const state = revealedState();
    expect(draw(state)).not.toContain("is-crunching");
    state.crunch = true;
    expect(draw(state)).toMatch(/class="app [^"]*is-crunching/);
  });

  it("puts the joke after the effect", () => {
    const { description, flavor } = STAFF[0] ?? {};
    const html = draw(revealedState());
    expect(html).toContain(`<span class="flavor"> ${flavor}</span>`);
    expect(html.indexOf(description ?? "?")).toBeLessThan(html.indexOf(flavor ?? "?"));
  });

  it("has no forum button once the script posts by itself", () => {
    const state = revealedState();
    expect(draw(state)).toContain("Post on a forum");
    state.owned.scheduledPosts = 1;
    const html = draw(state);
    expect(html).not.toContain("Post on a forum");
    expect(html).toContain("Forum script");
  });

  it("draws every machine the Generator asks for", () => {
    const state = phase2State();
    state.owned.dataCenter = 1;
    state.owned.generator = 1;
    state.owned.trainingRun = 30;
    const html = draw(state);
    for (const { name, description } of MACHINES) {
      expect(html).toContain(`<b>${name}</b>`);
      expect(html).toContain(description);
    }
  });

  it("only makes a toast of what was earned after the achievements research", () => {
    const [before, after] = ACHIEVEMENTS;
    if (before === undefined || after === undefined) {
      throw new Error("needs two achievements");
    }
    const state = revealedState();
    state.flags.achievements = true;
    state.time = 100;
    state.milestones.achievementsOn = 99;
    state.achievements = { [before.id]: 98, [after.id]: 100 };
    expect(draw(state).match(/popup toast/g)).toHaveLength(1);
  });

  it("turns the games list into a portfolio in phase 2", () => {
    const state = shipOne(revealedState());
    const name = state.games[0]?.name ?? "";
    state.owned.gameEngine = 1;
    state.phase = 2;
    tick(state, 0.1);
    const html = draw(state);
    for (const text of ["Write code", "Ship a batch", "Portfolio", name, "Staff", "Research"]) {
      expect(html).toContain(text);
    }
    expect(html).not.toContain("Ship game");
    expect(html).not.toContain("Your games");
  });
});

describe("App in phase 2", () => {
  const PANELS = [
    "Portfolio",
    "Human attention",
    "What the factory does",
    "The Generator",
    "Statistics",
  ];

  const withFactory = () => {
    const state = phase2State();
    state.owned.buildServer = 1;
    return state;
  };

  it("draws every panel on one page before tabs", () => {
    const html = draw(withFactory());
    for (const text of PANELS.slice(0, 4)) {
      expect(html).toContain(text);
    }
    expect(html).not.toContain("tab-bar");
  });

  it("shows one tab at a time once there are tabs", () => {
    const state = phase2State();
    state.flags.tabs = true;
    const html = draw(state);
    expect(html).toContain("tab-bar");
    expect(html).toContain("portfolio-panel");
    expect(html).not.toContain("allocation-panel");
  });

  it("draws with every flag on, with and without tabs", () => {
    const state = withFactory();
    for (const flag of FLAGS) {
      state.flags[flag] = flag !== "cashDead" && flag !== "compression";
    }
    state.loot.gems = 50;
    expect(draw(state)).toContain("Settings");
    state.flags.tabs = false;
    const html = draw(state);
    for (const text of [...PANELS, "Gem shop", "Energy", "Roadmap", "You may also like"]) {
      expect(html).toContain(text);
    }
  });

  it("draws each flag alone", () => {
    for (const flag of FLAGS) {
      const state = phase2State();
      state.flags[flag] = true;
      expect(draw(state)).toContain(`flag-${flag}`);
    }
  });

  it("shows every choice of an open event, and which one happens by itself", () => {
    for (const { id, title, choices } of EVENTS) {
      const state = phase2State();
      state.event = { id: 900, event: id, openedAt: state.time, answerBy: state.time + 75 };
      const html = draw(state);
      expect(html).toContain("if you wait");
      expect(html.split("event-choice")).toHaveLength(choices.length + 1);
      expect(html).toContain(`event-card`);
      expect(title).not.toBe("");
    }
  });

  it("never opens the hand tools by itself, not even for energy", () => {
    const state = withFactory();
    state.flags.energy = true;
    const html = draw(state);
    expect(html).toContain("energy-chip");
    expect(html).toContain('<details class="hand-tools">');
  });

  it("takes no room for boosts while there are none", () => {
    const state = phase2State();
    state.boosts = [];
    expect(draw(state)).not.toContain('class="boosts"');
  });

  it("puts the rivals that are gone in one line, and still says something without any left", () => {
    const state = withFactory();
    state.milestones.rivalsRevealed = state.time;
    const rival = { boss: "", style: "", theme: "cats", players: 0, hit: null, held: 0 } as const;
    state.rivals = [
      { ...rival, id: 901, name: "First Studio", status: "bought" },
      { ...rival, id: 902, name: "Second Studio", status: "folded" },
      { ...rival, id: 903, name: "Third Studio", status: "folded" },
    ];
    const html = draw(state);
    expect(html).toContain("nobody left");
    expect(html).toContain("market-empty");
    expect(html).toContain("Second Studio, Third Studio");
    expect(html).not.toContain('class="rival"');
  });

  it("shows only what is left after money ends", () => {
    const state = phase2State();
    for (const flag of FLAGS) {
      state.flags[flag] = flag !== "tabs";
    }
    state.phase = 3;
    state.milestones.phase3 = state.time;
    const html = draw(state);
    expect(html).toContain("resource-dead");
    expect(html).toContain("The Generator");
    for (const gone of ["staff-panel", "rivals-panel", "gem-shop", "event-card", "greed-panel"]) {
      expect(html).not.toContain(gone);
    }
    state.time += 60;
    expect(draw(state)).not.toContain("resource-cash");
  });
});

describe("Graphs in phase 2", () => {
  // Enough players for the meter of attention to have started, and two draws for a line.
  const drawTwice = (graphs: boolean) => {
    const state = phase2State();
    state.flags.graphs = graphs;
    state.flags.statistics = true;
    state.milestones.rivalsRevealed = 0;
    tick(state, 0.1);
    for (const theme of Object.values(state.portfolio.themes)) {
      theme.players = 1e8;
    }
    const history = new StudioHistory();
    for (let i = 0; i < 2; i++) {
      history.sample(state, studioRates(state, derive(state)));
      state.time += 10;
    }
    const derived = derive(state);
    const props = {
      state,
      game,
      derived,
      rates: studioRates(state, derived),
      history: new PlayerHistory(),
      engineHistory: new EngineHistory(),
      studioHistory: history,
      prefs: loadPrefs(),
      setPrefs: () => {},
    };
    return {
      page: draw(state),
      attention: renderToString(<AttentionPanel {...props} />),
      statistics: renderToString(<StatisticsPanel {...props} />),
      rivals: renderToString(<RivalsPanel {...props} />),
    };
  };

  it("draws the charts, and says in words what they show", () => {
    const { page, attention, statistics, rivals } = drawTwice(true);
    expect(page).toContain("resource-trend");
    expect(page).toContain("theme-past");
    expect(page).toContain("players, last 6 minutes");
    expect(attention).toContain('aria-label="Attention: from');
    expect(statistics).toContain('aria-label="Playing: from');
    expect(statistics).toContain('aria-label="Cash: from');
    expect(rivals).toContain('aria-label="Players of');
  });

  it("draws none of them without the research", () => {
    for (const html of Object.values(drawTwice(false))) {
      expect(html).not.toMatch(/sparkline|log-chart|chart-key|rival-trend|attention-split/);
    }
  });
});

describe("The tutorial", () => {
  it("comes before the panels of its column, so that it covers none of them", () => {
    for (const make of [revealedState, phase2State]) {
      const state = make();
      state.flags.tutorial = true;
      state.milestones.tutorialOn = state.time - 5;
      expect(draw(state)).toMatch(/<div class="column center"><div class="tutorial"/);
    }
  });
});
