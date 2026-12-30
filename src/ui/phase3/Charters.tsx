import {
  type CharterEffect,
  type CharterInfo,
  type CharterOptionInfo,
  charterInfo,
  chartersOpen,
} from "../../sim/charters";
import { CHARTERS } from "../../sim/content/charters";
import { FINAL_DEPTH } from "../../sim/content/recursion";
import type { GameState } from "../../sim/state";
import { formatClock, formatCost, formatNumber, formatShare } from "../format";
import { Effect, useFocusAfterPick } from "../shared/Cards";
import { CommandButton } from "../shared/CommandButton";
import { Flavor } from "../shared/Flavor";
import { NewTag } from "../shared/NewTag";
import type { PanelProps } from "../types";
import { label } from "../words";

// Drafts that wait for the player. The tabs and the wall say so on the rest of the page.
export const charterWaits = (state: GameState): boolean =>
  chartersOpen(state) && state.recursion.charter.offer !== null;

const percent = (share: number) => `${Math.round(share * 100)}%`;

// Some charters give what the player already has right now, such as training to a crowd that is
// trained. A tick next to "nothing to forget" would call that a gain, so it is said in plain words
// under the list. What rounds to the same number on the card counts as the same.
function nothingText(
  { kind }: CharterOptionInfo,
  { what, value, now }: CharterEffect,
): string | undefined {
  switch (what) {
    case "idlers":
      return Math.floor(value) === 0 ? "Nobody is idle, so nobody has to come back." : undefined;
    case "skill":
      return now !== null && percent(value) === percent(now)
        ? "They are as well trained as this can make them."
        : undefined;
    case "wary":
      if (now === null || percent(value) !== percent(now)) {
        return undefined;
      }
      if (percent(now) === "100%") {
        return "They are not wary now, so there is nothing to forget.";
      }
      // A charter forgives only what the crowd had seen when it was drafted. Ending some of them
      // with the drafts on the table is not forgiven, and the card must not say that it is.
      return CHARTERS[kind].waryAdd > 0
        ? "They are as wary as they can get."
        : `It does not forgive what they saw after it was drafted. They still play ${percent(1 - now)} worse.`;
    default:
      return undefined;
  }
}

// In the words that the other panels of phase 3 use for the same things.
function effectText(state: GameState, option: CharterOptionInfo, effect: CharterEffect): string {
  const { what, value, now } = effect;
  const change = percent(Math.abs(value - 1));
  switch (what) {
    case "engagement":
      return `Each process is worth ${change} ${value > 1 ? "more" : "less"}`;
    case "boredom": {
      if (value === 0) {
        return "Nobody goes idle";
      }
      const start = option.tiredFromStart ? ", from the first second" : "";
      return `They get bored ${value} times as fast${start}`;
    }
    case "cost":
      return `Each process costs ${change} ${value > 1 ? "more" : "less"} to run`;
    case "work":
      return `The wall is ${change} ${value > 1 ? "higher" : "lower"}`;
    case "progress":
      return `Starts ${percent(value)} of the way to its wall`;
    case "wary": {
      const before = percent(1 - (now ?? 1));
      if (effect.good) {
        const after = percent(1 - value);
        // Only what they had seen when it was drafted is forgiven, so some of it can be left.
        return after === "0%"
          ? `They forget, and stop playing ${before} worse`
          : `They forget some of it: ${before} worse now, ${after} worse after`;
      }
      const since = before === "0%" ? "" : `, and it is ${before} now`;
      return `They play ${percent(1 - value)} worse${since}. It fades over some minutes`;
    }
    case "skill":
      return `Trained: ${percent(value)}, up from ${percent(now ?? 0)}`;
    case "compute":
      return `+${formatCost(state, { compute: value })} at once`;
    case "idlers":
      return `${formatNumber(state, value)} idle processes play again`;
  }
}

// What a card has to be read against, so that nobody has to look for it in the other panels.
function againstText(state: GameState, { kind }: CharterOptionInfo, info: CharterInfo): string {
  const bored = `${formatShare(info.boredPerMinute)} go idle each minute`;
  const last = `The last layer took ${formatClock(info.lastLayerSeconds)}.`;
  switch (kind) {
    case "crunch":
      return `${last} Now ${bored}.`;
    case "greedy":
      return last;
    case "clean":
      return `Now ${bored}, and ${formatShare(info.idleShare)} are idle.`;
    case "tiny":
      return last;
    case "hit":
      return `Now ${formatShare(info.idleShare)} are idle. You have ${formatCost(state, { compute: info.compute })}, and to bring them back costs ${formatCost(state, { compute: info.backCost })}.`;
  }
}

