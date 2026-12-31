import { renderToString } from "preact-render-to-string";
import { describe, expect, it } from "vitest";
import { phase2State, revealedState, shipOne } from "../../tests/helpers";
import { EVENTS } from "../sim/content/events";
import { AUTO_UPDATE_ADVICE } from "../sim/content/games";
import { MACHINES } from "../sim/content/generator";
import type { RepeatableDef } from "../sim/content/types";
import { CRUNCH_SOLO_START_BELOW } from "../sim/content/work";
import { derive } from "../sim/derived";
import { designInfo } from "../sim/platform";
import { maxAffordable, recommendedResearch, repeatableCost } from "../sim/purchases";
import { studioRates, updateCode } from "../sim/rates";
import type { GameState, OpenEvent } from "../sim/state";
import { autoUpdateInfo } from "../sim/updates";
import { formatCost } from "./format";
import { CrunchPanel } from "./phase1/CrunchPanel";
import { GamesPanel } from "./phase1/GamesPanel";
import { ResearchPanel } from "./phase1/ResearchPanel";
import { StaffPanel } from "./phase1/StaffPanel";
import { AutomationPanel } from "./phase2/AutomationPanel";
import { DesignSection } from "./phase2/Design";
import { EventCard } from "./phase2/EventCard";
import { MachinePanel } from "./phase2/MachinePanel";
import { PortfolioPanel } from "./phase2/PortfolioPanel";
import { StatisticsPanel } from "./phase2/StatisticsPanel";
import { press } from "./testButtons";
import type { PanelProps } from "./types";

type Panel = (props: PanelProps) => unknown;

function element(state: GameState, panel: Panel, game: unknown) {
  const derived = derive(state);
  const studioHistory = { recent: () => [] };
  const props = { state, derived, rates: studioRates(state, derived), game, studioHistory };
  const Component = panel as (props: PanelProps) => preact.JSX.Element;
  return <Component {...(props as unknown as PanelProps)} />;
}

const draw = (state: GameState, panel: Panel): string => renderToString(element(state, panel, {}));

describe("regulars", () => {
  it("are named next to the games that have some", () => {
    const state = shipOne(revealedState());
    const [game] = state.games;
    if (game === undefined) {
      throw new Error("no game");
    }
    expect(draw(state, GamesPanel)).not.toContain("% regulars");
    game.kept = 0.25;
    expect(draw(state, GamesPanel)).toContain("25% regulars");
    expect(draw(state, GamesPanel)).toContain("costs x2 the last one");
  });
});

describe("automatic updates", () => {
  function withUpdates(): GameState {
    const state = shipOne(revealedState());
    state.owned.autoUpdates = 1;
    state.autoUpdate.on = true;
    return state;
  }

  it("shows the switch and the share only after the research", () => {
    expect(draw(shipOne(revealedState()), GamesPanel)).not.toContain("Automatic updates");
    const state = withUpdates();
    state.autoUpdate.share = 40;
    const html = draw(state, GamesPanel);
    expect(html).toContain("use up to 40% of new code");
    expect(html).toContain('type="range"');
  });

  it("gives the advice of the sim, how it picks, and how many regulars there are", () => {
    const state = withUpdates();
    const html = draw(state, GamesPanel);
    const { advice } = autoUpdateInfo(state, derive(state));
    expect(html).toContain(AUTO_UPDATE_ADVICE[advice]);
    expect(html).toContain("the stalest game goes first");
    expect(html).toContain("Regulars: <b>0%</b>");
  });

  it("says what the code is for, or that there is nothing to update", () => {
    const state = withUpdates();
    expect(draw(state, GamesPanel)).toContain("No game is worth an update");
    const [game] = state.games;
    if (game === undefined) {
      throw new Error("no game");
    }
    game.freshness = 0.1;
    game.players = 5000;
    const cost = Math.ceil(updateCode(game, derive(state)));
    const html = draw(state, GamesPanel);
    expect(html).toContain(`Next: ${game.name}`);
    expect(html).toContain(`of ${cost} lines`);
  });

  it("has no slider while it is off, and is gone once the factory runs", () => {
    const state = withUpdates();
    state.autoUpdate.on = false;
    expect(draw(state, GamesPanel)).not.toContain('type="range"');
    state.phase = 2;
    state.owned.buildServer = 1;
    expect(draw(state, GamesPanel)).not.toContain("Automatic updates");
  });
});

describe("design", () => {
  function withDesigners(designers: number): GameState {
    const state = phase2State();
    state.owned.buildServer = 1;
    state.owned.programmer = 20;
    state.owned.designer = designers;
    state.milestones.designRevealed = 0;
    return state;
  }

  it("waits for its milestone", () => {
    const state = withDesigners(5);
    delete state.milestones.designRevealed;
    expect(draw(state, DesignSection)).toBe("");
    expect(draw(state, StaffPanel)).not.toContain("One more now");
  });

  it("only gives advice when the player is clearly off", () => {
    const few = draw(withDesigners(0), DesignSection);
    expect(few).toContain("Hire designers.");
    expect(draw(withDesigners(5000), DesignSection)).toContain("Hire programmers.");
    const right = [...Array(200).keys()]
      .map(withDesigners)
      .find((state) => Math.abs(designInfo(state).coverage - 1) < 0.2);
    expect(right).toBeDefined();
    if (right !== undefined) {
      expect(draw(right, DesignSection)).not.toContain("Hire ");
    }
  });

  it("compares one more of each next to where they are hired", () => {
    expect(draw(withDesigners(5), StaffPanel).split("One more now").length - 1).toBe(2);
  });

  it("says when the Generator does it, and stops asking for people", () => {
    const state = withDesigners(0);
    state.owned.generator = 1;
    state.owned.generatorDesign = 1;
    const html = draw(state, DesignSection);
    expect(html).toContain("The Generator designs the games now.");
    expect(html).not.toContain("Hire ");
  });
});

