import { renderToString } from "preact-render-to-string";
import { describe, expect, it } from "vitest";
import { finalChoiceState, phase3State, recursionState, runFor } from "../../../tests/helpers";
import { applyCommand, type Command } from "../../sim/commands";
import {
  LAST_WORD_SECONDS,
  OVER_LINE,
  STATS_LINE,
  STRIP_STEPS,
  TITLE_SUFFIX,
} from "../../sim/content/endings";
import { FLAGS } from "../../sim/content/flags";
import { EXPANSIONS, FINAL_DEPTH, PROPOSAL_SECONDS } from "../../sim/content/recursion";
import { finalStats, gameTitle } from "../../sim/endings";
import { computeRate } from "../../sim/platform";
import { timePlayedInAll } from "../../sim/played";
import {
  finalChoiceOpen,
  idlerChoice,
  layerViews,
  pastLastWall,
  secondsToWall,
  splitCompute,
} from "../../sim/recursion";
import { sendFromAbove, sendFromBelow } from "../../sim/stack";
import { ENDING_STAGES, type EndingStage, type GameState } from "../../sim/state";
import { compressText } from "../../sim/text";
import { STEP, tick } from "../../sim/tick";
import { App } from "../App";
import { goToEnding, makeWary, pastTheLastWall } from "../debug/jumps";
import { allowedInEnding, endingAt, finalBeat, strippedPast } from "../ending";
import { FOCUS_ON, momentOf } from "../focus";
import { formatNumber, formatRate, formatTimer } from "../format";
import { moveShare, ShareHand, wholeSharesOf } from "../phase2/allocation";
import { EVENT_KEYS } from "../phase2/EventCard";
import { MACHINE_KEYS } from "../phase2/MachinePanel";
import { THEME_KEYS } from "../phase2/PortfolioPanel";
import type { GameHandle, TabId } from "../types";
import { label } from "../words";
import { focusAfter } from "./FinalChoice";
import { stillKnown } from "./KnownPanel";
import { TINY_CENTER_X, TINY_CENTER_Y, TINY_SCALE } from "./TinyStudio";

const game: GameHandle = {
  dispatch: () => false,
  exportSave: () => "",
  importSave: () => null,
  hardReset: () => {},
  problems: () => [],
  brokenSave: () => null,
  discardBrokenSave: () => {},
};

const draw = (state: GameState, justShipped = false, firstTab?: TabId) =>
  renderToString(<App state={state} game={game} justShipped={justShipped} firstTab={firstTab} />);

const reveal = (state: GameState, ...ids: string[]) => {
  for (const id of ids) {
    (state.milestones as Record<string, number>)[id] ??= state.time;
  }
};

// Lets them go, and watches the shutdown until this stage begins.
function endingState(stage: EndingStage, seed = 1): GameState {
  const state = finalChoiceState(seed);
  applyCommand(state, { type: "letThemGo" });
  for (let ticks = 0; ticks < 6000 && state.ending?.stage !== stage; ticks++) {
    tick(state, STEP);
  }
  if (state.ending?.stage !== stage) {
    throw new Error(`the shutdown did not get to ${stage}`);
  }
  return state;
}

// What the old tests called "the page of phase 2", which must be gone.
const DEAD = [
  "staff-panel",
  "rivals-panel",
  "gem-shop",
  "event-card",
  "greed-panel",
  "crunch-panel",
  "loot-panel",
  "boosts",
  "heading for",
  "Right on trend",
  "a minute",
];

