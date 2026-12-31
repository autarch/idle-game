import { renderToString } from "preact-render-to-string";
import { describe, expect, it } from "vitest";
import { phase2State } from "../../../tests/helpers";
import { GATES, type GateDef } from "../../sim/content/gates";
import { derive } from "../../sim/derived";
import { gateInfo } from "../../sim/gates";
import { studioRates } from "../../sim/rates";
import { createInitialState, type GameState } from "../../sim/state";
import { holdAtNextGate, setAttention } from "../debug/jumps";
import { StudioHistory } from "../history";
import { ResearchPanel } from "../phase1/ResearchPanel";
import type { PanelProps } from "../types";
import { AttentionPanel } from "./AttentionPanel";

const [food, upkeep, medicine] = GATES as readonly [GateDef, GateDef, GateDef];

function propsOf(state: GameState): PanelProps {
  const derived = derive(state);
  return {
    state,
    derived,
    rates: studioRates(state, derived),
    game: {},
    studioHistory: new StudioHistory(),
  } as unknown as PanelProps;
}

const plain = (html: string) =>
  html
    .replace(/<[^>]*>/g, " ")
    .replaceAll("&amp;", "&")
    .replace(/\s+/g, " ");

const meter = (state: GameState) => renderToString(<AttentionPanel {...propsOf(state)} />);
const research = (state: GameState) => renderToString(<ResearchPanel {...propsOf(state)} />);

function heldState(built = 0): GameState {
  const state = phase2State();
  for (const { id } of GATES.slice(0, built)) {
    state.owned[id] = 1;
  }
  holdAtNextGate(state);
  return state;
}

describe("the gates next to the meter", () => {
  it("shows the card once it is offered, and not before", () => {
    const state = phase2State();
    setAttention(state, 0.02);
    delete state.milestones.attention5;
    expect(gateInfo(state).next?.offered).toBe(false);
    expect(plain(meter(state))).not.toContain(food.name);

    state.milestones.attention5 = 0;
    const text = plain(meter(state));
    expect(text).toContain(food.name);
    expect(text).toContain(food.why);
    expect(text).toContain(food.description);
  });

  it.each([
    [0, "10%"],
    [1, "25%"],
    [2, "50%"],
  ])("says what the meter waits for, with %i built", (built, level) => {
    const state = heldState(built);
    const { next, held } = gateInfo(state);
    expect(held).toBe(true);
    const html = meter(state);
    expect(plain(html)).toContain(`held at ${level} ${next?.def.held}`);
    expect(html.split('class="gate-mark"')).toHaveLength(2);
  });

  it("says that it needs the Generator", () => {
    const state = heldState();
    expect(plain(meter(state))).not.toContain(food.blockedText);
    delete state.owned.generator;
    expect(plain(meter(state))).toContain(food.blockedText);
  });

  it("has no card and no mark after the last one", () => {
    const state = heldState(2);
    state.owned[medicine.id] = 1;
    const html = meter(state);
    expect(html).not.toContain("<button");
    expect(html).not.toContain("gate-mark");
    expect(plain(html)).toContain("Nothing holds people back now.");
    expect(plain(html)).toContain("The Generator runs food, upkeep and medical care now.");
  });

  it("says nothing of what the Generator runs while the players are let go", () => {
    const state = heldState(2);
    state.owned[medicine.id] = 1;
    state.phase = 3;
    expect(plain(meter(state))).toContain("The Generator runs food");
    state.ending = {} as NonNullable<GameState["ending"]>;
    expect(plain(meter(state))).not.toContain("The Generator runs");
  });
});

describe("the gates and the research", () => {
  it("are not on offer in the research list", () => {
    for (const built of [0, 1, 2]) {
      const state = heldState(built);
      const offered = gateInfo(state).next?.def.name ?? "";
      expect(offered).not.toBe("");
      expect(plain(research(state))).not.toContain(offered);
    }
  });

  it("are in the list of what is done", () => {
    const html = research(heldState(1));
    expect(plain(html.slice(html.indexOf("<details")))).toContain(food.name);
  });
});

describe("the debug jumps", () => {
  it("build the gates below the share they set, and no others", () => {
    const state = createInitialState(1);
    Object.assign(state, phase2State());
    setAttention(state, 0.3);
    expect(state.owned[food.id]).toBe(1);
    expect(state.owned[upkeep.id]).toBe(1);
    expect(state.owned[medicine.id] ?? 0).toBe(0);
  });
});
