import { renderToString } from "preact-render-to-string";
import { beforeAll, describe, expect, it } from "vitest";
import { recursionState, runFor } from "../../../tests/helpers";
import { charterInfo } from "../../sim/charters";
import { applyCommand } from "../../sim/commands";
import { CHARTER_WAIT_SECONDS, CHARTERS } from "../../sim/content/charters";
import type { CharterId } from "../../sim/content/ids";
import { MILESTONES } from "../../sim/content/milestones";
import { derive } from "../../sim/derived";
import { descend } from "../../sim/stack";
import type { GameState } from "../../sim/state";
import { App } from "../App";
import { goToEnding } from "../debug/jumps";
import { formatClock } from "../format";
import { press } from "../testButtons";
import type { GameHandle, PanelProps, TabId } from "../types";
import { CharterDrafts, CharterSection } from "./Charters";

// Both places where the page says something about charters: the drafts in the middle of the page,
// and the line in the stack.
const section = (state: GameState, game: unknown = {}) => {
  const props = { state, game, derived: derive(state) } as unknown as PanelProps;
  return (
    <>
      <CharterDrafts {...props} />
      <CharterSection {...props} />
    </>
  );
};
const draw = (state: GameState) => renderToString(section(state));

const quiet = { problems: () => [], brokenSave: () => null } as unknown as GameHandle;
const drawApp = (state: GameState, firstTab?: TabId) =>
  renderToString(<App state={state} game={quiet} firstTab={firstTab} />);

// What a person reads, without the tags.
const words = (html: string) => html.replace(/<[^>]*>/g, "");

function deep(prestige = true): GameState {
  const state = recursionState();
  if (prestige) {
    state.owned.studioPrestige = 1;
    state.flags.prestige = true;
  }
  state.recursion.nextMessageAt = Infinity;
  while (state.recursion.depth < 4) {
    descend(state, true);
  }
  for (const { id } of MILESTONES) {
    state.milestones[id] ??= state.time;
  }
  runFor(state, 5);
  return state;
}

function waiting(...kinds: CharterId[]): GameState {
  const state = deep();
  const { recursion } = state;
  recursion.skill = 0.5;
  recursion.wary = 0.3;
  const quarter = recursion.processes / 4;
  recursion.processes -= quarter;
  recursion.idlers += quarter;
  recursion.progress = 1;
  recursion.charter = {
    offer: {
      options: kinds.map((kind) => ({ kind, text: `A joke about ${kind}.` })),
      at: state.time,
      wary: 0.6,
    },
    waited: 0,
    owed: 0,
  };
  return state;
}

