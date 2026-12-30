import { hasFlag } from "../../sim/state";
import type { Prefs } from "../prefs";
import type { PanelProps } from "../types";
import { NewTag } from "./NewTag";
import { SavePanel } from "./SavePanel";

interface SwitchProps {
  name: string;
  note: string;
  on: boolean;
  onChange: (on: boolean) => void;
  // Settings for things that are not researched yet are there, but do nothing.
  missing?: boolean;
}

function Switch({ name, note, on, onChange, missing = false }: SwitchProps) {
  return (
    <label class={`setting ${missing ? "setting-missing" : ""}`}>
      <input
        type="checkbox"
        checked={on && !missing}
        disabled={missing}
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
      <span>
        <b>{name}</b>
        <small>{missing ? "Not invented yet." : note}</small>
      </span>
    </label>
  );
}

export function LessMotionSwitch({ prefs, setPrefs }: PanelProps) {
  return (
    <Switch
      name="Less motion"
      note="Nothing slides, flies or shakes."
      on={prefs.lessMotion}
      onChange={(lessMotion) => setPrefs({ lessMotion })}
    />
  );
}

// Has the save tools too, which are at the bottom of the page before there is a menu for them.
export function SettingsMenu(props: PanelProps) {
  const { state, prefs, setPrefs } = props;
  const live = state.ending === null;
  const set = (key: keyof Prefs, flip: boolean) => (on: boolean) =>
    setPrefs({ [key]: flip ? !on : on });
  return (
    <details class="settings-menu">
      <summary>
        Settings
        <NewTag state={state} since="settingsOn" />
      </summary>
      <div class="panel">
        <Switch
          name="Dark mode"
          note="Easier on the eyes. That is the problem."
          on={prefs.dark}
          onChange={set("dark", false)}
          missing={!hasFlag(state, "darkMode")}
        />
        {/* The ending has no sound and no keys, so these would do nothing. */}
        {live && (
          <>
            <Switch
              name="Sound"
              note="Small dings."
              on={!prefs.muted}
              onChange={set("muted", true)}
              missing={!hasFlag(state, "sound")}
            />
            <Switch
              name="Hotkeys"
              note="One key for each button. Off if you use the keys for something else."
              on={prefs.hotkeys}
              onChange={set("hotkeys", false)}
              missing={!hasFlag(state, "hotkeys")}
            />
          </>
        )}
        <LessMotionSwitch {...props} />
        {/* A reset or an old save would cut the ending short. */}
        {live && <SavePanel {...props} />}
      </div>
    </details>
  );
}
