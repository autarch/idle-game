import { IDLE_POLICY_SHARE, WARY_SECONDS } from "../../sim/content/recursion";
import { idlePolicyUnlocked, idlerChoice, idleShare } from "../../sim/recursion";
import { hasFlag, type IdlePolicy } from "../../sim/state";
import { costProgress } from "../afford";
import { formatCost, formatNumber, formatShare } from "../format";
import { Bar } from "../shared/Bar";
import { CommandButton } from "../shared/CommandButton";
import { NewTag } from "../shared/NewTag";
import type { PanelProps } from "../types";
import { label } from "../words";

const POLICIES: readonly [IdlePolicy, string][] = [
  ["none", "Ask me"],
  ["reengage", "Bring them back"],
  ["cull", "End them"],
];

// No earlier phase used these. R and E picked themes in phase 2, and a habit from there must not
// spend compute or end anybody.
const BACK_KEY = "I";
const END_KEY = "M";

const percent = (share: number) => `${Math.round(share * 100)}%`;

// One thing that a button changes, as it is now and as it would be after.
function Change({ name, now, after }: { name: string; now: string; after: string }) {
  return (
    <li>
      <span>{name}</span>
      <span class="figure">{now === after ? now : `${now} now, ${after} after`}</span>
    </li>
  );
}

// The processes that stopped playing, and the two things that can be done about them. The words
// are plain on purpose. Neither button is the right one.
export function IdlersPanel({ state, game, derived }: PanelProps) {
  const { idlers, idlePolicy } = state.recursion;
  const share = idleShare(state);
  const choice = idlerChoice(state, derived);
  const cost = { compute: choice.backCost };
  const worseNow = percent(1 - choice.playNow);
  const worseAfter = percent(1 - choice.playAfter);
  // A handful of them goes unnoticed, and "0% worse" would read like a bargain.
  const noticed =
    worseAfter === "0%" ? "the rest barely notice" : `the rest play ${worseAfter} worse`;
  const endText = idlers >= 1 ? noticed : "nobody is idle";
  return (
    <section class="panel idlers-panel">
      <h2>
        <span>
          {label(state, "Idle processes")}
          <NewTag state={state} since="idlersRevealed" />
        </span>
        <span class="heading-note">{formatShare(share)} of them</span>
      </h2>
      <p class="idlers-now">
        <b>{formatNumber(state, idlers)}</b> have stopped playing. They have everything, so they sit
        there. They still use compute.
      </p>
      {hasFlag(state, "progressBars") && <Bar value={share} label="Share that is idle" />}
      <CommandButton
        state={state}
        game={game}
        command={{ type: "reengageIdlers" }}
        class="split"
        hotkey={BACK_KEY}
        progress={idlers >= 1 ? costProgress(state, cost) : undefined}
      >
        <span>Bring them back</span>
        <small>{idlers >= 1 ? formatCost(state, cost) : "nobody is idle"}</small>
      </CommandButton>
      <p class="muted idler-note">
        New games are pushed at them until they play again. They keep what they learned.
      </p>
      <ul class="idler-changes">
        <Change
          name="Bored sooner by"
          now={percent(choice.boredomNow - 1)}
          after={percent(choice.boredomAfter - 1)}
        />
      </ul>
      <CommandButton
        state={state}
        game={game}
        command={{ type: "cullIdlers" }}
        class="split"
        hotkey={END_KEY}
      >
        <span>End them</span>
        <small>{endText}</small>
      </CommandButton>
      <p class="muted idler-note">
        They stop. New ones start in their place. The new ones know nothing, and the rest saw it.
      </p>
      <ul class="idler-changes">
        <Change name="Play worse by" now={worseNow} after={worseAfter} />
        <Change name="Trained" now={percent(choice.skillNow)} after={percent(choice.skillAfter)} />
      </ul>
      {worseNow !== "0%" && (
        <p class="wary-note">
          The ones that are left are wary. They play {worseNow} worse. It fades over about{" "}
          {Math.round(WARY_SECONDS / 60)} minutes, if nothing else happens to them.
        </p>
      )}
      {idlePolicyUnlocked(state) && (
        <fieldset class="idle-policy">
          <legend>
            When {Math.round(IDLE_POLICY_SHARE * 100)}% are idle
            <NewTag state={state} since="idlePolicyRevealed" />
          </legend>
          {POLICIES.map(([policy, name]) => (
            <CommandButton
              key={policy}
              state={state}
              game={game}
              command={{ type: "setIdlePolicy", policy }}
              class="switch"
              pressed={idlePolicy === policy}
            >
              {name}
            </CommandButton>
          ))}
        </fieldset>
      )}
    </section>
  );
}
