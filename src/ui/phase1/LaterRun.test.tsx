import { renderToString } from "preact-render-to-string";
import { describe, expect, it } from "vitest";
import { finalChoiceState, revealedState, runFor } from "../../../tests/helpers";
import { applyCommand } from "../../sim/commands";
import { KEEPSAKES } from "../../sim/content/keepsakes";
import { keepsakeInfo } from "../../sim/keepsakes";
import { createInitialState, type GameState } from "../../sim/state";
import { App } from "../App";
import { press } from "../testButtons";
import type { GameHandle } from "../types";
import { Ghost } from "./Ghost";
import { Keepsakes } from "./Keepsakes";

const quiet = { problems: () => [], brokenSave: () => null } as unknown as GameHandle;
const drawApp = (state: GameState) => renderToString(<App state={state} game={quiet} />);

// What a person reads, without the tags.
const words = (html: string) => html.replace(/<[^>]*>/g, "");

function laterRun(): GameState {
  const state = finalChoiceState();
  if (!applyCommand(state, { type: "shipIt" })) {
    throw new Error("the game did not ship");
  }
  return state;
}

describe("the keepsake", () => {
  it("is not in a first run", () => {
    expect(drawApp(createInitialState(1))).not.toContain("keepsake");
    expect(drawApp(revealedState())).not.toContain("keepsake");
  });

  it("shows each option with its price", () => {
    const state = laterRun();
    const { title, prompt, options } = keepsakeInfo(state);
    const html = words(drawApp(state));
    expect(options.length).toBeGreaterThan(1);
    expect(html).toContain(title);
    expect(html).toContain(prompt);
    for (const { name } of options) {
      expect(html).toContain(name);
    }
    expect(html.match(/The price: /g)).toHaveLength(options.length);
    expect(html).not.toContain("You kept one thing: ");
  });

  it("sends the one that was picked", () => {
    const state = laterRun();
    const sent = press(
      (game) => <Keepsakes state={state} game={game} />,
      `Keep ${KEEPSAKES.prices.name}`,
    );
    expect(sent).toEqual([{ type: "chooseKeepsake", id: "prices" }]);
  });

  it("goes away with the pick, and leaves its name in the footer", () => {
    const state = laterRun();
    expect(applyCommand(state, { type: "chooseKeepsake", id: "team" })).toBe(true);
    const html = drawApp(state);
    expect(html).not.toContain("keepsake-list");
    expect(words(html)).toContain(`You kept one thing: ${KEEPSAKES.team.name}.`);
  });

  it("goes away when the first game ships", () => {
    const state = laterRun();
    state.resources.code = 1e6;
    expect(applyCommand(state, { type: "shipGame" })).toBe(true);
    const html = drawApp(state);
    expect(html).not.toContain("keepsake-list");
    expect(html).not.toContain("You kept one thing");
  });

  it("does not come after the quiet ending", () => {
    const state = finalChoiceState();
    applyCommand(state, { type: "letThemGo" });
    runFor(state, 600);
    expect(applyCommand(state, { type: "startAgain" })).toBe(true);
    expect(drawApp(state)).not.toContain("keepsake");
  });
});

describe("the ghost", () => {
  // The last run had its first game after 100 seconds and auto coders after 200.
  function racing(): GameState {
    const state = laterRun();
    state.flags.ghost = true;
    state.legacy.lastMilestones = { firstGame: 100, coderRevealed: 200 };
    return state;
  }
  const at = (state: GameState, id: string, seconds: number) => {
    (state.milestones as Record<string, number>)[id] = seconds;
    state.playedAt[id] = seconds;
  };
  const draw = (state: GameState) => words(renderToString(<Ghost state={state} />));

  it("is not there without the research", () => {
    const state = racing();
    delete state.flags.ghost;
    expect(draw(state)).toBe("");
    expect(drawApp(state)).not.toContain('class="ghost"');
  });

  it("says how far ahead this run is", () => {
    const state = racing();
    at(state, "firstGame", 70);
    expect(draw(state)).toContain("0:30 ahead of your last run");
    expect(draw(state)).toMatch(/Next in 3:\d\d: \S/);
    expect(drawApp(state)).toContain('class="ghost"');
  });

  it("says how far behind this run is", () => {
    const state = racing();
    at(state, "firstGame", 165);
    expect(draw(state)).toContain("1:05 behind your last run");
  });

  it("has a line before the first step, and after the last one", () => {
    const state = racing();
    expect(draw(state)).toContain("Racing your last run");
    expect(draw(state)).toContain("not yet");
    at(state, "firstGame", 100);
    expect(draw(state)).toContain("Level with your last run");
    at(state, "coderRevealed", 190);
    expect(draw(state)).toContain("You have done all that it did");
    expect(draw(state)).not.toContain("not yet");
  });
});
