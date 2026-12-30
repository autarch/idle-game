import { PITCH_FIRST_PROGRESS, PITCH_SECONDS } from "../content/pitches";
import { drawPitch, pitchesOpen, pitchSpeed, runPitchAuto } from "../pitches";
import type { System } from "./types";

// The designers work on a pitch while the studio works: with the player there, in a hidden tab,
// and for the first part of time away. That is the rule for code, ideas, and the automatic
// buyers too. A pitch that is ready waits for the player for as long as it takes, and the
// designers do not start the next one before it is answered.
//
// The Generator, once it answers pitches, keeps the same hours. So a studio that is left alone
// gets some pitches answered at the Generator's lower worth and then goes home. Being away is
// never better than being there: a player who is there gets the same answers if they do nothing,
// and all of an idea if they pick.
export const pitchesSystem: System = {
  id: "pitches",
  run(state, { dt, derived, presence }) {
    const { pitch } = state;
    if (!pitchesOpen(state)) {
      // Phase 3 has no designers and no studio to pitch to. An idea left on the table goes with
      // them.
      pitch.offer = null;
      pitch.progress = 0;
      pitch.waited = 0;
      return;
    }
    if (presence === "nobody") {
      // Everyone has gone home. The Generator starts its wait again, so that a player who comes
      // back to a pitch on the table gets all of the time to pick.
      pitch.waited = 0;
      return;
    }
    if (pitch.offer !== null) {
      runPitchAuto(state, dt);
      return;
    }
    const speed = pitchSpeed(state, derived);
    if (speed <= 0) {
      return;
    }
    if (state.stats.pitchesTaken + state.stats.pitchesAuto === 0) {
      pitch.progress = Math.max(pitch.progress, PITCH_FIRST_PROGRESS);
    }
    pitch.progress = Math.min(1, pitch.progress + (speed * dt) / PITCH_SECONDS);
    if (pitch.progress >= 1) {
      pitch.offer = drawPitch(state);
      pitch.waited = 0;
    }
  },
};