describe("the start of phase 3", () => {
  it("says what stopped, what still runs, and what there is to do", () => {
    const html = draw(phase3State());
    expect(html).toContain("Everyone is playing");
    expect(html).toContain("Still running");
    expect(html).toContain("For you to do");
    expect(html).toContain("resource-dead");
    expect(html).toContain("research-panel");
    for (const gone of DEAD) {
      expect(html).not.toContain(gone);
    }
  });

  it("lets the dead things stop one by one until the proposal", () => {
    const state = phase3State();
    const stopped = () => draw(state).match(/has-stopped/g)?.length ?? 0;
    const start = state.time;
    state.milestones.phase3 = start;
    const seen = [0, 0.4, 0.8].map((share) => {
      state.time = start + PROPOSAL_SECONDS * share;
      return stopped();
    });
    expect(seen).toEqual([1, 2, 3]);
  });

  it("opens on its own tab", () => {
    const state = phase3State();
    state.flags.tabs = true;
    const html = draw(state);
    expect(html).toContain("quiet-panel");
    expect(html).not.toContain("portfolio-panel");
  });

  it("offers nothing that only money or ideas could pay for", () => {
    const state = phase3State();
    const html = draw(state);
    expect(html).not.toContain(" ideas</span>");
    reveal(state, "generatorProposes");
    expect(draw(state)).toContain("Synthetic players");
  });

  it("never says that anyone wrote code while the player slept", () => {
    const state = recursionState();
    state.flags.sleepMode = true;
    expect(draw(state)).not.toContain("wrote");
  });
});

describe("the bots", () => {
  it("shows the three shares, the processes, and the idlers", () => {
    const html = draw(recursionState());
    for (const text of [
      "Make games",
      "Run players",
      "Keep to spend",
      "Synthetic attention",
      "cycles a second",
      "Synthetic players",
      "Bring them back",
      "End them",
    ]) {
      expect(html).toContain(text);
    }
    expect(html).not.toContain("resource-data");
    for (const gone of DEAD) {
      expect(html).not.toContain(gone);
    }
  });

  it("lists the places the Generator can take", () => {
    const html = draw(recursionState());
    expect(html).toContain(EXPANSIONS[0]?.name);
  });

  it("gives the idlers keys that did nothing before phase 3", () => {
    const state = recursionState();
    state.flags.hotkeys = true;
    const html = draw(state);
    const panel = html.slice(html.indexOf("idlers-panel"));
    const keys = [...panel.matchAll(/data-hotkey="([A-Z])"/g)].slice(0, 2).map(([, key]) => key);
    expect(keys).toEqual(["I", "M"]);
    const old = [
      ...["C", "S", "F", "B", "A", "O", "P", "X"],
      ...Object.values(THEME_KEYS),
      ...Object.values(MACHINE_KEYS),
      ...EVENT_KEYS,
    ];
    for (const key of [...keys, "D"]) {
      expect(old).not.toContain(key);
    }
  });

  it("offers the idle policy once it is unlocked", () => {
    const state = recursionState();
    expect(draw(state)).not.toContain("idle-policy");
    state.owned.idleDetection = 1;
    reveal(state, "idlePolicyRevealed");
    expect(draw(state)).toContain("idle-policy");
  });

  it("shows the wall meter, and says when they are at the wall", () => {
    const state = recursionState();
    reveal(state, "wallMeterRevealed");
    expect(draw(state)).toContain("Games they have played");
    state.recursion.progress = 1;
    expect(draw(state)).toContain("They have played everything there is.");
  });

  it("says what each choice about the idle ones costs", () => {
    const state = recursionState();
    state.recursion.idlers = state.recursion.processes / 2;
    state.recursion.skill = 0.8;
    const choice = idlerChoice(state);
    const percent = (share: number) => `${Math.round(share * 100)}%`;
    const html = draw(state);
    expect(html).toContain(`the rest play ${percent(1 - choice.playAfter)} worse`);
    expect(html).toContain(`0% now, ${percent(choice.boredomAfter - 1)} after`);
    expect(html).toContain(`${percent(choice.skillNow)} now, ${percent(choice.skillAfter)} after`);
    expect(html).not.toContain(">free<");
    expect(html).not.toContain("wary-note");
  });

  it("does not call it free to end only a handful", () => {
    const state = recursionState();
    state.recursion.idlers = state.recursion.processes / 1e6;
    expect(state.recursion.idlers).toBeGreaterThan(1);
    const html = draw(state);
    expect(html).toContain("the rest barely notice");
    expect(html).not.toContain("the rest play 0% worse");
  });

  it("says that the ones that are left are wary, for as long as they are", () => {
    const state = recursionState();
    makeWary(state);
    expect(state.recursion.wary).toBeGreaterThan(0.3);
    const html = draw(state);
    expect(html).toContain("wary-note");
    expect(html).toContain("They saw what happened to the idle ones");
    state.recursion.wary = 0.01;
    expect(draw(state)).not.toContain("wary-note");
    expect(draw(state)).not.toContain("They saw what happened");
  });
});