describe("charters", () => {
  it("are nowhere before prestige", () => {
    const state = deep(false);
    state.recursion.progress = 1;
    expect(words(draw(state))).toBe("");
    const page = words(drawApp(state));
    expect(page).toContain("It is waiting for you.");
    // The research that brings them may already talk about them.
    expect(page).not.toMatch(/charter from you|A charter for|Sign this/);
  });

  it("say what the deepest layer runs on while nothing is asked", () => {
    const state = deep();
    expect(words(draw(state))).toContain("Depth 4 is a plain layer.");
    expect(draw(state)).not.toContain("Sign this");
  });

  it("put three drafts on the table, with a clock that says what happens at the end", () => {
    const state = waiting("crunch", "greedy", "hit");
    state.recursion.charter.waited = 5;
    const html = words(draw(state));
    expect(html).toContain("A charter for depth 5");
    expect(html.match(/Sign this/g)).toHaveLength(3);
    for (const kind of ["crunch", "greedy", "hit"] as const) {
      expect(html).toContain(CHARTERS[kind].name);
      expect(html).toContain(`A joke about ${kind}.`);
    }
    expect(html).toContain(`unsigned in ${formatClock(CHARTER_WAIT_SECONDS - 5)}, it starts plain`);
    // Good and bad are told apart by more than their color.
    expect(html).toContain("Good:");
    expect(html).toContain("Bad:");
  });

  it("says something about each effect of every charter", () => {
    for (const kind of Object.keys(CHARTERS) as CharterId[]) {
      const html = words(draw(waiting(kind)));
      expect(html, kind).toContain("Sign this");
      expect(html, kind).not.toMatch(/undefined|NaN|Infinity|null/);
      // Every bad effect is on the card as bad, and nothing good is called bad.
      const effects = charterInfo(waiting(kind)).options[0]?.effects ?? [];
      const count = (mark: string) => html.split(mark).length - 1;
      expect(count("Bad: "), kind).toBe(effects.filter(({ good }) => !good).length);
      expect(count("Good: "), kind).toBeLessThanOrEqual(effects.filter(({ good }) => good).length);
      expect(count("Good: ") + count("Bad: "), kind).toBeGreaterThan(0);
    }
  });

  it("does not say that clean hands forgive what the crowd saw after the drafts came", () => {
    // Nothing to forgive when it was drafted, and then the player ended some of them.
    const state = waiting("clean");
    const drafted = (game: GameState, wary: number) => {
      if (game.recursion.charter.offer !== null) {
        game.recursion.charter.offer.wary = wary;
      }
    };
    drafted(state, 0);
    state.recursion.wary = 0.455;
    const fresh = words(draw(state));
    expect(fresh).toContain("It does not forgive what they saw after it was drafted.");
    expect(fresh).not.toContain("as wary as they can get");
    expect(fresh).not.toContain("They forget, and stop playing");

    // Some of it was there at the draft, and that part goes.
    const some = waiting("clean");
    drafted(some, 0.5);
    some.recursion.wary = 0.9;
    expect(words(draw(some))).toMatch(/They forget some of it: \d+% worse now, \d+% worse after/);
  });

  it("does not call it a gain when there is nothing to gain", () => {
    const state = waiting("hit");
    state.recursion.processes += state.recursion.idlers;
    state.recursion.idlers = 0;
    const html = words(draw(state));
    expect(html).toContain("Nobody is idle, so nobody has to come back.");
    expect(html).not.toContain("idle processes play again");
  });

  it("send the right draft", () => {
    const state = waiting("crunch", "greedy", "hit");
    const sent = press((game) => section(state, game), `Sign ${CHARTERS.greedy.name}`);
    expect(sent).toEqual([{ type: "signCharter", index: 1 }]);
  });

  it("show the charter and the time that is made up once it is signed", () => {
    const state = waiting("crunch", "tiny", "hit");
    state.recursion.charter.waited = 12;
    expect(applyCommand(state, { type: "signCharter", index: 1 })).toBe(true);
    expect(charterInfo(state).catchingUp).toBe(12);
    const html = words(draw(state));
    expect(html).toContain(`Depth 5 runs on: ${CHARTERS.tiny.name}.`);
    expect(html).toContain("It works twice as fast for 0:12");
    expect(html).not.toContain("Sign this");
    const page = words(drawApp(state));
    expect(page).toContain(`Depth 5 (${CHARTERS.tiny.name})`);
    state.recursion.charter.owed = 0;
    expect(words(draw(state))).not.toContain("twice as fast");
  });

  it("are in the middle of the page whatever tab is open, and only there", () => {
    const state = waiting("crunch", "tiny", "hit");
    state.flags.tabs = true;
    for (const tab of ["stack", "portfolio"] as const) {
      const page = drawApp(state, tab);
      // The class is what makes the rest of the column give them the room, see phase3.css.
      expect(page, tab).toContain('<div class="column center has-drafts">');
      expect(page.match(/Sign this/g), tab).toHaveLength(3);
      expect(page.match(/A charter for depth 5/g), tab).toHaveLength(1);
      expect(words(page), tab).toMatch(/needs a charter from you, or it starts plain in 0:\d\d/);
    }
    // The rule that hides the rest of the column names these two.
    expect(drawApp(state, "stack")).toMatch(/class="panel pitch-section charter-drafts"/);
    expect(drawApp(state, "stack")).toMatch(/class="panel attention-panel cycles-panel/);
    // Drafts with nothing on them must not empty the column.
    const blank = waiting();
    blank.flags.tabs = true;
    expect(drawApp(blank, "stack")).not.toContain("has-drafts");
    // Once one is signed, the column is as it was, and the stack says what was signed.
    applyCommand(state, { type: "signCharter", index: 1 });
    const after = drawApp(state, "stack");
    expect(after).toContain('<div class="column center">');
    expect(after).not.toContain("Sign this");
    expect(words(after)).toContain(`runs on: ${CHARTERS.tiny.name}.`);
  });

  it("are gone in the ending", () => {
    const state = waiting("crunch", "tiny", "hit");
    goToEnding(state, "servers");
    expect(state.ending).not.toBeNull();
    expect(words(draw(state))).toBe("");
    expect(drawApp(state)).not.toContain("has-drafts");
    expect(words(drawApp(state))).not.toContain("charter from you");
  });
});

// The made-up states are cached, and the first one takes a while.
beforeAll(() => void recursionState());
