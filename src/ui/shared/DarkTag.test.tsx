import { renderToString } from "preact-render-to-string";
import { describe, expect, it } from "vitest";
import { phase2State } from "../../../tests/helpers";
import { ONE_OFFS } from "../../sim/content";
import { GATE_IDS } from "../../sim/content/gates";
import { DARK_PATTERN_IDS, PLATFORM_DARK_PATTERN_IDS, PLEDGE_ID } from "../../sim/content/ids";
import type { OneOffDef } from "../../sim/content/types";
import { derive } from "../../sim/derived";
import { studioRates } from "../../sim/rates";
import type { GameState } from "../../sim/state";
import { ResearchPanel } from "../phase1/ResearchPanel";
import { Roadmap } from "../phase2/ResearchExtras";
import type { PanelProps } from "../types";
import { DARK_MEANING } from "./DarkTag";

const DARK = [...DARK_PATTERN_IDS, ...PLATFORM_DARK_PATTERN_IDS].sort();

function drawResearch(state: GameState): string {
  const derived = derive(state);
  const props = { state, derived, rates: studioRates(state, derived), game: {} };
  return renderToString(<ResearchPanel {...(props as unknown as PanelProps)} />);
}

function ownAllBut(...ids: string[]): GameState {
  const state = phase2State();
  state.owned = {};
  for (const { id } of ONE_OFFS) {
    if (!ids.includes(id)) {
      state.owned[id] = 1;
    }
  }
  return state;
}

// The ids of the research whose entry has the mark, of all that are in the text.
function marked(html: string, defs: readonly OneOffDef[] = ONE_OFFS): string[] {
  const entries = html.split("<li").slice(1);
  return defs
    .filter(({ name }) =>
      entries.some((entry) => {
        const text = entry.replace(/<[^>]*>/g, "|").replaceAll("&amp;", "&");
        return text.includes(`|${name}`) && entry.includes('class="dark-tag"');
      }),
    )
    .map(({ id }) => id)
    .sort();
}

describe("the mark on dark patterns", () => {
  it("is on each one that can be bought, and on no other research", () => {
    const seen: string[] = [];
    for (const def of ONE_OFFS) {
      const state = ownAllBut(def.id, PLEDGE_ID);
      // A gate is bought next to the meter and not in this list.
      if (def.id === PLEDGE_ID || GATE_IDS.includes(def.id) || !def.visibleWhen(state)) {
        continue;
      }
      const list = drawResearch(state).split("<details")[0] ?? "";
      expect(list).toContain("project-name");
      expect(list.includes('class="dark-tag"'), def.id).toBe(DARK.some((id) => id === def.id));
      seen.push(def.id);
    }
    expect(seen).toEqual(expect.arrayContaining(DARK));
  });

  it("is on the same ones in the list of what is done", () => {
    expect(marked(drawResearch(ownAllBut()))).toEqual(DARK);
  });

  it("is on the ones that the pledge rules out", () => {
    const html = drawResearch(ownAllBut(...DARK));
    expect(html).toContain("Not for you");
    expect(marked(html)).toEqual(DARK);
  });

  it("is on the same ones in the roadmap", () => {
    const state = phase2State();
    const found = ONE_OFFS.filter((def) =>
      renderToString(<Roadmap state={state} coming={[def]} />).includes('class="dark-tag"'),
    );
    expect(found.map(({ id }) => id).sort()).toEqual(DARK);
  });

  it("is explained once, until the player has bought one", () => {
    const notes = (state: GameState) =>
      drawResearch(state).split(`class="dark-note">${DARK_MEANING}`).length - 1;
    expect(notes(ownAllBut(...DARK, PLEDGE_ID))).toBe(1);
    expect(notes(ownAllBut("lootBoxes", PLEDGE_ID))).toBe(0);
  });
});
