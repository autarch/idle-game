import { BATCH_MIN_LINES, LINES_PER_GAME } from "../../sim/content/factory";
import { SCHEDULED_POSTS_ID } from "../../sim/content/ids";
import { ENERGY_CLICK_MULT, ENERGY_MAX } from "../../sim/content/platformDarkPatterns";
import { FORUM_COOLDOWN_SECONDS } from "../../sim/content/work";
import { reached } from "../../sim/milestones";
import { bugsPerFix, factoryRuns, nextGameCode } from "../../sim/rates";
import { hasFlag, ownedCount } from "../../sim/state";
import { formatAmount, formatNumber } from "../format";
import { Bar } from "../shared/Bar";
import { CommandButton } from "../shared/CommandButton";
import { NewTag } from "../shared/NewTag";
import { WriteCodeButton } from "../shared/WriteCode";
import type { PanelProps } from "../types";

function EnergyLine({ state }: PanelProps) {
  const energy = Math.floor(state.energy);
  return (
    <div class="energy">
      <p class="split-line">
        <span>
          Energy
          <NewTag state={state} since="energyOn" />
        </span>
        <span class="figure">
          {energy} of {ENERGY_MAX}
        </span>
      </p>
      <Bar value={state.energy / ENERGY_MAX} label="Energy" />
      <p class="muted">
        {energy >= 1
          ? `Each press uses one and counts x${ENERGY_CLICK_MULT}.`
          : "You are out of energy. You can still press it. It feels like less."}
      </p>
    </div>
  );
}

function BatchButton({ state, game }: PanelProps) {
  const { code } = state.resources;
  return (
    <CommandButton
      state={state}
      game={game}
      command={{ type: "shipBatch" }}
      class="ship-game"
      hotkey="S"
      progress={code / BATCH_MIN_LINES}
    >
      Ship a batch
      <small>
        {code < BATCH_MIN_LINES
          ? `needs ${formatNumber(state, BATCH_MIN_LINES)} lines`
          : `${formatNumber(state, code)} lines, ${formatNumber(state, code / LINES_PER_GAME)} ${
              code < 2 * LINES_PER_GAME ? "game" : "games"
            }`}
      </small>
    </CommandButton>
  );
}

// New buttons are added at the end, so that none of the others ever moves.
export function StudioPanel(props: PanelProps) {
  const { state, game, derived } = props;
  const shipCode = nextGameCode(state, derived);
  const forumWait = Math.max(0, state.forumReadyAt - state.time);
  const postsItself = ownedCount(state, SCHEDULED_POSTS_ID) > 0;
  const fixes = bugsPerFix(state);
  const fixesText = formatAmount(state, fixes);
  return (
    <section class="panel studio-panel" aria-label="Studio">
      <div class="primary-actions">
        <WriteCodeButton {...props} />
        {state.phase === 1 && reached(state, "shipRevealed") && (
          <CommandButton
            state={state}
            game={game}
            command={{ type: "shipGame" }}
            class="ship-game"
            hotkey="S"
            progress={state.resources.code / shipCode}
          >
            Ship game ({formatNumber(state, shipCode)} lines)
            <NewTag state={state} since="shipRevealed" />
          </CommandButton>
        )}
        {state.phase === 2 && !factoryRuns(state) && <BatchButton {...props} />}
      </div>
      {hasFlag(state, "energy") && <EnergyLine {...props} />}
      {reached(state, "forumRevealed") && postsItself && (
        // In the place and the size of the button it replaces, so that nothing below it moves.
        <p class="forum-auto">
          <span>Forum script</span>
          <small>{forumWait > 0 ? `posts in ${Math.ceil(forumWait)} s` : "posting"}</small>
        </p>
      )}
      {reached(state, "forumRevealed") && !postsItself && (
        <CommandButton
          state={state}
          game={game}
          command={{ type: "postOnForum" }}
          class="split"
          hotkey="F"
          progress={1 - forumWait / FORUM_COOLDOWN_SECONDS}
        >
          <span>Post on a forum</span>
          <small>{forumWait > 0 ? `wait ${Math.ceil(forumWait)} s` : "makes hype"}</small>
          <NewTag state={state} since="forumRevealed" />
        </CommandButton>
      )}
      {reached(state, "bugsRevealed") && (
        <CommandButton
          state={state}
          game={game}
          command={{ type: "fixBug" }}
          class="split"
          hotkey="B"
          float={`-${fixesText}`}
        >
          <span>Fix bugs</span>
          <small>{fixes < 1 ? "none to fix" : `removes ${fixesText}`}</small>
          <NewTag state={state} since="bugsRevealed" />
        </CommandButton>
      )}
    </section>
  );
}

// Once the factory runs, one press of a button is a drop in the sea. The old tools are still there
// for whoever misses them. Energy asks for attention from the outside, but it never opens them: the
// player has stopped clicking, and only the player gets to start again.
export function HandTools(props: PanelProps) {
  const { state } = props;
  const full = state.energy >= ENERGY_MAX;
  return (
    <details class="hand-tools">
      <summary>
        <span>Do something by hand</span>
        {hasFlag(state, "energy") && (
          <span class={`energy-chip ${full ? "energy-full" : ""}`}>
            Energy {Math.floor(state.energy)}/{ENERGY_MAX}
            {full && ", wasted"}
            <NewTag state={state} since="energyOn" />
          </span>
        )}
      </summary>
      <StudioPanel {...props} />
    </details>
  );
}
