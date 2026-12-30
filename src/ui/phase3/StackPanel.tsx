import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { FINAL_DEPTH } from "../../sim/content/recursion";
import { canGoDeeper, deeperCost, type LayerView, layerViews } from "../../sim/recursion";
import type { GameState } from "../../sim/state";
import { costProgress } from "../afford";
import { formatClock, formatCost, formatMoney, formatNumber, formatShare } from "../format";
import { reachedAt } from "../milestoneTime";
import { CommandButton } from "../shared/CommandButton";
import { NewTag } from "../shared/NewTag";
import type { PanelProps } from "../types";
import { label } from "../words";
import { CharterSection, charterWaits } from "./Charters";
import {
  TINY_CENTER_X,
  TINY_CENTER_Y,
  TINY_SCALE,
  TINY_VARS,
  TINY_WIDTH,
  TinyStudio,
} from "./TinyStudio";

// A screen this many layers inside the outermost one on show is a few pixels of motion, and gets
// drawn as blocks.
const FAR_AFTER = 4;
// The first studio gets a moment to itself when it shows up.
const OPENING_SECONDS = 4;

// Keeps the small screen as wide as the box it is in. The screens are laid out in their own
// pixels, so this is one number for the CSS to scale by.
function useFit() {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = box.current;
    if (element === null) {
      return;
    }
    const measure = () =>
      element.style.setProperty("--fit", String(element.clientWidth / TINY_WIDTH));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return box;
}

// How long each studio took to get to its wall. The numbers get smaller on the way down, and that
// is the acceleration.
function tookText(state: GameState, views: readonly LayerView[], index: number): string {
  const here = state.recursion.layers[index];
  const next = state.recursion.layers[index + 1];
  const view = views[index];
  if (here === undefined || view === undefined) {
    return "";
  }
  if (next !== undefined) {
    return formatClock(next.startedAt - here.startedAt);
  }
  return view.atWall ? "done" : formatShare(view.progress).replace(/\.\d+%/, "%");
}

function facts(state: GameState, view: LayerView): ComponentChildren {
  const games = `${formatNumber(state, view.games)} ${view.games === 1 ? "game" : "games"}`;
  const where =
    view.phase === 1
      ? view.games === 0
        ? "It has one button."
        : `It has shipped ${games}.`
      : view.phase === 2
        ? `It runs a platform with ${games}. ${formatShare(view.attention)} of the attention in its world is in them.`
        : view.atWall
          ? `It wrote ${formatNumber(state, view.code)} lines of code, shipped ${games}, and made ${formatMoney(state, view.cash)}, which nobody takes any more. Everyone in its world plays, and so do its bots. It has nowhere to go but down.`
          : `It has shipped ${games}. Everyone in its world plays. It has started on bots.`;
  return (
    <>
      <b>
        Depth {view.depth}: {view.studio}
      </b>
      , run by {view.owner}. {view.note} {where} Time in there runs{" "}
      {formatNumber(state, view.speed)} times as fast as out here. There are{" "}
      {formatNumber(state, view.studios)} studios like it.
    </>
  );
}

// The nested view. Each studio in the stack is a small copy of this game's own first screens, and
// each one is drawn inside the one above it.
export function StackPanel(props: PanelProps) {
  const { state, game } = props;
  const { depth, reported, layers } = state.recursion;
  const views = layerViews(state);
  const deepest = views.at(-1);
  const box = useFit();
  // Null follows the stack down. A number is the depth that the player picked to look from.
  const [picked, setPicked] = useState<number | null>(null);
  const shuttingDown = state.ending !== null;
  const bottom = deepest?.depth ?? 2;
  // One layer above the deepest, so that there is always a studio inside a studio to look at.
  const follow = Math.max(2, bottom - 1);
  const top = shuttingDown ? 2 : Math.min(picked ?? follow, bottom);
  // While the stack goes dark, the one to read about is the one that stops next.
  const shown = shuttingDown ? deepest : (views.find((view) => view.depth === top) ?? deepest);
  const canFollow = views.length > 2;
  // While it follows, no depth is picked, and the one on show only has a mark. Before there is
  // anything to follow, the one on show is as good as picked.
  const isPicked = (view: LayerView) => view.depth === top && (picked !== null || !canFollow);
  const off = shuttingDown && layers.length < depth - 1;
  const asks = deepest !== undefined && canGoDeeper(state);
  const cost = { compute: deeperCost(state) };
  const opening = state.time - reachedAt(state, "depth2") < OPENING_SECONDS && !shuttingDown;
  const young =
    !shuttingDown && state.time - (layers.at(-1)?.startedAt ?? 0) < OPENING_SECONDS && depth > 2;
  return (
    <section class={`panel stack-panel ${opening ? "stack-opening" : ""}`}>
      <h2>
        <span>
          {label(state, "The stack")}
          <NewTag state={state} since="depth2" />
        </span>
        <span class="heading-note">
          {shuttingDown
            ? "going dark, from the bottom up"
            : reported > Math.max(depth, FINAL_DEPTH - 1) && depth >= FINAL_DEPTH
              ? `depth ${depth} is as far as you can see. They say it goes to ${reported}.`
              : "each one is a studio that one of your players runs"}
        </span>
      </h2>
      {/* Above the studios, since they are taller than most screens. */}
      <CharterSection {...props} />
      {!shuttingDown && (
        <nav class="depth-strip" aria-label="Look from depth">
          {views.map((view, index) => (
            <button
              key={view.depth}
              type="button"
              class="depth-chip"
              aria-pressed={isPicked(view)}
              aria-current={view.depth === top ? "true" : undefined}
              aria-label={`Depth ${view.depth}, ${view.studio}`}
              title={view.studio}
              onClick={() => setPicked(view.depth)}
            >
              <b>{view.depth}</b>
              <span>{tookText(state, views, index)}</span>
            </button>
          ))}
          {canFollow && (
            <button
              type="button"
              class="depth-chip depth-follow"
              aria-pressed={picked === null}
              title="Keep the view on the newest layers as the stack goes deeper."
              onClick={() => setPicked(null)}
            >
              Follow
            </button>
          )}
        </nav>
      )}
      <div class="stack-body">
        <div class="stack-view" ref={box} style={TINY_VARS} aria-hidden="true">
          <div class="stack-world">
            <div
              class="stack-zoom"
              style={{
                transformOrigin: `${TINY_CENTER_X}px ${TINY_CENTER_Y}px`,
                transform: `scale(${TINY_SCALE ** -(top - 2)})`,
              }}
            >
              <TinyStudio
                views={views}
                index={0}
                far={top - 2 + FAR_AFTER}
                off={off}
                young={young}
                asks={asks || charterWaits(state)}
                words={(text) => label(state, text)}
              />
            </div>
          </div>
        </div>
        <div class="stack-side">
          <p class="stack-facts">
            {shown === undefined ? "Every studio in the stack has stopped." : facts(state, shown)}
          </p>
          {asks && (
            <div class="go-deeper">
              <p>
                <b>{deepest.studio}</b> has run out of players, at depth {deepest.depth}. Its
                Generator has a proposal. You know the proposal.
              </p>
              <CommandButton
                state={state}
                game={game}
                command={{ type: "goDeeper" }}
                class="project"
                hotkey="D"
                progress={costProgress(state, cost)}
              >
                <span class="project-name">Go deeper</span>
                <span class="project-cost">{formatCost(state, cost)}</span>
                <span class="project-text">
                  Its players get studios of their own. That is depth {deepest.depth + 1}.
                </span>
              </CommandButton>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
