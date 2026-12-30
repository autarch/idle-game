import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { PITCH_AUTO_WAIT_SECONDS } from "../../sim/content/pitches";
import { THEMES } from "../../sim/content/themes";
import {
  type PitchEffect,
  type PitchInfo,
  type PitchOptionInfo,
  pitchInfo,
} from "../../sim/pitches";
import type { GameState } from "../../sim/state";
import { formatClock, formatMoney, formatNumber, formatSigned } from "../format";
import { Bar } from "../shared/Bar";
import { CommandButton } from "../shared/CommandButton";
import { Flavor } from "../shared/Flavor";
import { NewTag } from "../shared/NewTag";
import type { PanelProps } from "../types";
import { heatWord } from "./heat";

// Each word is used from this much harm up to the next one.
const HARM: readonly [number, string][] = [
  [0, "Bugs hardly hurt right now."],
  [0.05, "Bugs hurt a little right now."],
  [0.25, "Bugs hurt a lot right now."],
  [0.6, "Bugs are ruining the games right now."],
];

const harmText = (harm: number) => HARM.findLast(([from]) => harm >= from)?.[1];

// A pitch that waits for the player. Nothing else says so on the other tabs.
export const pitchWaits = (state: GameState): boolean =>
  state.ending === null && state.pitch.offer !== null && pitchInfo(state).open;

// A part of an idea that would change nothing right now. It is said in plain words under the
// list, since a tick next to "nothing to fix" would call it a gain. Bugs are cut the way
// formatNumber cuts them, or less than one bug would read "-0 bugs".
const doesNothing = ({ what, amount }: Pick<PitchEffect, "what" | "amount">): boolean =>
  (what === "bugs" && Math.floor(Math.abs(amount)) === 0) ||
  (what === "grudge" && Math.round(amount) === 0);

// In the words that the rest of the page uses for the same things.
function effectText(state: GameState, { what, amount, theme, players }: PitchEffect): string {
  const name = theme === null ? "" : THEMES[theme].name;
  const signed = `${amount < 0 ? "-" : "+"}${formatNumber(state, Math.abs(amount))}`;
  switch (what) {
    case "stock":
      // Pull is a number that nobody can judge. The players it leads to are.
      return players === null
        ? `${signed} pull from new ${name} games`
        : players < 0
          ? `New ${name} games, but about ${formatNumber(state, -players)} fewer players`
          : `New ${name} games, for about ${formatNumber(state, players)} more players`;
    case "flood":
      return `${formatSigned(amount * 100, 0)}% flood in ${name}, so each game there pulls less`;
    case "bugs":
      return doesNothing({ what, amount }) ? "There are no bugs to fix." : `${signed} bugs`;
    case "grudge":
      // A grudge is held against the studio, so more of it is less goodwill.
      return doesNothing({ what, amount })
        ? "Nobody holds anything against you, so there is nothing to forgive."
        : `${formatSigned(-amount, 0)} goodwill for a while`;
    case "cash":
      return `+${formatMoney(state, amount)}`;
    case "data":
      return `${signed} data`;
  }
}

function Effect({ good, children }: { good: boolean; children: ComponentChildren }) {
  return (
    <li class={good ? "good" : "bad"}>
      <b aria-hidden="true">{good ? "✓" : "✗"}</b>
      <span>
        <span class="visually-hidden">{good ? "Good: " : "Bad: "}</span>
        {children}
      </span>
    </li>
  );
}

interface CardProps extends PanelProps {
  option: PitchOptionInfo;
  info: PitchInfo;
}

function PitchCard({ state, game, option, info }: CardProps) {
  const { index, kind, name, title, text, description, theme, appeal, effects } = option;
  return (
    <li class="pitch">
      <p class="pitch-kind">{name}</p>
      <h4>{title}</h4>
      <p class="pitch-about">
        {description}
        <Flavor text={text} />
      </p>
      <ul class="pitch-effects">
        {effects
          .filter((effect) => !doesNothing(effect))
          .map((effect) => (
            <Effect key={effect.what} good={effect.good}>
              {effectText(state, effect)}
            </Effect>
          ))}
      </ul>
      {effects.filter(doesNothing).map((effect) => (
        <p key={effect.what} class="pitch-now">
          {effectText(state, effect)}
        </p>
      ))}
      {theme !== null && appeal !== null && (
        <p class="pitch-now">
          {THEMES[theme].name} is{" "}
          <b>
            {heatWord(appeal)} x{appeal.toFixed(1)}
          </b>{" "}
          right now.
        </p>
      )}
      {kind === "polish" && <p class="pitch-now">{harmText(info.bugHarm)}</p>}
      <CommandButton
        state={state}
        game={game}
        command={{ type: "answerPitch", index }}
        class="pitch-pick"
        label={`Pick ${title}`}
      >
        Pick this
      </CommandButton>
    </li>
  );
}

