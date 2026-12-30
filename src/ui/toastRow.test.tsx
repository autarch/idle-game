import { readFileSync } from "node:fs";
import { renderToString } from "preact-render-to-string";
import { describe, expect, it } from "vitest";
import { phase2State, phase3State, revealedState } from "../../tests/helpers";
import { ACHIEVEMENTS } from "../sim/content/achievements";
import type { GameState } from "../sim/state";
import { App } from "./App";
import { TOASTS_AT_ONCE } from "./phase1/toasts";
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

// Vitest gives an empty text for an imported style sheet, so these come from the disk.
const css = readFileSync("src/ui/style.css", "utf8");
const phase2Css = readFileSync("src/ui/phase2/phase2.css", "utf8");

const draw = (state: GameState) => renderToString(<App state={state} game={game} />);

function withFiveToasts(state: GameState): GameState {
  state.flags.achievements = true;
  state.milestones.achievementsOn = state.time - 1;
  state.achievements = Object.fromEntries(
    ACHIEVEMENTS.slice(0, 5).map(({ id }) => [id, state.time]),
  );
  return state;
}

// The body of the first rule with this selector after `from`.
function ruleIn(sheet: string, selector: string, from = 0): string {
  const start = sheet.indexOf(`${selector} {`, from);
  expect(start, selector).toBeGreaterThan(-1);
  return sheet.slice(start, sheet.indexOf("}", start));
}

describe("The row for toasts on screens that are not wide", () => {
  const PHASES = [revealedState, phase2State, phase3State];

  it("never has more toasts than fit, even when five are earned at once", () => {
    for (const make of PHASES) {
      const html = draw(withFiveToasts(make()));
      expect(html.match(/popup toast/g)).toHaveLength(TOASTS_AT_ONCE);
    }
  });

  it("holds only the toasts, right inside the popups, where the CSS looks for them", () => {
    for (const make of PHASES) {
      const html = draw(withFiveToasts(make()));
      expect(html).toMatch(
        /<div class="corner"><div class="popups"><div role="status"><div class="popup toast">/,
      );
      const row = html.slice(html.indexOf('<div role="status">'));
      expect(row.slice(0, row.lastIndexOf("popup toast"))).not.toMatch(/<(button|input|a) /);
    }
  });

  it("always has one strip of text under it, with or without the news", () => {
    for (const make of PHASES) {
      for (const newsTicker of [false, true]) {
        const state = withFiveToasts(make());
        state.flags.newsTicker = newsTicker;
        const strips = draw(state).match(/class="(phone-ticker|news-ticker)"/g);
        expect(strips).toEqual([
          newsTicker && state.phase > 1 ? 'class="news-ticker"' : 'class="phone-ticker"',
        ]);
      }
    }
  });

  it("is as high as that strip, so that it covers nothing else", () => {
    const block = css.indexOf("/* Everything but the wide layout");
    expect(block).toBeGreaterThan(-1);
    for (const rule of [
      ruleIn(css, ".phone-ticker", block),
      ruleIn(css, '.popups > [role="status"]', block),
      ruleIn(phase2Css, "\n.news-ticker"),
    ]) {
      expect(rule).toMatch(/\bheight: 2rem;/);
    }
  });
});