describe("hiring focus", () => {
  it("waits for its milestone, and marks the one that is chosen", () => {
    const state = phase2State();
    state.owned.buildServer = 1;
    state.owned.hrDepartment = 1;
    delete state.milestones.hiringFocusRevealed;
    expect(draw(state, AutomationPanel)).not.toContain("Who HR looks for");
    state.milestones.hiringFocusRevealed = 0;
    state.hiringFocus = "designers";
    const html = draw(state, AutomationPanel);
    expect(html).toContain("Who HR looks for");
    expect(html).toMatch(/aria-pressed="true"[^>]*>(<[^>]*>)*More design/);
  });
});

describe("buy max", () => {
  function withMachines(): GameState {
    const state = phase2State();
    state.owned.dataCenter = 1;
    state.flags.bulkBuy = true;
    return state;
  }

  const disabledMax = /<button[^>]*class="command buy buy-max"[^>]*aria-disabled="true"/g;

  it("says how many and for how much, and buys that many", () => {
    const state = withMachines();
    state.resources.cash = 1e8;
    const { count, cost } = maxAffordable(state, "gpu");
    expect(count).toBeGreaterThan(1);
    const html = draw(state, MachinePanel);
    expect(html).toContain(`Max x${count}<small>${formatCost(state, cost)}`);
    expect(
      press((game) => element(state, MachinePanel, game), new RegExp(`max: ${count} `)),
    ).toEqual([{ type: "buyRepeatable", id: "gpu", count }]);
  });

  it("stays in its place, disabled, when there is not enough for two", () => {
    const state = withMachines();
    state.resources.cash = 0;
    const visible = MACHINES.filter((def) => def.visibleWhen(state));
    expect(visible.length).toBeGreaterThan(0);
    const html = draw(state, MachinePanel);
    expect(html.match(disabledMax)).toHaveLength(visible.length);
    expect(html).not.toMatch(/Max x\d/);
    expect(draw(state, StaffPanel)).toMatch(disabledMax);
    const one = repeatableCost(state, MACHINES[0] as RepeatableDef, 1);
    state.resources.cash = one.cash ?? 0;
    expect(maxAffordable(state, "gpu").count).toBe(1);
    expect(draw(state, MachinePanel)).not.toMatch(/Max x\d/);
  });

  it("is not there before the research", () => {
    const state = phase2State();
    delete state.flags.bulkBuy;
    expect(draw(state, MachinePanel)).not.toContain("buy-max");
    expect(draw(state, StaffPanel)).not.toContain("buy-max");
  });
});

describe("recommended research", () => {
  it("marks one item, the way a store would", () => {
    const state = shipOne(revealedState());
    expect(draw(state, ResearchPanel)).not.toContain("Recommended for you");
    state.flags.recommended = true;
    expect(recommendedResearch(state)).toBeDefined();
    expect(draw(state, ResearchPanel).split("Recommended for you").length - 1).toBe(1);
  });
});

describe("crunch alone", () => {
  it("says why it can't start again yet", () => {
    const state = shipOne(revealedState());
    expect(draw(state, CrunchPanel)).toContain("only you here");
    state.crunch = true;
    expect(draw(state, CrunchPanel)).toContain("Go to bed");
    expect(draw(state, CrunchPanel)).not.toContain("Send them home");
    state.crunch = false;
    state.tiredness = 0.9;
    expect(draw(state, CrunchPanel)).toContain(
      `Rest until tiredness is down to ${CRUNCH_SOLO_START_BELOW * 100}%`,
    );
    state.owned.programmer = 1;
    expect(draw(state, CrunchPanel)).toContain("Tired staff quit during crunch.");
  });

  it("is about the machines when nobody is left who writes or designs", () => {
    const state = shipOne(revealedState());
    Object.assign(state.owned, { programmer: 0, designer: 0, qa: 2, autoCoder: 5 });
    expect(draw(state, CrunchPanel)).toContain("crunch runs the machines hot");
    expect(draw(state, CrunchPanel)).toContain("tired staff quit");
    state.crunch = true;
    expect(draw(state, CrunchPanel)).toContain("Let them cool down");
    expect(draw(state, CrunchPanel)).not.toContain("Send them home");
    state.owned.designer = 1;
    expect(draw(state, CrunchPanel)).toContain("Send them home");
    expect(draw(state, CrunchPanel)).not.toContain("machines");
  });
});

describe("what the new sim text needs", () => {
  it("shows the wording of this event, and the usual one for an old save", () => {
    const state = phase2State();
    const def = EVENTS[0];
    if (def === undefined) {
      throw new Error("no events");
    }
    const event = { id: 1, event: def.id, openedAt: 0, answerBy: 60, text: "The moon is down." };
    const card = (open: OpenEvent) => (props: PanelProps) => <EventCard {...props} event={open} />;
    const html = draw(state, card(event));
    expect(html).toContain("The moon is down.");
    const { text: _, ...old } = event;
    expect(draw(state, card(old))).not.toContain("The moon is down.");
  });

  it("has a prompt for the themes once the library is there", () => {
    const state = phase2State();
    state.owned.buildServer = 1;
    expect(draw(state, PortfolioPanel)).not.toContain("Prompt for");
    state.owned.promptLibrary = 1;
    state.flags.prompts = true;
    expect(draw(state, PortfolioPanel)).toContain("Prompt for");
  });

  it("counts what was spent, and updated, without asking", () => {
    const state = phase2State();
    state.flags.statistics = true;
    state.stats.automationSpent = 5000;
    expect(draw(state, StatisticsPanel)).toContain("Spent without asking you");
  });
});
