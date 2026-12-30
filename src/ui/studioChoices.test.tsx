import { renderToString } from "preact-render-to-string";
import { describe, expect, it } from "vitest";
import { phase2State, revealedState, shipOne } from "../../tests/helpers";
import { EVENTS } from "../sim/content/events";
import { MACHINES } from "../sim/content/generator";
import { CRUNCH_SOLO_START_BELOW } from "../sim/content/work";
import { derive } from "../sim/derived";
import { designInfo } from "../sim/platform";
import { recommendedResearch } from "../sim/purchases";
import { studioRates, updateCode } from "../sim/rates";
import type { GameState, OpenEvent } from "../sim/state";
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
import type { PanelProps } from "./types";

function draw(state: GameState, Panel: (props: PanelProps) => unknown): string {
  const derived = derive(state);
  const studioHistory = { recent: () => [] };
  const props = { state, derived, rates: studioRates(state, derived), game: {}, studioHistory };
  const Component = Panel as (props: PanelProps) => preact.JSX.Element;
  return renderToString(<Component {...(props as unknown as PanelProps)} />);
}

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

describe("buy x10", () => {
  it("is on every machine", () => {
    const state = phase2State();
    const visible = MACHINES.filter((def) => def.visibleWhen(state));
    state.flags.bulkBuy = true;
    const html = draw(state, MachinePanel);
    for (const { name } of visible) {
      expect(html).toMatch(new RegExp(`10: ${name},`));
    }
    delete state.flags.bulkBuy;
    expect(draw(state, MachinePanel)).not.toContain("x10");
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
