import { describe, expect, it } from "vitest";
import { prefsForNew } from "./prefs";

describe("prefsForNew", () => {
  it("turns on only what was bought", () => {
    const nothing = { darkMode: false, sound: false, hotkeys: false };
    expect(prefsForNew(nothing)).toEqual({});
    expect(prefsForNew({ ...nothing, darkMode: true })).toEqual({ dark: true });
    expect(prefsForNew({ ...nothing, sound: true })).toEqual({ muted: false });
    expect(prefsForNew({ ...nothing, hotkeys: true })).toEqual({ hotkeys: true });
  });
});
