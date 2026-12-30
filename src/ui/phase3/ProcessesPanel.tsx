import type { ComponentChildren } from "preact";
import { FUN_MAX } from "../../sim/content/recursion";
import { reached } from "../../sim/milestones";
import {
  allProcesses,
  boredomRate,
  fun,
  idleShare,
  novelty,
  processCost,
  processRoom,
  skillMult,
} from "../../sim/recursion";
import { hasFlag } from "../../sim/state";
import { formatNumber, formatShare } from "../format";
import { LogChart } from "../shared/LogChart";
import { NewTag } from "../shared/NewTag";
import { trendText } from "../trend";
import type { PanelProps } from "../types";
import { label } from "../words";

const PER_MINUTE = 60;
// A depth counts as new to the bots while this much of the novelty is left.
const STILL_NEW = 0.5;

function Tile({ name, note, children }: Record<"name" | "note" | "children", ComponentChildren>) {
  return (
    <div class="tile">
      <dt>{name}</dt>
      <dd>
        <b>{children}</b>
        <small>{note}</small>
      </dd>
    </div>
  );
}

// The synthetic players: how many there are, how many of them play, and how good they are at it.
export function ProcessesPanel({ state, derived, studioHistory }: PanelProps) {
  const { processes, idlers } = state.recursion;
  const all = allProcesses(state);
  const room = Math.max(all, processRoom(state, derived));
  const bored = boredomRate(state, derived) * PER_MINUTE;
  const hasIdlers = reached(state, "idlersRevealed");
  const past = studioHistory.whole("processes");
  const show = (value: number) => formatNumber(state, value);
  const shuttingDown = state.ending !== null;
  return (
    <section class="panel processes-panel">
      <h2>
        <span>
          {label(state, "Synthetic players")}
          <NewTag state={state} since="syntheticOn" />
        </span>
        <span class="heading-note">
          {shuttingDown ? "stopping" : "they do not sleep, and there is no last one"}
        </span>
      </h2>
      <dl class="tiles">
        <Tile
          name={label(state, "Processes")}
          note={shuttingDown ? "left" : `room for ${show(room)}`}
        >
          {show(all)}
        </Tile>
        <Tile name={label(state, "Playing")} note="right now">
          {show(processes)}
        </Tile>
        {hasIdlers && (
          <Tile name={label(state, "Idle")} note={formatShare(idleShare(state))}>
            {show(idlers)}
          </Tile>
        )}
        <Tile name={label(state, "Fun")} note={`of x${FUN_MAX.toFixed(1)}`}>
          x{fun(state).toFixed(2)}
        </Tile>
        <Tile
          name={label(state, "Skill")}
          note={state.ending === null ? "new ones learn" : "no new ones now"}
        >
          {Math.round(skillMult(state) * 100)}%
        </Tile>
      </dl>
      {/* What the room is used for. It is words too, so it works before there are bars. */}
      <div
        class="room"
        role="img"
        aria-label={`${formatShare(processes / room)} of the room plays, ${formatShare(idlers / room)} is idle`}
      >
        <span class="room-playing" style={{ flexGrow: processes }} />
        <span class="room-idle" style={{ flexGrow: idlers }} />
        <span class="room-free" style={{ flexGrow: Math.max(0, room - all) }} />
      </div>
      <p class="room-key">
        <span>
          <i class="room-playing" aria-hidden="true" /> playing
        </span>
        {hasIdlers && (
          <span>
            <i class="room-idle" aria-hidden="true" /> idle
          </span>
        )}
        <span>
          <i class="room-free" aria-hidden="true" /> free room
        </span>
      </p>
      {!shuttingDown && (
        <p class="processes-note">
          One process costs {processCost(state, derived).toPrecision(2)} compute a second.{" "}
          {hasIdlers &&
            (novelty(state) > STILL_NEW
              ? "This is all still new to them, so they are not bored yet."
              : `${formatShare(bored)} of the ones that play go idle each minute.`)}
        </p>
      )}
      {hasFlag(state, "graphs") && past.length > 1 && (
        <LogChart
          points={past}
          label={trendText("Processes", past, show)}
          show={show}
          floor={1}
          mostTicks={4}
        />
      )}
    </section>
  );
}
