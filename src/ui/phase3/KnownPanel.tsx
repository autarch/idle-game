import { useRef } from "preact/hooks";
import { ONE_OFFS } from "../../sim/content";
import { STRIP_ORDER } from "../../sim/content/endings";
import type { OneOffDef } from "../../sim/content/types";
import { type GameState, hasFlag, ownedCount } from "../../sim/state";
import { DarkTag } from "../shared/DarkTag";
import type { PanelProps } from "../types";

// When the page forgets it: the place in the order of the last of its flags that is still there.
const goesAt = (state: GameState, { flags = [] }: OneOffDef) =>
  Math.max(
    -1,
    ...flags.filter((flag) => hasFlag(state, flag)).map((flag) => STRIP_ORDER.indexOf(flag)),
  );

// Research that put something on the page, as long as that thing is still there. What goes last
// is first, so that the list gets shorter from its end and nothing in it ever moves.
export const stillKnown = (state: GameState): OneOffDef[] =>
  ONE_OFFS.filter(({ id, flags }) => ownedCount(state, id) > 0 && flags !== undefined)
    .map((def) => ({ def, at: goesAt(state, def) }))
    .filter(({ at }) => at >= 0)
    .sort((a, b) => b.at - a.at)
    .map(({ def }) => def);

// What is left of the research once nothing can be bought. Much of what the page forgets at the
// end never showed in phase 3, such as the tricks that needed people. This list is where the
// player sees those go.
export function KnownPanel({ state }: PanelProps) {
  const known = stillKnown(state);
  // The columns keep the length they had at first. With balanced columns, every name that goes
  // would pull another one across.
  const most = useRef(known.length);
  most.current = Math.max(most.current, known.length);
  return (
    <section class="panel known-panel">
      <h2>
        <span>What you know</span>
        <span class="heading-note">{known.length}</span>
      </h2>
      <div class="scroll">
        <ul class="known" style={{ "--rows": Math.ceil(most.current / 2) }}>
          {known.map(({ id, name }) => (
            <li key={id}>
              <span>{name}</span>
              <DarkTag id={id} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