function AutoAnswer({ state, game, info }: PanelProps & { info: PitchInfo }) {
  const { auto, autoStrength } = info;
  return (
    <div class="pitch-auto">
      <CommandButton
        state={state}
        game={game}
        command={{ type: "setPitchAuto", on: !auto }}
        class="switch"
        pressed={auto}
        label="The Generator picks"
      >
        {auto ? "on" : "off"}
      </CommandButton>
      <p>
        <b>The Generator picks.</b> It takes the first idea after {PITCH_AUTO_WAIT_SECONDS} seconds.
        It gets {Math.round(autoStrength * 100)}% of the good out of it, and all of the bad.
      </p>
    </div>
  );
}

function Working({ info }: { info: PitchInfo }) {
  const { progress, secondsLeft } = info;
  return (
    <p class="split-line pitch-working">
      <Bar value={progress} label="The next pitch" />
      <span class="figure">
        {Number.isFinite(secondsLeft)
          ? `Next pitch in ${formatClock(Math.ceil(secondsLeft))}`
          : "Nobody works on a pitch. Hire designers."}
      </span>
    </p>
  );
}

function Waiting(props: PanelProps & { info: PitchInfo }) {
  const { state, game, info } = props;
  const { redrawn } = info;
  return (
    <>
      <p class="pitch-lead">
        Pick one. It costs nothing.
        {!info.auto && " A pitch waits as long as it takes."}
        {/* Above the cards and not next to the switch, which can be out of sight below them. */}
        {info.autoIn !== null && (
          <>
            {" "}
            <b class="pitch-countdown">
              The Generator picks in {formatClock(Math.ceil(info.autoIn))}.
            </b>
          </>
        )}
      </p>
      <ul class="pitches">
        {info.options.map((option) => (
          <PitchCard key={option.index} option={option} {...props} />
        ))}
      </ul>
      <p class="pitch-redraw">
        <CommandButton
          state={state}
          game={game}
          command={{ type: "redrawPitch" }}
          progress={redrawn ? undefined : state.resources.ideas / info.redrawCost}
        >
          Ask for other ideas ({formatNumber(state, info.redrawCost)} ideas)
        </CommandButton>{" "}
        <span class="muted">
          {redrawn ? "You did that. These are the ideas they have." : "Once for each pitch."}
        </span>
      </p>
    </>
  );
}

export function PitchSection(props: PanelProps) {
  const { state, derived } = props;
  const info = pitchInfo(state, derived);
  // The cards leave the page when one is picked, by the player or by the Generator. The browser
  // would then drop the keyboard at the top of the document without a word. Only a focus that was
  // on a card counts, since a click on nothing is what the player wanted.
  const heading = useRef<HTMLHeadingElement>(null);
  const last = useRef<Element | null>(null);
  const wasInside = useRef(false);
  // The page is drawn a few times a second, so a quick press can come before any drawing has seen
  // where the focus was. The press itself is remembered for that.
  const picked = useRef(false);
  const waiting = info.open && info.options.length > 0;
  useLayoutEffect(() => {
    const { activeElement } = document;
    const dropped = activeElement === null || activeElement === document.body;
    const left = wasInside.current && last.current?.isConnected === false;
    if (!waiting && dropped && (picked.current || left)) {
      heading.current?.focus({ preventScroll: true });
    }
    if (!waiting) {
      picked.current = false;
    }
    last.current = document.activeElement;
    wasInside.current = heading.current?.parentElement?.contains(document.activeElement) === true;
  });
  if (!info.open || state.ending !== null) {
    return null;
  }
  const waits = info.options.length > 0;
  return (
    <div
      class="pitch-section"
      onClickCapture={(event) => {
        if (event.target instanceof Element && event.target.closest(".pitch-pick") !== null) {
          picked.current = true;
        }
      }}
    >
      <h3 ref={heading} tabIndex={-1}>
        <span>
          Pitches
          <NewTag state={state} since="pitchesRevealed" />
        </span>
        <span class="heading-note">{waits ? "waiting for you" : "ideas for what to do next"}</span>
      </h3>
      {waits ? <Waiting info={info} {...props} /> : <Working info={info} />}
      {info.autoUnlocked && <AutoAnswer info={info} {...props} />}
    </div>
  );
}
