import { DESIGN_METER_TOP, DESIGN_TOO_LITTLE, DESIGN_TOO_MUCH } from "../../sim/content/design";
import { reached } from "../../sim/milestones";
import { type DesignInfo, designInfo } from "../../sim/platform";
import type { GameState } from "../../sim/state";
import { formatSigned } from "../format";
import { NewTag } from "../shared/NewTag";
import type { PanelProps } from "../types";

// Between these it hardly matters whom the player hires next, so the page says nothing about it.
const TOO_LITTLE = DESIGN_TOO_LITTLE;
const TOO_MUCH = DESIGN_TOO_MUCH;
// The right end of the meter. More than this is as good as this.
const METER_TOP = DESIGN_METER_TOP;

export const designShown = (state: GameState): boolean =>
  state.phase === 2 && reached(state, "designRevealed");

const byGenerator = ({ fromGenerator, fromDesigners }: DesignInfo) => fromGenerator > fromDesigners;

function verdict(info: DesignInfo): { text: string; bad: boolean } {
  if (byGenerator(info)) {
    return { text: "The Generator designs the games now. It did not ask.", bad: false };
  }
  if (info.coverage < TOO_LITTLE) {
    return {
      text: "Too much code, too little design. The games feel empty. Hire designers.",
      bad: true,
    };
  }
  if (info.coverage > TOO_MUCH) {
    return { text: "More design than there is code to use it. Hire programmers.", bad: true };
  }
  return { text: "Enough design for the code there is.", bad: false };
}

export function DesignSection({ state, derived }: PanelProps) {
  const info = designInfo(state, derived);
  if (!designShown(state) || !info.counts) {
    return null;
  }
  const { coverage, effects } = info;
  const { text, bad } = verdict(info);
  const share = (value: number) => Math.min(1, value / METER_TOP);
  // Without any code there is no end to how much of it is covered.
  const percent = coverage < 10 ? `${Math.round(coverage * 100)}%` : "all";
  return (
    <div class="design">
      <h3>
        <span>
          Design
          <NewTag state={state} since="designRevealed" />
        </span>
        <span class="heading-note">
          new games pull x{effects.pullMult.toFixed(2)}, stars {formatSigned(effects.stars, 2)}
        </span>
      </h3>
      <div
        class={`design-meter ${bad ? "off" : ""}`}
        role="img"
        aria-label={`Design covers ${percent} of the new code. About right is ${TOO_LITTLE * 100}% to ${TOO_MUCH * 100}%.`}
      >
        <span
          class="design-zone"
          style={{
            left: `${share(TOO_LITTLE) * 100}%`,
            right: `${(1 - share(TOO_MUCH)) * 100}%`,
          }}
        />
        <span class="design-level" style={{ transform: `scaleX(${share(coverage)})` }} />
      </div>
      <p class="design-text">
        <span>
          Covers <b>{percent}</b> of the new code.
        </span>{" "}
        <span class={bad ? "bad" : "muted"}>{text}</span>
      </p>
    </div>
  );
}

// Goes next to the hire button of the two roles that the design meter weighs against each other.
export function OneMoreNote({
  state,
  derived,
  id,
}: Pick<PanelProps, "state" | "derived"> & { id: string }) {
  if ((id !== "designer" && id !== "programmer") || !designShown(state)) {
    return null;
  }
  const info = designInfo(state, derived);
  if (!info.counts) {
    return null;
  }
  const isDesigner = id === "designer";
  const gain = (isDesigner ? info.gainPerDesigner : info.gainPerProgrammer) * 100;
  const stars = isDesigner ? info.starsPerDesigner : info.starsPerProgrammer;
  return (
    <span class="one-more">
      {" "}
      One more now: <b>{formatSigned(gain, 2)}%</b> pull from new games
      {Math.abs(stars) >= 0.001 && `, ${formatSigned(stars, 3)} stars`}.
    </span>
  );
}
