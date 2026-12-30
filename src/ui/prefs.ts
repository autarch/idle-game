// What the player likes, not what the game is. It is kept apart from the save, so that a new game
// does not turn the lights on.
export interface Prefs {
  dark: boolean;
  muted: boolean;
  lessMotion: boolean;
  hotkeys: boolean;
}

const KEY = "idle-game-maker-prefs";
// Dark is on from the start, but nothing listens to it before the Dark mode research. That way the
// research itself turns off the lights.
const DEFAULTS: Prefs = { dark: true, muted: false, lessMotion: false, hotkeys: true };

// What the player just bought has to do something, even if they turned it off in an older game.
export function prefsForNew(bought: { [key in "darkMode" | "sound" | "hotkeys"]: boolean }) {
  const change: Partial<Prefs> = {};
  if (bought.darkMode) {
    change.dark = true;
  }
  if (bought.sound) {
    change.muted = false;
  }
  if (bought.hotkeys) {
    change.hotkeys = true;
  }
  return change;
}

// Storage can be missing or blocked. Then the choices last until the page is closed.
export function loadPrefs(): Prefs {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    const prefs = { ...DEFAULTS };
    for (const key of Object.keys(DEFAULTS) as (keyof Prefs)[]) {
      const value = (saved as Partial<Prefs> | null)?.[key];
      if (typeof value === "boolean") {
        prefs[key] = value;
      }
    }
    return prefs;
  } catch {
    return { ...DEFAULTS };
  }
}

export function savePrefs(prefs: Prefs): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    // Nothing is lost that the player can't set again.
  }
}
