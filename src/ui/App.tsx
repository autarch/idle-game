import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { FLAGS } from "../sim/content/flags";
import { derive, legacySpeed } from "../sim/derived";
import { gameTitle } from "../sim/endings";
import { keepsakeInfo } from "../sim/keepsakes";
import { reached } from "../sim/milestones";
import { timePlayedInAll } from "../sim/played";
import { studioRates } from "../sim/rates";
import { type GameState, hasFlag } from "../sim/state";
import { endingAt, strippedPast } from "./ending";
import { momentOf, useMomentFocus } from "./focus";
import { formatTimer } from "./format";
import { useFullNumbers } from "./fullNumbers";
import { EngineHistory, PlayerHistory, StudioHistory } from "./history";
import { useHotkeys } from "./hotkeys";
import { visiblePanels } from "./panels";
import { AdOverlay } from "./phase1/AdOverlay";
import { Ghost } from "./phase1/Ghost";
import { Keepsakes } from "./phase1/Keepsakes";
import { PayAlert } from "./phase1/PayAlert";
import { Popups } from "./phase1/Popups";
import { Tutorial } from "./phase1/Tutorial";
import { EventCard } from "./phase2/EventCard";
import { NewsTicker } from "./phase2/NewsTicker";
import { Notifications } from "./phase2/Notifications";
import { SleepMode } from "./phase2/SleepMode";
import { CharterDrafts, charterWaits } from "./phase3/Charters";
import { Announcer, FromAbove, FromBelow } from "./phase3/Messages";
import { ShipCard } from "./phase3/ShipCard";
import { loadPrefs, type Prefs, prefsForNew, savePrefs } from "./prefs";
import { ResourceBar } from "./shared/ResourceBar";
import { LessMotionSwitch, SettingsMenu } from "./shared/SettingsMenu";
import { useSound } from "./sound";
import { type Tab, tabsFor } from "./tabs";
import type { AppProps, PanelDef, PanelProps, TabId } from "./types";
import { label } from "./words";

// Research changes the look of the page mostly through these classes. For example, the rules for
// the Color research all start with `.flag-color`. The last few are what the player chose.
export function rootClass(state: GameState, prefs: Prefs): string {
  const flags = FLAGS.filter((flag) => hasFlag(state, flag)).map((flag) => `flag-${flag}`);
  return [
    "app",
    `phase-${state.phase}`,
    ...flags,
    ...(state.recursion.open ? ["has-bots"] : []),
    ...(state.ending === null ? [] : ["is-ending", `ending-${state.ending.stage}`]),
    // The page takes its last shape when the numbers come, with or without tabs before that.
    ...(endingAt(state, "stats") ? ["is-bare"] : []),
    ...(hasFlag(state, "darkMode") && prefs.dark ? ["is-dark"] : []),
    // Nobody works here in phase 3, and the page must not stay red if they did when it began.
    ...(state.crunch && state.phase < 3 ? ["is-crunching"] : []),
    ...(prefs.lessMotion ? ["less-motion"] : []),
    ...(prefs.hotkeys ? [] : ["hotkeys-off"]),
  ].join(" ");
}

interface TabBarProps {
  state: GameState;
  tabs: readonly Tab[];
  open: TabId;
  onOpen: (tab: TabId) => void;
}

function TabBar({ state, tabs, open, onOpen }: TabBarProps) {
  return (
    <nav class="tab-bar" aria-label="Tabs">
      {tabs.map(({ id, name, isNew, waits }, index) => (
        <button
          key={id}
          type="button"
          class="tab"
          aria-current={id === open ? "page" : undefined}
          data-hotkey={index + 1}
          onClick={() => onOpen(id)}
        >
          {name}
          {isNew && id !== open && <span class="new-tag">{label(state, "new")}</span>}
          {waits !== undefined && (
            <>
              <span class="tab-waits" aria-hidden="true">
                !
              </span>
              <span class="visually-hidden">, {waits}</span>
            </>
          )}
          {hasFlag(state, "hotkeys") && state.ending === null && (
            <span class="key" aria-hidden="true">
              {index + 1}
            </span>
          )}
        </button>
      ))}
    </nav>
  );
}

