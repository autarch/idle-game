import { type GhostInfo, type GhostStep, ghostInfo } from "../../sim/ghost";
import type { GameState } from "../../sim/state";
import { formatClock } from "../format";

const clock = (seconds: number) => formatClock(Math.round(Math.abs(seconds)));

function aheadText({ ahead }: GhostInfo): string {
  if (ahead === null) {
    return "Racing your last run";
  }
  if (Math.round(ahead) === 0) {
    return "Level with your last run";
  }
  return `${clock(ahead)} ${ahead > 0 ? "ahead of" : "behind"} your last run`;
}

function nextText({ next, nextIn }: GhostInfo): string {
  if (next === null || nextIn === null) {
    return "You have done all that it did";
  }
  // The time comes first. A long name is cut off at the end of the line, and the time is the part
  // that the player came for.
  const when = nextIn >= 0 ? `Next in ${clock(nextIn)}` : `Next was due ${clock(nextIn)} ago`;
  return `${when}: ${next.name}`;
}

function Step({ step }: { step: GhostStep }) {
  const { name, last, now } = step;
  return (
    <tr>
      <th scope="row">{name}</th>
      <td>{clock(last)}</td>
      <td>{now === null ? "not yet" : clock(now)}</td>
    </tr>
  );
}

// The last run next to this one. The line never changes its size, since the time in it counts, and
// the list hangs over the page like the settings do.
export function Ghost({ state }: { state: GameState }) {
  const info = ghostInfo(state);
  if (!info.on || info.steps.length === 0) {
    return null;
  }
  return (
    <details class="ghost">
      <summary>
        <b>{aheadText(info)}</b>
        <span class="visually-hidden">. </span>
        <span class="ghost-next">{nextText(info)}</span>
      </summary>
      <div class="panel ghost-steps">
        <p class="muted">Time from the start of each run, without the time you were away.</p>
        <table>
          <thead>
            <tr>
              <th scope="col">Step</th>
              <th scope="col">Last run</th>
              <th scope="col">This run</th>
            </tr>
          </thead>
          <tbody>
            {info.steps.map((step) => (
              <Step key={step.id} step={step} />
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
