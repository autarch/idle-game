import type { RefObject } from "preact";
import { useEffect, useRef } from "preact/hooks";
import type { GameState } from "../sim/state";

// Each note is [hertz, seconds from the start].
type Tune = readonly (readonly [number, number])[];

const CLICK: Tune = [[520, 0]];
const BUY: Tune = [
  [440, 0],
  [660, 0.07],
];
const RESEARCH: Tune = [
  [523, 0],
  [659, 0.08],
  [784, 0.16],
  [1047, 0.24],
];
const NOTIFICATION: Tune = [
  [988, 0],
  [1319, 0.09],
];
const EVENT: Tune = [
  [330, 0],
  [262, 0.16],
];
const LAYOFF: Tune = [
  [196, 0],
  [147, 0.25],
];

const NOTE_SECONDS = 0.16;
// Quiet, since it plays on every click.
const VOLUME = 0.05;

function play(context: AudioContext, tune: Tune): void {
  for (const [hertz, delay] of tune) {
    const start = context.currentTime + delay;
    const note = context.createOscillator();
    const volume = context.createGain();
    note.type = "triangle";
    note.frequency.value = hertz;
    volume.gain.setValueAtTime(VOLUME, start);
    // Ending on silence, because a tone that is cut off makes a click of its own.
    volume.gain.exponentialRampToValueAtTime(0.0001, start + NOTE_SECONDS);
    note.connect(volume).connect(context.destination);
    note.start(start);
    note.stop(start + NOTE_SECONDS);
  }
}

function tuneFor(button: Element): Tune {
  if (button.matches(".project")) {
    return RESEARCH;
  }
  if (button.matches(".lay-off")) {
    return LAYOFF;
  }
  return button.matches(".buy, .rival-action, .gem-item") ? BUY : CLICK;
}

// Small beeps made on the spot, so there are no sound files to load.
export function useSound(root: RefObject<HTMLElement | null>, state: GameState, on: boolean): void {
  const contextRef = useRef<AudioContext | null>(null);
  const beep = (tune: Tune) => {
    if (contextRef.current?.state === "running") {
      play(contextRef.current, tune);
    }
  };

  useEffect(() => {
    const element = root.current;
    if (!on || element === null) {
      return;
    }
    const click = (event: MouseEvent) => {
      // Browsers only allow sound after a click, so the first one is the time to start.
      contextRef.current ??= new AudioContext();
      const context = contextRef.current;
      const button = event.target instanceof Element && event.target.closest(".command");
      if (button && button.getAttribute("aria-disabled") !== "true") {
        const tune = tuneFor(button);
        context.resume().then(() => play(context, tune));
      }
    };
    // While the event is on its way down, since a bought button may be gone when it comes back up.
    element.addEventListener("click", click, true);
    return () => {
      element.removeEventListener("click", click, true);
      contextRef.current?.close();
      contextRef.current = null;
    };
  }, [root, on]);

  const event = state.event?.id ?? 0;
  const notification = state.notifications.at(-1)?.id ?? 0;
  useEffect(() => {
    if (event > 0) {
      beep(EVENT);
    }
  }, [event]);
  useEffect(() => {
    if (notification > 0) {
      beep(NOTIFICATION);
    }
  }, [notification]);
}
