import { render } from "preact";
import { gameTitle } from "./sim/endings";
import { hasFlag } from "./sim/state";
import { App } from "./ui/App";
import { allowedInEnding } from "./ui/ending";
import { OtherTab } from "./ui/OtherTab";
import { Session } from "./ui/session";
import { SaveStore } from "./ui/storage";
import "./ui/style.css";
import "./ui/phase2/phase2.css";
import "./ui/phase3/phase3.css";
import "./ui/phase3/tiny.css";
import type { GameHandle } from "./ui/types";

const BEAT_MS = 100;
// With the Frame skip research, the page is only drawn on every so many beats.
const SKIPPED_BEATS = 5;
const AUTOSAVE_MS = 30_000;

const root = document.getElementById("root");
if (root === null) {
  throw new Error("index.html has no #root element");
}

const session = new Session(new SaveStore(() => localStorage), {
  uptime: () => performance.now(),
  wall: () => Date.now(),
});
let renderDebugBar = () => {};

// A press of the player is always drawn at once, whatever the page does to save frames.
let pressed = false;
const game: GameHandle = {
  ...session.game,
  dispatch: (command) => {
    const applied = allowedInEnding(session.state, command) && session.game.dispatch(command);
    pressed ||= applied;
    return applied;
  },
};

// "Ship it" and "Start again" put a new game into the same state object, so the session does not
// know about them. These say which game the page was last drawn for.
let drawn = { generation: session.generation, ...session.state.legacy };
let justShipped = false;
let newRun = false;
let beats = 0;

const draw = () => {
  if (!session.needsRender || document.hidden) {
    return;
  }
  beats += 1;
  const skips = hasFlag(session.state, "frameSkip") && session.state.ending?.stage !== "over";
  if (skips && !pressed && !session.stopped && beats % SKIPPED_BEATS !== 0) {
    return;
  }
  pressed = false;
  session.needsRender = false;
  if (session.stopped) {
    // A reload picks up the save that the other tab makes when it hears about this one.
    render(<OtherTab onTakeOver={() => window.location.reload()} />, root);
    return;
  }
  const { state, generation } = session;
  const { runs, released } = state.legacy;
  if (generation !== drawn.generation) {
    justShipped = false;
    newRun = false;
  } else if (runs !== drawn.runs || released !== drawn.released) {
    justShipped = runs > drawn.runs;
    newRun = true;
    // The old game is gone for good, and the save should say so before anything else happens.
    session.save();
  }
  drawn = { generation, ...state.legacy };
  document.title = gameTitle(state);
  // The key throws away what the components remember about a game that was replaced.
  render(
    <App
      key={`${generation}-${runs}-${released}`}
      state={state}
      game={game}
      newRun={newRun}
      justShipped={justShipped}
      onShipSeen={() => {
        justShipped = false;
        session.needsRender = true;
      }}
    />,
    root,
  );
  renderDebugBar();
};

const beat = () => {
  session.beat();
  draw();
};

// A page can start out hidden, for example when it is opened in a new tab behind this one.
session.setVisible(!document.hidden);
beat();
// A timer, not requestAnimationFrame, because animation frames stop completely in a hidden tab.
setInterval(beat, BEAT_MS);
setInterval(() => session.save(), AUTOSAVE_MS);

// Nothing tells a page that was frozen what happened in the meantime, so it has to look.
const wake = () => {
  session.checkOwner();
  draw();
};

// Phones often close a hidden tab without any other event, so save as soon as it is hidden.
document.addEventListener("visibilitychange", () => {
  session.setVisible(!document.hidden);
  if (document.hidden) {
    session.save();
  } else {
    wake();
  }
});
window.addEventListener("pageshow", wake);
window.addEventListener("pagehide", () => session.save());
window.addEventListener("storage", ({ key, newValue }) => session.onStorage(key, newValue));

// The build replaces DEV with false and drops all of this, so the debug bar never ships.
if (import.meta.env.DEV && new URLSearchParams(window.location.search).has("debug")) {
  import("./ui/debug/DebugBar").then(({ mountDebugBar }) => {
    renderDebugBar = mountDebugBar({
      state: () => session.state,
      speed: () => session.speed,
      setSpeed: (next) => {
        session.speed = next;
        session.needsRender = true;
      },
      change: (edit) => {
        edit(session.state);
        session.needsRender = true;
      },
    });
    session.needsRender = true;
  });
}
