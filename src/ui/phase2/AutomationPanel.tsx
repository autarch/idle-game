import { HIRING_FOCUS_IDS, type HiringFocus } from "../../sim/content/automation";
import type { MilestoneId } from "../../sim/content/milestones";
import { automationUnlocked, hiringFocusUnlocked } from "../../sim/platform";
import { AUTOMATION_IDS, type AutomationId } from "../../sim/state";
import { CommandButton } from "../shared/CommandButton";
import { NewTag } from "../shared/NewTag";
import type { PanelProps } from "../types";

interface Chore {
  name: string;
  on: string;
  // Two of these go off by the player's own hand, so this says what did it.
  off: string;
  since: MilestoneId;
}

const CHORES: Readonly<Record<AutomationId, Chore>> = {
  greed: {
    name: "Greed",
    on: "A/B testing sets it. Move the greed slider to take it back.",
    off: "You set it yourself. It turned off when you moved the slider.",
    since: "autoGreedOn",
  },
  hiring: {
    name: "Hiring",
    on: "HR hires whenever there is money. They send the same email every time.",
    off: "Nobody is hired unless you do it. Letting someone go turns this off.",
    since: "autoHiringOn",
  },
  purchasing: {
    name: "Purchasing",
    on: "Buys scripts and hardware with small change.",
    off: "You sign for everything yourself.",
    since: "autoPurchasingOn",
  },
  training: {
    name: "Training",
    on: "The Generator trains as soon as it can. It also buys what it needs to stay cool and be heard.",
    off: "The Generator waits for you. It says that this is fine.",
    since: "autoTrainingOn",
  },
};

const FOCUSES: Readonly<Record<HiringFocus, string>> = {
  programmers: "More code",
  balanced: "Balanced",
  designers: "More design",
};

function HiringFocusPicker({ state, game }: PanelProps) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would need a legend, and the text next to it says it.
    <div class="focus-picker" role="group" aria-label="Hiring focus">
      <span>
        Who HR looks for:
        <NewTag state={state} since="hiringFocusRevealed" />
      </span>
      {HIRING_FOCUS_IDS.map((focus) => {
        const chosen = state.hiringFocus === focus;
        return (
          <CommandButton
            key={focus}
            state={state}
            game={game}
            command={{ type: "setHiringFocus", focus }}
            class="switch"
            pressed={chosen}
          >
            {FOCUSES[focus]}
          </CommandButton>
        );
      })}
    </div>
  );
}

export function AutomationPanel(props: PanelProps) {
  const { state, game } = props;
  const lifted = AUTOMATION_IDS.filter((id) => automationUnlocked(state, id));
  return (
    <section class="panel automation-panel">
      <h2>
        <span>Things you no longer do</span>
        <span class="heading-note">
          {lifted.length} of {AUTOMATION_IDS.length}
        </span>
      </h2>
      <ul class="chores">
        {lifted.map((id) => {
          const { name, on, off, since } = CHORES[id];
          const isOn = state.automation[id];
          return (
            <li key={id} class={isOn ? "" : "chore-off"}>
              <CommandButton
                state={state}
                game={game}
                command={{ type: "setAutomation", id, on: !isOn }}
                class="switch"
                pressed={isOn}
                label={`Automatic ${name.toLowerCase()}`}
              >
                {isOn ? "on" : "off"}
              </CommandButton>
              <div>
                <b>{name}</b>
                <NewTag state={state} since={since} />
                <p class="muted">{isOn ? on : off}</p>
                {id === "hiring" && hiringFocusUnlocked(state) && <HiringFocusPicker {...props} />}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