describe("the stack", () => {
  it("draws one small screen for each layer, each inside the one above", () => {
    const state = finalChoiceState();
    const html = draw(state);
    const views = layerViews(state);
    expect(views).toHaveLength(FINAL_DEPTH - 1);
    expect(html.match(/class="tiny /g)).toHaveLength(views.length);
    expect(html.match(/class="tiny-inner"/g)).toHaveLength(views.length - 1);
    // It follows the stack down, so the two deepest are the ones that can be read.
    expect(html).toContain(views.at(-1)?.studio);
    expect(html).toContain(views.at(-2)?.studio);
  });

  it("describes the depth that is on show, and marks it", () => {
    const state = finalChoiceState();
    const views = layerViews(state);
    const shown = views.at(-2);
    const html = draw(state);
    expect(html).toContain(`<b>Depth ${shown?.depth}: ${shown?.studio}</b>`);
    expect(html).not.toContain(`<b>Depth ${views.at(-1)?.depth}: `);
    expect(html.match(/aria-current="true"/g)).toHaveLength(1);
    // Nobody picked it, so only Follow is pressed.
    expect(html.match(/depth-[a-z ]*"[^>]*aria-pressed="true"/g)).toHaveLength(1);
    // The one button in the row that is not a depth says what it is for.
    expect(html).toMatch(/depth-follow"[^>]*title="Keep the view on the newest layers/);
  });

  it("says what kind of studio each one is, and draws it that way", () => {
    const state = finalChoiceState();
    const views = layerViews(state);
    const html = draw(state);
    expect(new Set(views.map(({ kind }) => kind)).size).toBeGreaterThan(3);
    for (const { kind } of views) {
      expect(html).toContain(`tiny-kind-${kind}`);
    }
    expect(html).toContain(views.at(-2)?.note);
  });

  it("fills something below the last wall, and only there", () => {
    const state = recursionState();
    expect(draw(state)).not.toContain('class="beyond"');
    pastTheLastWall(state);
    expect(pastLastWall(state)).toBe(true);
    state.recursion.beyond = 0.42;
    const html = draw(state);
    const bar = html.slice(html.indexOf('class="beyond"'));
    expect(bar).toContain('aria-valuenow="42"');
  });

  it("draws the first studio as a first screen", () => {
    const state = recursionState();
    state.owned.studioSimulator = 1;
    state.recursion.progress = 1;
    tick(state, STEP);
    expect(state.recursion.depth).toBe(2);
    const html = draw(state);
    expect(html).toContain("stack-panel");
    expect(html).toContain("tiny-phase-1");
    expect(html).toContain("You have a computer, a free evening");
    expect(html).not.toContain("t-color");
  });

  it("puts the button to go deeper with the layer that asks", () => {
    const state = recursionState();
    state.owned.studioSimulator = 1;
    state.recursion.progress = 1;
    tick(state, STEP);
    expect(draw(state)).not.toContain("Go deeper");
    state.recursion.progress = 1;
    tick(state, STEP);
    const html = draw(state);
    expect(html).toContain("Go deeper");
    expect(html).toContain("tiny-asks");
  });

  it("zooms around the one point that every screen closes in on", () => {
    // The corner of screen n is at corner * (1 - scale^n) / (1 - scale), which this is the limit of.
    const corner = TINY_CENTER_X * (1 - TINY_SCALE);
    let x = 0;
    for (let n = 0; n < 60; n++) {
      x += corner * TINY_SCALE ** n;
    }
    expect(x).toBeCloseTo(TINY_CENTER_X, 3);
    expect(TINY_CENTER_Y).toBeGreaterThan(0);
  });
});

describe("the flags of phase 3", () => {
  it("brings the Write code button back, pressing itself", () => {
    const state = recursionState();
    expect(draw(state)).not.toContain("write-code");
    state.flags.autoClicker = true;
    const html = draw(state);
    expect(html).toContain("self-clicking");
    expect(html).toContain("It has pressed itself");
    expect(html).not.toContain("self-cursor-again");
    expect(html).not.toContain("self-fast");
  });

  it("shows the second auto clicker, and does not flash with it", () => {
    const state = finalChoiceState();
    applyCommand(state, { type: "shipIt" });
    expect(draw(state)).not.toContain("self-fast");
    state.owned.autoClickerAgain = 1;
    const html = draw(state);
    expect(html).toContain("self-cursor-again");
    expect(html).toContain("self-fast");
  });

  it("draws the leaderboard and does not explain it", () => {
    const state = recursionState();
    state.flags.leaderboard = true;
    const html = draw(state);
    expect(html).toContain("leaderboard-panel");
    expect(html).toContain("rank-you");
  });

  it("shows the clock", () => {
    const state = recursionState();
    state.flags.runTimer = true;
    state.legacy.seconds = 1000;
    expect(draw(state)).toContain(formatTimer(timePlayedInAll(state)));
  });

  it("stops the clock when the player lets them go", () => {
    const state = finalChoiceState();
    state.flags.runTimer = true;
    const clock = () => /role="timer"[^>]*>([^<]*)</.exec(draw(state))?.[1];
    applyCommand(state, { type: "letThemGo" });
    const stopped = clock();
    expect(stopped).toBeDefined();
    runFor(state, 10);
    expect(clock()).toBe(stopped);
  });

  it("shows a grey Ship it that says not yet", () => {
    const state = recursionState();
    state.flags.prestige = true;
    const html = draw(state);
    expect(html).toContain("ship-it");
    expect(html).toContain("Not yet");
  });

  it("makes the numbers coarser at low resolution", () => {
    const state = recursionState();
    state.flags.numberFormatting = true;
    expect(formatNumber(state, 123_456)).toBe("123.46K");
    expect(formatNumber(state, 3_456_000)).toBe("3.46M");
    state.flags.lowResolution = true;
    expect(formatNumber(state, 123_456)).toBe("123K");
    expect(formatNumber(state, 3_456_000)).toBe("3.5M");
    expect(formatNumber(state, 999)).toBe("999");
    expect(draw(state)).toContain("flag-lowResolution");
  });

  it("takes the vowels out of the names, and leaves what was said alone", () => {
    const state = finalChoiceState();
    expect(label(state, "Leaderboard")).toBe("Leaderboard");
    state.flags.compression = true;
    expect(label(state, "Leaderboard")).toBe(compressText("Leaderboard"));
    const html = draw(state);
    expect(html).toContain(compressText("Research"));
    const running = recursionState();
    running.flags.compression = true;
    expect(draw(running)).toContain(compressText("Synthetic attention"));
    // The last two buttons are not from this page.
    expect(html).toContain("Let them go");
    expect(html).toContain("Shut the servers down");
  });

  it("draws every state of phase 3 with every flag, and with each one alone", () => {
    for (const make of [phase3State, recursionState, finalChoiceState]) {
      const all = make();
      for (const flag of FLAGS) {
        all.flags[flag] = true;
      }
      expect(draw(all)).toContain("phase-3");
      for (const flag of FLAGS) {
        const state = make();
        state.flags[flag] = true;
        expect(draw(state)).toContain(`flag-${flag}`);
      }
    }
  });
});

describe("messages", () => {
  it("puts the two directions in two places, and neither in a panel", () => {
    const state = finalChoiceState();
    state.recursion.messages = [];
    expect(draw(state)).not.toContain("message-strip");
    sendFromBelow(state, 5, "Hello from down here.");
    let html = draw(state);
    expect(html).toContain("from-below");
    expect(html).not.toContain("from-above");
    sendFromAbove(state, "Subject is awake.");
    sendFromAbove(state, "Subject is still awake.");
    html = draw(state);
    expect(html.indexOf("from-above")).toBeLessThan(html.indexOf("page-header"));
    expect(html.indexOf("from-below")).toBeGreaterThan(html.indexOf("</main>"));
    // The newest one shows, and the older ones are folded away behind it.
    expect(html).toContain("Subject is still awake.");
    expect(html).toContain("message-earlier");
  });
});

describe("the live region", () => {
  const spoken = (state: GameState) =>
    draw(state).match(/announcer" role="status">([^<]*)</)?.[1] ?? null;

  it("is there before the first message, and says the newest one", () => {
    const state = phase3State();
    state.recursion.messages = [];
    expect(spoken(state)).toBe("");
    sendFromAbove(state, "Subject is awake.");
    expect(spoken(state)).toBe("Subject is awake.");
    sendFromBelow(state, 5, "Hello from down here.");
    expect(spoken(state)).toBe("Hello from down here. depth 5");
    expect(draw(state)).not.toMatch(/message-now"[^>]*role/);
  });

  it("counts only the messages that are folded away", () => {
    const state = finalChoiceState();
    state.recursion.messages = [];
    sendFromAbove(state, "One.");
    expect(draw(state)).not.toContain("message-count");
    sendFromAbove(state, "Two.");
    sendFromAbove(state, "Three.");
    expect(draw(state)).toContain("2 earlier");
  });

  it("stays through the ending, and waits for the page to show the last word", () => {
    const state = endingState("stats");
    expect(spoken(state)).toBe("");
    const over = endingState("over");
    expect(spoken(over)).toBe(finalBeat(over).word);
  });
});

describe("the focus", () => {
  it("has a place to go at each moment, and the page has that place", () => {
    expect(momentOf(finalChoiceState(), false, false)).toBe("play");
    const servers = endingState("servers");
    expect(momentOf(servers, false, false)).toBe("shutdown");
    expect(FOCUS_ON.shutdown).toBe(".page-header h1");
    expect(draw(servers)).toMatch(/class="page-header"><h1 tabindex="-1"/);
    const over = endingState("over");
    expect(momentOf(over, false, false)).toBe("over");
    expect(FOCUS_ON.over).toBe(".start-again");
    expect(draw(over)).toContain("start-again");
    applyCommand(over, { type: "startAgain" });
    expect(momentOf(over, true, false)).toBe("newRun");
    expect(FOCUS_ON.newRun).toBe(".write-code");
    expect(draw(over)).toContain("write-code");
    // The card has it first, and then the button.
    expect(momentOf(over, true, true)).toBe("card");
  });

  it("goes to the question when a choice is armed, and back to the button after", () => {
    expect(focusAfter(null, null)).toBeNull();
    expect(focusAfter(null, "shipIt")).toBe(".choice-sure");
    expect(focusAfter("letThemGo", null)).toBe('[data-choice="letThemGo"]');
    const html = draw(finalChoiceState());
    expect(html).toContain('data-choice="shipIt"');
    expect(html).toContain('data-choice="letThemGo"');
  });
});

describe("the final choice", () => {
  it("shows both buttons in the page, and no dialog", () => {
    const state = finalChoiceState();
    expect(finalChoiceOpen(state)).toBe(true);
    const html = draw(state);
    expect(html).toContain("final-choice");
    expect(html).toContain("Ship it");
    expect(html).toContain("Let them go");
    expect(html).not.toContain("<dialog");
    // The next game has a longer name, and the panel says which.
    expect(html).toContain(gameTitle(state, 1));
    // The grey one in the corner gives way to the real one.
    expect(html).not.toContain("Not yet");
    // They take the place of the panel above the tabs, so that nothing below them moves.
    expect(html).not.toContain("cycles-panel");
  });

  it("says why a studio without prestige can't ship", () => {
    const state = finalChoiceState();
    delete state.flags.prestige;
    const html = draw(state);
    expect(html).toContain("never invented prestige");
    expect(html).toContain('aria-disabled="true"');
  });
});

describe("Ship it", () => {
  it("starts a plain page with a longer title and a button that presses itself", () => {
    const state = finalChoiceState();
    const before = gameTitle(state);
    expect(applyCommand(state, { type: "shipIt" })).toBe(true);
    const html = draw(state, true);
    expect(html).toContain(`>${before}${TITLE_SUFFIX}</h1></header>`);
    expect(html).toContain("phase-1");
    expect(html).toContain("self-clicking");
    expect(html).toContain("Run 2.");
    expect(html).toContain("achievements kept");
    expect(html).toContain("ship-card");
    expect(html).toContain("Shipped.");
    expect(draw(state)).not.toContain("ship-card");
  });
});

describe("Let them go", () => {
  it("takes the controls away at once, and shows the stack going dark", () => {
    const state = endingState("servers");
    runFor(state, 8);
    const html = draw(state);
    expect(html).toContain("is-ending ending-servers");
    for (const gone of ["final-choice", "split-panel", "idlers-panel", "research-panel"]) {
      expect(html).not.toContain(gone);
    }
    expect(html).toContain("tiny-off");
    expect(html).toContain("What you know");
  });

  it("leaves no command in any stage but the last button", () => {
    const refused: Command[] = [
      { type: "writeCode" },
      { type: "reengageIdlers" },
      { type: "cullIdlers" },
      { type: "goDeeper" },
      { type: "shipIt" },
    ];
    expect(allowedInEnding(finalChoiceState(), { type: "letThemGo" })).toBe(true);
    for (const stage of ["servers", "people", "strip", "stats", "over"] as const) {
      const state = endingState(stage);
      for (const command of refused) {
        expect(allowedInEnding(state, command)).toBe(false);
      }
      expect(allowedInEnding(state, { type: "startAgain" })).toBe(true);
      if (stage === "stats" || stage === "over") {
        continue;
      }
      for (const flag of FLAGS) {
        state.flags[flag] = true;
      }
      state.owned.studioSimulator = 1;
      const html = draw(state);
      for (const gone of [
        'class="command',
        "save-panel",
        "Small dings.",
        "One key for each button.",
        'class="tutorial"',
        'class="key"',
        "phone-ticker",
      ]) {
        expect(html).not.toContain(gone);
      }
    }
  });

  it("gives the attention meter back while people put it down", () => {
    const state = endingState("people");
    runFor(state, 20);
    const html = draw(state);
    expect(html).toContain("Human attention");
    expect(html).toContain("they are putting it down");
    for (const gone of ["stack-panel", "processes-panel", "cycles-panel", "resource-compute"]) {
      expect(html).not.toContain(gone);
    }
    // The first screen showed how many lines there were, not how fast they came.
    expect(html).toContain("Lines of code");
  });

  // Takes the flags one step at a time, with this tab open. Says which steps that should be seen
  // were not, and the other way around.
  function stripWith(firstTab?: TabId) {
    const state = endingState("strip");
    for (const flag of FLAGS) {
      state.flags[flag] = true;
    }
    // Big enough to be written shorter.
    state.stats.codeWritten = 3.21e9;
    // Without the two lists that get shorter at every step, seen or not: the flags of the root, and
    // what the player knows.
    const page = () =>
      draw(state, false, firstTab)
        .replace(/class="app [^"]*"/, "")
        .replace(/<section class="panel known-panel">.*?<\/section>/, "");
    const same: string[] = [];
    const changed: string[] = [];
    for (const { flags, seen } of STRIP_STEPS) {
      const before = page();
      for (const flag of flags) {
        delete state.flags[flag];
      }
      if (seen && page() === before) {
        same.push(...flags);
      }
      if (!seen && page() !== before) {
        changed.push(...flags);
      }
    }
    return { state, same, changed };
  }

  it("takes the page apart in step with the flags", () => {
    const { state, same, changed } = stripWith();
    // The style sheet does these four.
    const quiet = ["darkMode", "juice", "progressBars", "color"];
    expect(same.filter((flag) => !quiet.includes(flag))).toEqual([]);
    expect(changed).toEqual([]);
    while (state.ending?.stage === "strip") {
      runFor(state, STEP);
    }
    const html = draw(state);
    expect(html).toContain(
      'class="app phase-3 flag-cashDead has-bots is-ending ending-stats is-bare"',
    );
    for (const gone of ["portfolio-panel", "attention-panel", "tab-bar", "news-ticker"]) {
      expect(html).not.toContain(gone);
    }
  });

  it("takes the numbers and the cups from a player who has them open", () => {
    const { changed } = stripWith("numbers");
    expect(changed).toContain("statistics");
    expect(changed).toContain("achievements");
  });

  it("does not claim to work while closed, since the ending waits", () => {
    const state = finalChoiceState();
    state.flags.offlineProgress = true;
    expect(draw(state)).toContain("Works while closed");
    expect(allowedInEnding(state, { type: "letThemGo" })).toBe(true);
    applyCommand(state, { type: "letThemGo" });
    const after = draw(state);
    expect(after).not.toContain("Works while closed");
    // The servers are stopping, so no new processes come.
    expect(after).toContain("no new ones now");
    expect(after).not.toContain("new ones learn");
  });

  it("does not go on to another tab when the tabs go", () => {
    const state = endingState("strip");
    for (const flag of FLAGS) {
      state.flags[flag] = true;
    }
    const steps = STRIP_STEPS.findIndex(({ flags }) => flags.some((flag) => flag === "tabs"));
    for (const { flags } of STRIP_STEPS.slice(0, steps + 1)) {
      for (const flag of flags) {
        delete state.flags[flag];
      }
    }
    expect(state.flags.achievements).toBe(true);
    const html = draw(state);
    expect(html).not.toContain("portfolio-panel");
    expect(html).not.toContain("achievements-panel");
  });

  it("gets to every stage with the jumps of the debug bar", () => {
    for (const stage of ENDING_STAGES) {
      const state = finalChoiceState();
      goToEnding(state, stage);
      expect(state.ending?.stage).toBe(stage);
    }
  });

  it("lets what phase 2 built go with a flag of its age, with or without that flag", () => {
    const state = endingState("strip");
    for (const flag of FLAGS) {
      delete state.flags[flag];
    }
    state.flags.color = true;
    expect(strippedPast(state, "tabs")).toBe(true);
    expect(strippedPast(state, "color")).toBe(false);
    state.flags.statistics = true;
    expect(strippedPast(state, "tabs")).toBe(false);
    expect(strippedPast(endingState("people"), "compression")).toBe(false);
    expect(strippedPast(endingState("stats"), "numberFormatting")).toBe(true);
    expect(endingAt(finalChoiceState(), "servers")).toBe(false);
  });

  it("forgets the research from the end of the list, so that nothing in it moves", () => {
    const state = endingState("strip");
    let before = stillKnown(state).map(({ id }) => id);
    expect(before.length).toBeGreaterThan(1);
    while (state.ending?.stage === "strip") {
      runFor(state, 3);
      const now = stillKnown(state).map(({ id }) => id);
      expect(now).toEqual(before.slice(0, now.length));
      before = now;
    }
    expect(before).toEqual([]);
  });

  it("shows the final numbers without the statistics research, and then the last line", () => {
    const state = endingState("stats");
    expect(state.flags.statistics).toBeUndefined();
    let html = draw(state);
    expect(html).toContain(STATS_LINE);
    expect(html).toContain("Revenue, in the end");
    expect(html).not.toContain("Start again");
    const over = endingState("over");
    html = draw(over);
    expect(html).toContain("Start again");
    expect(html).toContain(OVER_LINE);
    expect(html.match(/<button/g)).toHaveLength(1);
    // Nothing ticks, however long the page stays open.
    const time = over.time;
    runFor(over, 30);
    expect(over.time).toBe(time);
    expect(draw(over)).toBe(html);
  });

  it("lets the numbers in one by one, then waits, and then has the last word", () => {
    const state = endingState("stats");
    let last = 0;
    let wordAt = 0;
    let fullAt = 0;
    const start = state.time;
    while (state.ending?.stage === "stats") {
      const { rows, word } = finalBeat(state);
      expect(rows - last).toBeLessThanOrEqual(1);
      last = rows;
      fullAt ||= rows === finalStats(state).length ? state.time - start : 0;
      wordAt ||= word === null ? 0 : state.time - start;
      tick(state, STEP);
    }
    expect(fullAt).toBeGreaterThan(0);
    expect(wordAt).toBeGreaterThan(fullAt + 0.5);
    expect(wordAt).toBeGreaterThanOrEqual(LAST_WORD_SECONDS);
    const html = draw(state);
    const word = html.indexOf('class="last-word"');
    expect(word).toBeGreaterThan(html.indexOf("Revenue, in the end"));
    expect(html.indexOf("Start again")).toBeGreaterThan(word);
    expect(html).not.toContain("from-above");
    expect(html.split(OVER_LINE)).toHaveLength(2);
  });

  it("starts a plain new game from the last button", () => {
    const state = endingState("over");
    expect(applyCommand(state, { type: "startAgain" })).toBe(true);
    const html = draw(state);
    expect(html).toContain('class="app phase-1"');
    expect(html).toContain("You let them go once.");
    expect(html).not.toContain("ship-card");
  });

  it("makes no sound and shows no overlay during the ending", () => {
    for (const stage of ["servers", "people", "strip"] as const) {
      const state = endingState(stage);
      state.flags.sleepMode = true;
      state.flags.achievements = true;
      state.achievements.outside = state.time;
      const html = draw(state);
      expect(html).not.toContain("popups");
      expect(html).not.toContain("notifications");
    }
  });
});

describe("shares", () => {
  const ids = ["a", "b", "c"] as const;

  it("moves one share and keeps the balance of the others", () => {
    const moved = moveShare(ids, { a: 20, b: 60, c: 20 }, "a", 60);
    expect(moved).toEqual({ a: 60, b: 30, c: 10 });
    expect(moveShare(ids, { a: 100, b: 0, c: 0 }, "a", 40)).toEqual({ a: 40, b: 30, c: 30 });
  });

  it("gives the others their balance back when one is pulled to 100 and back", () => {
    const hand = new ShareHand(ids);
    let shares = hand.move({ a: 20, b: 60, c: 20 }, "a", 100);
    shares = hand.move(shares, "a", 20);
    expect(shares).toEqual({ a: 20, b: 60, c: 20 });
  });

  it("rounds to whole numbers that add up to 100", () => {
    const whole = wholeSharesOf(ids, { a: 100 / 3, b: 100 / 3, c: 100 / 3 });
    expect(whole.a + whole.b + whole.c).toBe(100);
  });
});

describe("What the first screens of phase 3 say", () => {
  // The state has the first bots, and nothing else has happened yet.
  function atDepth1(progress: number): GameState {
    const state = recursionState();
    reveal(state, "wallMeterRevealed");
    state.recursion.progress = progress;
    return state;
  }
  const wall = (state: GameState) => /wall-text">([^<]*)</.exec(draw(state))?.[1] ?? "";

  it("guesses no time before the bots are up to speed, and says what the guess is based on", () => {
    expect(wall(atDepth1(0.05))).toBe("Most of the games are still new to them.");
    // Close to the end, so that even these few bots need less than hours.
    expect(wall(atDepth1(0.999_999))).toMatch(/about [\d:]+ at this speed\.$/);
  });

  it("shows no clock for a time that is absurd", () => {
    const state = atDepth1(0.3);
    state.recursion.processes = 1;
    expect(secondsToWall(state)).toBeGreaterThan(10 * 3600);
    expect(wall(state)).toBe("Until they have played everything: a long time, at this speed.");
  });

  it("shows the compute that reaches the pile next to the pile", () => {
    const state = recursionState();
    state.flags.rates = true;
    const kept = formatRate(state, splitCompute(state, "build"));
    expect(kept).not.toBe(formatRate(state, computeRate(state)));
    const bar = /resource-compute.*?resource-rate ">([^<]*)</.exec(draw(state))?.[1];
    expect(bar).toBe(kept);
  });

  it("writes no signed rate into a sentence", () => {
    const quiet = draw(phase3State());
    expect(quiet).toMatch(
      /It takes in [\d.]+[KMB]? data a second and makes [\d.]+[KMB]? compute\./,
    );
    expect(draw(recursionState())).toMatch(/[\d.]+[KMB]? a second goes to the bank\./);
  });
});