// What is left of the earlier runs. It is small, and it is the only sign of them on a new page.
function LegacyNote({ state }: { state: GameState }) {
  const { runs, released, achievements } = state.legacy;
  if (runs === 0 && released === 0) {
    return null;
  }
  const { taken } = keepsakeInfo(state);
  const faster = Math.round((legacySpeed(state) - 1) * 100);
  return (
    <p class="legacy-note">
      {runs > 0
        ? `Run ${runs + 1}. `
        : released === 1
          ? "You let them go once. "
          : `You let them go ${released} times. `}
      {faster > 0 && `Everything is made ${faster}% faster. `}
      {achievements.length} achievements kept.
      {taken !== null && ` You kept one thing: ${taken.name}.`}
    </p>
  );
}

// The clock of someone who plays this for time. It counts the time at the screen, over all runs.
function RunTimer({ state }: { state: GameState }) {
  return (
    <p class="run-timer" role="timer" aria-label="Run time" title="Any%. No resets so far.">
      {formatTimer(timePlayedInAll(state))}
    </p>
  );
}

// Which tab to open when a new part of the game shows up while the player is there.
function wantedTab(state: GameState): TabId {
  return state.phase === 3 ? "stack" : "portfolio";
}

export function App(appProps: AppProps) {
  const { state, game, newRun = false, justShipped = false, onShipSeen, firstTab } = appProps;
  const derived = derive(state);
  const rates = studioRates(state, derived);
  const root = useRef<HTMLDivElement>(null);
  const [prefs, setAllPrefs] = useState(loadPrefs);
  const [chosenTab, setTab] = useState<TabId>(() => firstTab ?? wantedTab(state));
  // Phase 3 begins on its own tab, and so does the first look into the stack. The log says that
  // the player opens one of the studios, so the page does. A tab that the player picks after
  // that is left alone.
  const moment = `${state.phase}-${reached(state, "depth2")}`;
  const lastMoment = useRef(moment);
  if (lastMoment.current !== moment) {
    lastMoment.current = moment;
    if (chosenTab !== wantedTab(state)) {
      setTab(wantedTab(state));
    }
  }
  const historyRef = useRef<PlayerHistory | null>(null);
  historyRef.current ??= new PlayerHistory();
  const history = historyRef.current;
  // Sampled from the start, so that the first graphs already have something to show.
  history.sample(state);
  const engineRef = useRef<EngineHistory | null>(null);
  engineRef.current ??= new EngineHistory();
  const engineHistory = engineRef.current;
  engineHistory.sample(state);
  const studioRef = useRef<StudioHistory | null>(null);
  studioRef.current ??= new StudioHistory();
  const studioHistory = studioRef.current;
  studioHistory.sample(state, rates);
  const live = state.ending === null;
  useHotkeys(root, hasFlag(state, "hotkeys") && prefs.hotkeys && live);
  useFullNumbers(root);
  useMomentFocus(root, state, momentOf(state, newRun, justShipped));
  // The quiet ending makes no sound at all, from the first moment.
  useSound(root, state, hasFlag(state, "sound") && !prefs.muted && live);

  const setPrefs = (change: Partial<Prefs>) => {
    const next = { ...prefs, ...change };
    savePrefs(next);
    setAllPrefs(next);
  };

  const darkMode = hasFlag(state, "darkMode");
  const sound = hasFlag(state, "sound");
  const hotkeys = hasFlag(state, "hotkeys");
  const had = useRef({ darkMode, sound, hotkeys });
  useLayoutEffect(() => {
    const before = had.current;
    had.current = { darkMode, sound, hotkeys };
    const change = prefsForNew({
      darkMode: darkMode && !before.darkMode,
      sound: sound && !before.sound,
      hotkeys: hotkeys && !before.hotkeys,
    });
    if (Object.keys(change).length > 0) {
      setPrefs(change);
    }
  }, [darkMode, sound, hotkeys]);
  // Someone who chose this in an older game must be able to undo it before the settings are back.
  // Only what it was at the start counts, or the switch would vanish as soon as it is used.
  const [offerMotion] = useState(prefs.lessMotion);

  const props: PanelProps = {
    state,
    game,
    derived,
    rates,
    history,
    engineHistory,
    studioHistory,
    prefs,
    setPrefs,
  };
  const latest = state.log.at(-1);
  const panels = visiblePanels(state);
  const tabs = tabsFor(state, panels);
  const hasTabs = state.phase > 1 && hasFlag(state, "tabs");
  // When the tabs go at the end, the other tabs must not all land on the page at once. Only what
  // was open stays.
  const oneTab = hasTabs || !live;
  // The tab that was open can lose its last panel, for example when the staff go home for good.
  const usualTab = tabs.some(({ id }) => id === chosenTab) ? chosenTab : (tabs[0]?.id ?? chosenTab);
  // Some of what is in a tab leaves together with the tabs. Without a tab bar the page must not go
  // on to the next tab by itself, or that one would flash up for a moment and then leave as well.
  const tabsGone = strippedPast(state, "tabs");
  const lastTab = useRef(tabsGone ? chosenTab : usualTab);
  if (!tabsGone) {
    lastTab.current = usualTab;
  }
  const openTab = lastTab.current;
  // Drafts of a charter have a clock, so they get the middle of the page while they wait.
  const drafts = state.phase === 3 && charterWaits(state);
  const panelsIn = (area: PanelDef["area"]) =>
    panels
      .filter((panel) => panel.area === area)
      .filter((panel) => !oneTab || panel.tab === undefined || panel.tab === openTab)
      .map(({ id, Component }) => <Component key={id} {...props} />);

  return (
    <div class={rootClass(state, prefs)} ref={root}>
      {state.phase === 3 && <Announcer state={state} />}
      {state.phase === 3 && <FromAbove state={state} />}
      <header class="page-header">
        <h1 tabIndex={-1}>{gameTitle(state)}</h1>
        {hasFlag(state, "runTimer") && <RunTimer state={state} />}
        {hasFlag(state, "ghost") && <Ghost state={state} />}
        {hasFlag(state, "fairPlay") && (
          <p class="fair-badge" title="You may tell people about it. You probably will.">
            <span aria-hidden="true">✓</span> No dark patterns. Not that we would mention it.
          </p>
        )}
        {hasFlag(state, "settings") && <SettingsMenu {...props} />}
      </header>
      <ResourceBar {...props} />
      {live && <PayAlert {...props} />}
      <main class="board">
        <div class="column actions">{panelsIn("actions")}</div>
        <div class={drafts ? "column center has-drafts" : "column center"}>
          <Keepsakes state={state} game={game} />
          {state.phase === 3 && <CharterDrafts {...props} />}
          {hasFlag(state, "tutorial") && live && <Tutorial state={state} game={game} />}
          {panelsIn("always")}
          {hasTabs && <TabBar state={state} tabs={tabs} open={openTab} onOpen={setTab} />}
          {state.phase === 1 ? (
            panelsIn("games")
          ) : (
            // The key starts each tab at its top.
            <div key={openTab} class="tab-page">
              {panelsIn("games")}
            </div>
          )}
          {state.phase === 1 && <div class="feed">{panelsIn("feed")}</div>}
        </div>
        <div class="column build">
          {panelsIn("build")}
          {/* In here since it takes the place of the log on a wide screen. */}
          {state.event !== null && live && (
            <EventCard key={state.event.id} event={state.event} {...props} />
          )}
        </div>
      </main>
      <footer>
        {/* The ending waits while the player is away, so then it is not true. */}
        {hasFlag(state, "offlineProgress") && live && (
          <p class="offline-note">Works while closed. Go on, close it.</p>
        )}
        {offerMotion && !hasFlag(state, "settings") && live && <LessMotionSwitch {...props} />}
        {panelsIn("footer")}
        {/* On the last screen it is one of the final numbers. */}
        {!endingAt(state, "stats") && <LegacyNote state={state} />}
      </footer>
      {state.phase === 3 && <FromBelow state={state} />}
      {hasFlag(state, "newsTicker") && state.phase > 1 ? (
        <NewsTicker {...props} />
      ) : (
        // On a phone the log is far down the page, so its last line is also next to the buttons. In
        // the ending there are none. This row or the news is also where the toasts go on every
        // screen that is not wide, so one of the two must be there whenever a toast can be.
        live && (
          <p class="phone-ticker" aria-hidden="true">
            {latest?.text}
          </p>
        )
      )}
      {/* Nothing hangs over the page while it shuts down. */}
      {live && (
        <>
          {/* They share a corner, so they are one stack and can never cover each other. */}
          <div class="corner">
            <Popups {...props} />
            <Notifications {...props} />
          </div>
          {state.ad !== null && (
            <AdOverlay key={state.ad.id} state={state} game={game} ad={state.ad} />
          )}
          <SleepMode {...props} />
        </>
      )}
      {justShipped && <ShipCard state={state} onDone={() => onShipSeen?.()} />}
    </div>
  );
}