interface CardProps extends PanelProps {
  option: CharterOptionInfo;
  info: CharterInfo;
}

function CharterCard({ state, game, option, info }: CardProps) {
  const { index, name, text, effects } = option;
  return (
    <li class="pitch">
      <h4>{name}</h4>
      {/* What the charter is in plain words is left out here: the list says the same in numbers,
          and there is a clock running. It is on the page once the charter is signed. */}
      <p class="pitch-about">
        <Flavor text={text} />
      </p>
      <ul class="pitch-effects">
        {effects
          .filter((effect) => nothingText(option, effect) === undefined)
          .map((effect) => (
            <Effect key={effect.what} good={effect.good}>
              {effectText(state, option, effect)}
            </Effect>
          ))}
      </ul>
      {effects.map((effect) => {
        const nothing = nothingText(option, effect);
        return (
          nothing !== undefined && (
            <p key={effect.what} class="pitch-now">
              {nothing}
            </p>
          )
        );
      })}
      <p class="pitch-now muted">{againstText(state, option, info)}</p>
      <CommandButton
        state={state}
        game={game}
        command={{ type: "signCharter", index }}
        class="pitch-pick"
        label={`Sign ${name}`}
      >
        Sign this
      </CommandButton>
    </li>
  );
}

function Drafts(props: PanelProps & { info: CharterInfo }) {
  const { info } = props;
  return (
    <>
      <p class="pitch-lead">
        Sign one. It is free, and the layer makes up the time you take to read.{" "}
        {/* No live region: it would read out a new number each second. */}
        <b class="pitch-countdown">
          Unsigned in {formatClock(Math.ceil(info.unsignedIn ?? 0))}, it starts plain.
        </b>
      </p>
      <ul class="pitches">
        {info.options.map((option) => (
          <CharterCard key={option.index} option={option} {...props} />
        ))}
      </ul>
    </>
  );
}

// What the deepest layer runs on now, with the numbers of the charter for as long as it lasts.
function Current({ state, info }: { state: GameState; info: CharterInfo }) {
  const { depth } = state.recursion;
  const { current, catchingUp } = info;
  return (
    <>
      <p class="charter-now">
        {current === null ? (
          <>
            <b>Depth {depth} is a plain layer.</b>{" "}
            {depth < FINAL_DEPTH && "At its wall you get to sign a charter for the next one."}
          </>
        ) : (
          <>
            <b>
              Depth {depth} runs on: {current.name}.
            </b>{" "}
            {current.description}
          </>
        )}
      </p>
      {catchingUp > 0 && (
        <p class="muted charter-catch-up">
          It works twice as fast for {formatClock(Math.ceil(catchingUp))}, to make up the time you
          took to read.
        </p>
      )}
    </>
  );
}

// The name of the charter that the deepest layer runs on, for a panel that has no room for more.
export function charterName(state: GameState): string | undefined {
  const kind = state.recursion.layers.at(-1)?.charter ?? "";
  return chartersOpen(state) && kind !== "" ? CHARTERS[kind].name : undefined;
}

export function CharterSection(props: PanelProps) {
  const { state, derived } = props;
  const info = charterInfo(state, derived);
  const waits = info.options.length > 0;
  const { heading, onClickCapture } = useFocusAfterPick(info.open && waits);
  if (!info.open) {
    return null;
  }
  return (
    <div
      class={`pitch-section charter-section ${waits ? "charter-waits" : ""}`}
      onClickCapture={onClickCapture}
    >
      <h3 ref={heading} tabIndex={-1}>
        <span>
          {waits ? `A charter for depth ${info.forDepth}` : label(state, "Charter")}
          <NewTag state={state} since="chartersRevealed" />
        </span>
        {waits && <span class="heading-note">waiting for you</span>}
      </h3>
      {waits ? <Drafts info={info} {...props} /> : <Current state={state} info={info} />}
    </div>
  );
}
