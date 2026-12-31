import { useId, useRef, useState } from "preact/hooks";
import { ONE_OFFS } from "../../sim/content";
import { GATE_IDS } from "../../sim/content/gates";
import { PLATFORM_RESEARCH } from "../../sim/content/platform";
import type { OneOffDef } from "../../sim/content/types";
import { recommendedResearch } from "../../sim/purchases";
import { canAfford } from "../../sim/resources";
import { type GameState, hasFlag, ownedCount } from "../../sim/state";
import { costProgress, secondsUntil } from "../afford";
import { formatClock, formatCost } from "../format";
import { reachedAt } from "../milestoneTime";
import { EndlessResearch, Roadmap } from "../phase2/ResearchExtras";
import { CommandButton } from "../shared/CommandButton";
import { DARK_MEANING, DarkTag, isDarkPattern } from "../shared/DarkTag";
import { Flavor } from "../shared/Flavor";
import { NewTag } from "../shared/NewTag";
import type { PanelProps } from "../types";
import { label } from "../words";

// How long something that was bought keeps its place.
export const DONE_MS = 5000;

// The gates are bought next to the meter that they hold, and not in this list. Once they are built
// they are things that the studio knows, like any other.
const LISTED = ONE_OFFS.filter(({ id }) => !GATE_IDS.includes(id));

// Money ends with phase 2, and ideas and code are no use after it. What they would have bought
// leaves the list with them. Compute is all there is to pay with, and data until the bots are
// made of it.
const canStillPay = (state: GameState, def: OneOffDef) =>
  state.phase < 3 ||
  Object.keys(def.cost).every((id) => id === "compute" || (id === "data" && !state.recursion.open));

const isOpen = (state: GameState, def: OneOffDef) =>
  ownedCount(state, def.id) === 0 && def.visibleWhen(state) && canStillPay(state, def);

// Remembers when each project first showed up. New ones go on the end of the list, so that nothing
// moves under the pointer.
function useArrivals(state: GameState): Map<string, number> {
  const ref = useRef<Map<string, number> | null>(null);
  const first = ref.current === null;
  ref.current ??= new Map();
  for (const def of LISTED) {
    if (isOpen(state, def) && !ref.current.has(def.id)) {
      // What is there when the page loads is not news, unless research itself is.
      ref.current.set(def.id, first ? reachedAt(state, "researchRevealed") : state.time);
    }
  }
  return ref.current;
}

export function ProjectButton({
  def,
  hotkey,
  describedBy,
  onDone,
  recommended,
  ...props
}: PanelProps & {
  def: OneOffDef;
  hotkey: string | undefined;
  describedBy: string | undefined;
  onDone: () => void;
  recommended: boolean;
}) {
  const { state, game, rates, derived } = props;
  const blocked = def.canBuy?.(state) === false;
  const wait = secondsUntil(state, def.cost, rates, derived);
  return (
    <CommandButton
      state={state}
      game={game}
      command={{ type: "buyOneOff", id: def.id }}
      class={`project ${blocked ? "blocked" : ""} ${isDarkPattern(def.id) ? "is-dark-pattern" : ""}`}
      describedBy={describedBy}
      hotkey={hotkey}
      progress={blocked ? undefined : costProgress(state, def.cost)}
      onDone={onDone}
    >
      <span class="project-name">
        {label(state, def.name)}
        <DarkTag id={def.id} />
        {recommended && (
          <>
            {" "}
            <span class="pick-tag">
              <span aria-hidden="true">★</span> Recommended for you
            </span>
          </>
        )}
      </span>
      <span class="project-cost">
        {formatCost(state, def.cost)}
        {hasFlag(state, "rates") && !blocked && wait !== null && wait > 0 && (
          <small>{formatClock(Math.ceil(wait))}</small>
        )}
      </span>
      <span class="project-text">
        {blocked ? def.blockedText : def.description}
        {!blocked && <Flavor text={def.flavor} />}
      </span>
    </CommandButton>
  );
}

