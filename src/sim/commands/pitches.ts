import { pitchRedrawLine } from "../lines";
import { addLog } from "../log";
import { drawPitch, pitchAutoUnlocked, pitchesOpen, pitchRedrawCost, takePitch } from "../pitches";
import { canAfford, pay } from "../resources";
import type { CommandHandlers } from "./types";

export type PitchCommand =
  // Takes one of the ideas on the table, by its place in the list.
  | { type: "answerPitch"; index: number }
  // Sends the designers back for other ideas. It costs ideas, and works once for each pitch.
  | { type: "redrawPitch" }
  // Lets the Generator answer, or not.
  | { type: "setPitchAuto"; on: boolean };

export const pitchHandlers: CommandHandlers<PitchCommand> = {
  answerPitch: {
    canApply: (state, { index }) =>
      pitchesOpen(state) &&
      Number.isInteger(index) &&
      state.pitch.offer?.options[index] !== undefined,
    apply: (state, { index }) => {
      takePitch(state, index);
    },
  },
  redrawPitch: {
    canApply: (state) => {
      const { offer } = state.pitch;
      return (
        pitchesOpen(state) &&
        offer !== null &&
        !offer.redrawn &&
        canAfford(state, { ideas: pitchRedrawCost(state) })
      );
    },
    apply: (state) => {
      pay(state, { ideas: pitchRedrawCost(state) });
      // The Generator waits again, so that the player has time to read the new ones.
      state.pitch.offer = { ...drawPitch(state), redrawn: true };
      state.pitch.waited = 0;
      addLog(state, pitchRedrawLine(state));
    },
  },
  setPitchAuto: {
    canApply: (state, { on }) => typeof on === "boolean" && pitchAutoUnlocked(state),
    apply: (state, { on }) => {
      state.pitch.auto = on;
      // Its wait starts again. A pitch that has been on the table for minutes would else be gone
      // in the same instant, with no time for the player to pick.
      state.pitch.waited = 0;
    },
  },
};
