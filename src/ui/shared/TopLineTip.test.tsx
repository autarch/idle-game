import { renderToString } from "preact-render-to-string";
import { describe, expect, it } from "vitest";
import { phase2State, revealedState, shipOne } from "../../../tests/helpers";
import { topLine } from "../../sim/breakdown";
import { TOP_LINE_IDS, type TopLineId } from "../../sim/content/topLine";
import { derive } from "../../sim/derived";
import { studioRates } from "../../sim/rates";
import type { GameState } from "../../sim/state";
import { codeKeptRate } from "../../sim/updates";
import { App } from "../App";
import { updateAlone } from "../debug/jumps";
import { formatRate } from "../format";
import type { PanelProps } from "../types";
import { TopLineTip } from "./TopLineTip";

const none = () => {};

function drawTip(state: GameState, id: TopLineId, open = true): string {
  const derived = derive(state);
  const props = { state, derived, rates: studioRates(state, derived), game: {} };
  const tips = {
    open: open ? { id, pinned: true } : null,
    show: none,
    toggle: none,
    leave: none,
    close: none,
  };
  return renderToString(
    <TopLineTip {...(props as unknown as PanelProps)} id={id} name={id} tips={tips} />,
  );
}

const drawApp = (state: GameState) =>
  renderToString(
    <App state={state} game={{ problems: () => [], brokenSave: () => null } as never} />,
  );

describe("TopLineTip", () => {
  it("is nowhere until the research is done", () => {
    const state = shipOne(revealedState());
    expect(drawTip(state, "cash")).toBe("");
    expect(drawApp(state)).not.toContain("tip-button");
    state.flags.tooltips = true;
    expect(drawApp(state).split('aria-label="About ').length - 1).toBe(6);
  });

  it("is only a button until it is asked", () => {
    const state = shipOne(revealedState());
    state.flags.tooltips = true;
    const html = drawTip(state, "cash", false);
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain("tip-card");
  });

  it("describes the button with the card, for a screen reader", () => {
    const state = shipOne(revealedState());
    state.flags.tooltips = true;
    const html = drawTip(state, "cash");
    const id = /aria-describedby="([^"]+)"/.exec(html)?.[1];
    expect(id).toBeDefined();
    expect(html).toContain(`id="${id}"`);
  });

  it("has the rate of the bar as its total, also with automatic updates on", () => {
    const state = shipOne(revealedState());
    state.flags.tooltips = true;
    state.flags.rates = true;
    state.owned.programmer = 5;
    updateAlone(state);
    const derived = derive(state);
    const kept = codeKeptRate(state, derived);
    expect(kept).toBeLessThan(studioRates(state, derived).code);
    const text = formatRate(state, kept);
    expect(drawTip(state, "code")).toContain(`<td>${text}</td></tr></tfoot>`);
    expect(drawApp(state)).toContain(`<span class="resource-rate ">${text}</span>`);
  });

  it("is never squeezed, whatever the page does to its names", () => {
    const state = shipOne(revealedState());
    state.flags.tooltips = true;
    state.flags.compression = true;
    state.owned.programmer = 5;
    expect(drawTip(state, "code")).toContain(">Total<");
    expect(drawApp(state)).toContain('aria-label="About Lines of code"');
  });

  it("has a row for each factor of each number, and never a broken one", () => {
    const state = phase2State();
    state.flags.tooltips = true;
    state.owned.gpu = 5;
    const derived = derive(state);
    for (const id of TOP_LINE_IDS) {
      const line = topLine(state, id, derived);
      const html = drawTip(state, id);
      if (line === undefined) {
        expect(html).toBe("");
        continue;
      }
      expect(html).toContain(line.about.replaceAll("&", "&amp;").replaceAll("<", "&lt;"));
      const rows = html.split("<tr").length - 1;
      // The card can leave out a factor that is too close to nothing to show.
      expect(rows, id).toBeLessThanOrEqual(line.factors.length === 0 ? 0 : line.factors.length + 1);
      expect(html, id).not.toMatch(/NaN|undefined|Infinity/);
    }
  });

  it("leaves out what would show as nothing, and writes the total like its factors", () => {
    const state = phase2State();
    state.flags.tooltips = true;
    const line = topLine(state, "goodwill");
    const html = drawTip(state, "goodwill");
    expect(html).toContain(`<td>${line?.rate.toFixed(1)}</td></tr></tfoot>`);
    for (const id of TOP_LINE_IDS) {
      expect(drawTip(state, id), id).not.toMatch(
        /<td>(x1(\.0+)?|[+-]\$?0(\.0+)?(\/s)?)<\/td><\/tr><(tr|\/tbody)/,
      );
    }
  });
});