export function ResearchPanel(props: PanelProps) {
  const { state } = props;
  const arrivals = useArrivals(state);
  // A finished project keeps its place for a moment. Otherwise the next one would slide under the
  // pointer, and a second click would buy it.
  const [finished, setFinished] = useState<readonly string[]>([]);
  const list = useRef<HTMLUListElement>(null);

  const finish = (id: string) => {
    setFinished((old) => [...old, id]);
    const clear = () => {
      if (list.current?.matches(":hover")) {
        setTimeout(clear, 1000);
      } else {
        setFinished((old) => old.filter((other) => other !== id));
      }
    };
    setTimeout(clear, DONE_MS);
  };

  const shown = [...arrivals.keys()]
    .map((id) => LISTED.find((def) => def.id === id))
    .filter((def) => def !== undefined)
    .filter((def) => isOpen(state, def) || finished.includes(def.id));
  // What the player has sworn off goes out of the way, but only once the pointer has left the list.
  const isBlocked = (def: OneOffDef) => isOpen(state, def) && def.canBuy?.(state) === false;
  // One that is already out of the way stays there, or each purchase would push it back in.
  const hidden = useRef<ReadonlySet<string>>(new Set());
  const blocked = shown.filter(
    (def) => isBlocked(def) && (finished.length === 0 || hidden.current.has(def.id)),
  );
  hidden.current = new Set(blocked.map(({ id }) => id));
  const listed = shown.filter((def) => !blocked.includes(def));
  const done = ONE_OFFS.filter((def) => ownedCount(state, def.id) > 0);
  // The key buys the first thing on the list that the player can pay.
  const first = listed.find(
    (def) => isOpen(state, def) && !isBlocked(def) && canAfford(state, def.cost),
  );
  // Whoever has bought one knows by now. The tag still says it.
  const explained = done.some(({ id }) => isDarkPattern(id))
    ? undefined
    : listed.find(({ id }) => isDarkPattern(id));
  const recommended = recommendedResearch(state);
  const noteId = useId();
  const coming = PLATFORM_RESEARCH.filter(
    (def) =>
      ownedCount(state, def.id) === 0 && !arrivals.has(def.id) && def.canBuy?.(state) !== false,
  );

  return (
    <section class="panel research-panel">
      <h2>
        <span>
          {label(state, "Research")}
          <NewTag state={state} since="researchRevealed" />
        </span>
        <span class="heading-note">{done.length} done</span>
      </h2>
      <div class="scroll">
        <ul class="projects" ref={list}>
          {listed.map((def) => (
            <li key={def.id}>
              {ownedCount(state, def.id) > 0 ? (
                <div class="project project-done">
                  <span class="project-name">
                    {def.name}
                    <DarkTag id={def.id} />
                  </span>
                  <span class="project-cost">done</span>
                  <span class="project-text">{def.log ?? def.description}</span>
                </div>
              ) : (
                <>
                  <ProjectButton
                    def={def}
                    hotkey={def === first ? "A" : undefined}
                    describedBy={def === explained ? noteId : undefined}
                    onDone={() => finish(def.id)}
                    recommended={def.id === recommended}
                    {...props}
                  />
                  {def === explained && (
                    <p id={noteId} class="dark-note">
                      {DARK_MEANING}
                    </p>
                  )}
                  <NewTag state={state} since={arrivals.get(def.id) ?? 0} />
                </>
              )}
            </li>
          ))}
        </ul>
        {listed.length === 0 && (
          <p class="muted">
            {state.phase < 3
              ? "You are out of ideas about ideas."
              : "Nothing to research. The Generator will say when there is."}
          </p>
        )}
        {hasFlag(state, "roadmap") && state.phase === 2 && (
          <Roadmap state={state} coming={coming} />
        )}
        {blocked.length > 0 && (
          <details class="done-list">
            <summary>Not for you ({blocked.length})</summary>
            <ul>
              {blocked.map((def) => (
                <li key={def.id}>
                  <b>{def.name}.</b>
                  <DarkTag id={def.id} /> {def.blockedText}
                </li>
              ))}
            </ul>
          </details>
        )}
        {done.length > 0 && (
          <details class="done-list">
            <summary>What you know ({done.length})</summary>
            <ul>
              {done.map((def) => (
                <li key={def.id}>
                  <b>{def.name}.</b>
                  <DarkTag id={def.id} /> {def.description}
                  <Flavor text={def.flavor} />
                </li>
              ))}
            </ul>
          </details>
        )}
        {hasFlag(state, "infiniteScroll") && state.phase === 2 && <EndlessResearch state={state} />}
      </div>
    </section>
  );
}
