import { renderToString } from "preact-render-to-string";
import { describe, expect, it } from "vitest";
import { finalChoiceState, phase2State } from "../../../tests/helpers";
import { applyCommand } from "../../sim/commands";
import type { PitchKindId, ThemeId } from "../../sim/content/ids";
import { derive } from "../../sim/derived";
import { pitchInfo } from "../../sim/pitches";
import { studioRates } from "../../sim/rates";
import type { GameState } from "../../sim/state";
import { App } from "../App";
import { pitchReady } from "../debug/jumps";
import { press } from "../testButtons";
import type { GameHandle, PanelProps } from "../types";
import { PitchSection } from "./Pitches";

function section(state: GameState, game: unknown = {}) {
  const derived = derive(state);
  const props = { state, derived, rates: studioRates(state, derived), game };
  return <PitchSection {...(props as unknown as PanelProps)} />;
}

const draw = (state: GameState) => renderToString(section(state));

const drawApp = (state: GameState) =>
  renderToString(
    <App state={state} game={{ problems: () => [], brokenSave: () => null } as never} />,
  );

function working(): GameState {
  const state = phase2State();
  state.owned.buildServer = 1;
  state.owned.designer = 10;
  delete state.owned.generatorDesign;
  state.pitch.offer = null;
  state.pitch.progress = 0.5;
  return state;
}

const option = (kind: PitchKindId, theme: ThemeId | null = null) => ({
  kind,
  theme,
  title: `The ${kind} one`,
  text: `A joke about ${kind}.`,
});

function waiting(): GameState {
  const state = working();
  state.resources.ideas = 1e9;
  state.resources.bugs = 1000;
  state.grudge = 10;
  state.pitch.offer = {
    options: [option("sequel", "cats"), option("polish"), option("tieIn")],
    at: state.time,
    redrawn: false,
  };
  return state;
}

describe("pitches", () => {
  it("are nowhere until the factory runs", () => {
    const state = working();
    delete state.owned.buildServer;
    expect(draw(state)).toBe("");
  });

  it("show how far the next one is", () => {
    const html = draw(working());
    expect(html).toContain('aria-valuenow="50"');
    expect(html).toMatch(/Next pitch in \d+:\d\d/);
    expect(html).not.toContain("Pick this");
  });

  it("say so when nobody works on one", () => {
    const state = working();
    state.owned.designer = 0;
    const html = draw(state);
    expect(html).toContain("Nobody works on a pitch. Hire designers.");
    expect(html).not.toContain("Infinity");
  });

  it("are three cards that say what is good and what is bad without color", () => {
    const state = waiting();
    const html = draw(state);
    expect(html.split("Pick this").length - 1).toBe(3);
    for (const text of ["Sequel", "Polish pass", "Licensed tie-in", "A joke about polish."]) {
      expect(html).toContain(text);
    }
    const text = html.replace(/<[^>]*>/g, "");
    expect(text).toMatch(/Good: New Cats games, for about \S+ more players/);
    expect(text).toContain("Bad: +25% flood in Cats");
    expect(text).toContain("Good: -600 bugs");
    expect(text).toContain("Good: +4 goodwill");
    expect(text).toContain("Bad: -5 goodwill");
    expect(text).toMatch(/Cats is (cold|cool|fine|warm|hot) x\d\.\d right now/);
    expect(text).toMatch(/Bugs [a-z ]+ right now\./);
    expect(text).toContain("A pitch waits as long as it takes.");
  });

  it("do not promise to fix bugs that are not there", () => {
    // Less than one bug counts as none, since the number would be cut to 0.
    for (const bugs of [0, 0.84, 1.2, 1.6]) {
      const state = waiting();
      state.resources.bugs = bugs;
      const html = draw(state);
      expect(html).toContain("There are no bugs to fix");
      expect(html).not.toMatch(/[+-]0 bugs/);
    }
  });

  it("do not promise goodwill to a studio that nobody is cross with", () => {
    const state = waiting();
    state.grudge = 0;
    const text = draw(state).replace(/<[^>]*>/g, "");
    expect(text).toContain("there is nothing to forgive");
    expect(text).not.toMatch(/Good: \+\d+ goodwill/);
    state.grudge = 2;
    expect(draw(state).replace(/<[^>]*>/g, "")).toContain("Good: +2 goodwill");
  });

  it("say so when a sequel would cost players in a crowded theme", () => {
    const state = waiting();
    // Nobody writes code in this studio, so the sequel adds its crowding and no games.
    state.portfolio.themes.cats.stock = 1e4;
    const text = draw(state).replace(/<[^>]*>/g, "");
    expect(text).toMatch(/New Cats games, but about \S+ fewer players/);
  });

  it("send the command for the card that was pressed", () => {
    const state = waiting();
    const page = (game: GameHandle) => section(state, game);
    expect(press(page, "Pick The polish one")).toEqual([{ type: "answerPitch", index: 1 }]);
    expect(press(page, "Pick The tieIn one")).toEqual([{ type: "answerPitch", index: 2 }]);
  });

  it("can be sent back for other ideas only once", () => {
    const state = waiting();
    const button = /<button[^>]*aria-disabled="true"[^>]*>(<[^>]*>)*Ask for other ideas/;
    expect(draw(state)).not.toMatch(button);
    expect(applyCommand(state, { type: "redrawPitch" })).toBe(true);
    const html = draw(state);
    expect(html).toMatch(button);
    expect(html).toContain("These are the ideas they have.");
  });

  it("show the switch and the countdown of the Generator once it can answer", () => {
    const state = waiting();
    expect(draw(state)).not.toContain("The Generator picks");
    state.owned.generatorDesign = 1;
    state.pitch.auto = true;
    state.pitch.waited = 10;
    const html = draw(state);
    expect(html).toContain("The Generator picks in 0:20.");
    expect(html).toContain("50% of the good");
    expect(html).not.toContain("as long as it takes");
    const page = (game: GameHandle) => section(state, game);
    expect(press(page, "The Generator picks")).toEqual([{ type: "setPitchAuto", on: false }]);
    state.pitch.auto = false;
    expect(draw(state)).not.toContain("picks in");
  });

  it("mark the tab they are on while one waits", () => {
    const state = waiting();
    state.flags.tabs = true;
    expect(drawApp(state)).toContain("a pitch waits");
    state.pitch.offer = null;
    expect(drawApp(state)).not.toContain("a pitch waits");
  });

  it("are gone in the ending", () => {
    const state = finalChoiceState();
    state.pitch.offer = waiting().pitch.offer;
    applyCommand(state, { type: "letThemGo" });
    expect(state.ending).not.toBeNull();
    expect(draw(state)).toBe("");
    expect(drawApp(state)).not.toContain("a pitch waits");
  });

  it("can be made ready from the debug bar", () => {
    const state = phase2State();
    // A designer who is not paid does not pitch.
    state.resources.cash = 1e6;
    pitchReady(state);
    expect(pitchInfo(state).options).toHaveLength(3);
  });
});
