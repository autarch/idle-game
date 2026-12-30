import { type Command, canApply } from "../src/sim/commands";
import { ONE_OFFS_BY_ID } from "../src/sim/content";
import { STAFF_SHARES, STAFF_SHARES_BY_FOCUS } from "../src/sim/content/automation";
import { CODERS } from "../src/sim/content/coders";
import {
  AUTO_UPDATE_BELOW_FRESHNESS,
  AUTO_UPDATE_SHARE_MAX,
  AUTO_UPDATE_SHARE_MIN,
} from "../src/sim/content/games";
import { DARK_PATTERN_IDS, type KeepsakeId, PLEDGE_ID, type StaffId } from "../src/sim/content/ids";
import { RESEARCH } from "../src/sim/content/research";
import { STAFF_BY_ID } from "../src/sim/content/staff";
import { type Derived, derive } from "../src/sim/derived";
import { bestGreed } from "../src/sim/greed";
import { reached } from "../src/sim/milestones";
import { automationOn, automationUnlocked, platformIncome } from "../src/sim/platform";
import { repeatableCost } from "../src/sim/purchases";
import { bugHarm, factoryRuns, liveGames, nextGameCode } from "../src/sim/rates";
import { canAfford } from "../src/sim/resources";
import { type GameState, ownedCount } from "../src/sim/state";
import {
  autoUpdateInfo,
  autoUpdatesRunning,
  autoUpdatesUnlocked,
  updateWorth,
} from "../src/sim/updates";
import {
  BALANCED,
  createPlatformPlayer,
  hiringFocus,
  type PlatformOptions,
} from "./platformPlayer";
import { idlersAtOnce, playRecursion, type RecursionOptions } from "./recursionPlayer";

// A pretend player. The runner calls act() once per tick and applies the commands it returns, in
// order. Commands that are not allowed are skipped, so a policy can just ask for what it wants.
export interface Policy {
  act: (state: GameState) => Command[];
}

export interface PolicyDef {
  description: string;
  // A policy may keep its own notes, like how many clicks it has made, so each run needs a new one.
  // The changes are for the choices that a player of any kind can make, such as the ending.
  create: (changes?: Partial<PlayerOptions>) => Policy;
}

export interface PlayerOptions extends PlatformOptions, RecursionOptions {
  clicksPerSecond: number;
  // Seconds between the times the player looks at the screen and does more than click.
  actEvery: number;
  // How many times the player buys the best hire in one look.
  hiresPerAct: number;
  // "tuned" looks for the sweet spot. "set once" picks 30 when the slider shows up and forgets it.
  greed: "tuned" | "set once" | number;
  crunch: "never" | "always" | "bursts";
  darkPatterns: boolean;
  // The percent of new code that automatic updates get, or "off". Left out, the player never
  // touches the switch, which leaves it on at the share it comes with.
  // "state" moves the share by what the screen says about the next update.
  autoUpdates?: number | "off" | "state";
  // Updates by hand, while the studio does not do them. Left out, the player presses the button
  // for every update that is a better deal than a new game.
  handUpdates?: boolean;
  // What the player keeps from the last run, on the card that a shipped game leaves behind: the
  // id of one, "first" for the first on the card, or "none" to travel light. A player who wants
  // one that is not on the card takes the first. Left out, it is "first".
  keepsake?: KeepsakeId | "first" | "none";
}

// Returns a function that gives the clicks due by now for a player who clicks at a steady rate.
export function steadyClicks(perSecond: number): (state: GameState) => number {
  // Counted from the first look, so that a player who takes over a game in progress does not make
  // up for all the clicks before that.
  let done: number | undefined;
  return (state) => {
    done ??= Math.floor(state.time * perSecond);
    const due = Math.floor(state.time * perSecond) - done;
    done += due;
    return due;
  };
}

// Seconds between two looks at the share for updates, for a player who moves it.
const SHARE_EVERY = 60;

const ENGINE_ID = "gameEngine";
const ENGINE = RESEARCH.find(({ id }) => id === ENGINE_ID);

function research(state: GameState, darkPatterns: boolean): Command[] {
  const skip: readonly string[] = darkPatterns ? [PLEDGE_ID] : DARK_PATTERN_IDS;
  const engineVisible = reached(state, "engineRevealed");
  const engineIdeas = ENGINE?.cost.ideas ?? 0;
  const wanted = RESEARCH.filter(
    ({ id, cost, visibleWhen }) =>
      ownedCount(state, id) === 0 &&
      !skip.includes(id) &&
      visibleWhen(state) &&
      // Once the Engine is on the list, only small things are worth a delay.
      (id === ENGINE_ID || !engineVisible || (cost.ideas ?? 0) < engineIdeas * 0.1),
  ).toSorted((a, b) => (a.cost.ideas ?? 0) - (b.cost.ideas ?? 0));
  return wanted.map(({ id }) => ({ type: "buyOneOff", id }));
}

// Buys what is furthest below its share, or the auto coder when that gives code for less.
function hire(state: GameState, derived: Derived, hiring: PlatformOptions["hiring"]): Command[] {
  // Before HR, the player does by hand what they would tell HR to do. Phase 1 has no such choice.
  const shares =
    state.phase === 2 ? STAFF_SHARES_BY_FOCUS[hiringFocus(state, hiring)] : STAFF_SHARES;
  const cost = (id: StaffId) => {
    const def = STAFF_BY_ID.get(id);
    return def === undefined ? Infinity : (repeatableCost(state, def).cash ?? 0);
  };
  const income = platformIncome(state, derived);
  const commands: Command[] = [];
  const coder = CODERS[0];
  if (coder !== undefined) {
    const coderCost = repeatableCost(state, coder).cash ?? 0;
    const programmers = STAFF_BY_ID.get("programmer")?.visibleWhen(state) === true;
    if (!programmers || coderCost < cost("programmer") / 6) {
      commands.push({ type: "buyRepeatable", id: coder.id, count: 1 });
    }
  }
  const needsQa = bugHarm(state) > 0.4 ? 3 : 1;
  const byNeed = (Object.keys(shares) as StaffId[])
    .filter((id) => STAFF_BY_ID.get(id)?.visibleWhen(state))
    .toSorted((a, b) => {
      const need = (id: StaffId) =>
        ownedCount(state, id) / (shares[id] * (id === "qa" ? needsQa : 1));
      return need(a) - need(b);
    });
  const first = byNeed[0];
  if (first !== undefined) {
    const salary = STAFF_BY_ID.get(first)?.salaryPerSecond ?? 0;
    if (derived.salaryPerSecond + salary < income * 0.75) {
      commands.push({ type: "buyRepeatable", id: first, count: 1 });
    }
  }
  return commands;
}

function shipAndUpdate(state: GameState, derived: Derived, handUpdates: boolean): Command[] {
  const shipCost = nextGameCode(state, derived);
  // Save up for the Engine when it is close, but a game that leaves enough code is still free.
  const saving = savesForEngine(state);
  if (saving && state.resources.code < shipCost + (ENGINE?.cost.code ?? 0)) {
    return [];
  }
  const commands: Command[] = [{ type: "shipGame" }];
  // With automatic updates on, the studio does this by itself.
  if (autoUpdatesRunning(state) || !handUpdates) {
    return commands;
  }
  for (const game of liveGames(state)) {
    if (
      game.freshness < AUTO_UPDATE_BELOW_FRESHNESS &&
      updateWorth(state, game, derived) >= HAND_UPDATE_WORTH
    ) {
      commands.push({ type: "updateGame", id: game.id });
    }
  }
  return commands;
}

const savesForEngine = (state: GameState): boolean =>
  reached(state, "engineRevealed") && state.resources.ideas > (ENGINE?.cost.ideas ?? 0) * 0.9;

// A player presses Update when it is at least this good a deal next to a new game.
const HAND_UPDATE_WORTH = 1;
const SHARE_STEP = 5;

// What a player who reads the line under the slider does with it: a step down when it says the
// next update is a poor deal, a step up when it says good updates wait in line. And all of the
// code goes to the Engine at the end.
function moveShare(state: GameState, derived: Derived): Command[] {
  if (!autoUpdatesUnlocked(state) || factoryRuns(state)) {
    return [];
  }
  if (savesForEngine(state)) {
    return [{ type: "setAutoUpdates", on: false }];
  }
  const { share } = state.autoUpdate;
  const { advice } = autoUpdateInfo(state, derived);
  let wanted =
    advice === "lower" ? share - SHARE_STEP : advice === "raise" ? share + SHARE_STEP : share;
  wanted = Math.min(AUTO_UPDATE_SHARE_MAX, Math.max(AUTO_UPDATE_SHARE_MIN, wanted));
  return [{ type: "setAutoUpdates", on: true, share: wanted }];
}

export function createPlayer(options: PlayerOptions): Policy {
  const clicks = steadyClicks(options.clicksPerSecond);
  const playPlatform = createPlatformPlayer(options, options.darkPatterns);
  let nextAct = 0;
  let nextShare = 0;
  let greedSet = false;

  const setGreed = (state: GameState, derived: Derived): Command[] => {
    // Moving the slider would turn the A/B tests off.
    if (!reached(state, "greedRevealed") || automationUnlocked(state, "greed")) {
      return [];
    }
    if (options.greed === "tuned") {
      return [{ type: "setGreed", value: bestGreed(state, derived) }];
    }
    if (greedSet) {
      return [];
    }
    greedSet = true;
    return [{ type: "setGreed", value: options.greed === "set once" ? 30 : options.greed }];
  };

  const setCrunch = (state: GameState): Command[] => {
    if (options.crunch === "never") {
      return [];
    }
    // Stop before people start to quit in numbers, and start again when they have slept.
    const rested = state.tiredness < (state.crunch ? 0.4 : 0.05);
    const on = options.crunch === "always" || (rested && bugHarm(state) < 0.45);
    return [{ type: "setCrunch", on }];
  };

  const keep = (state: GameState): Command[] => {
    const [first] = state.legacy.keepsakeOffer;
    const want = options.keepsake ?? "first";
    if (first === undefined || want === "none") {
      return [];
    }
    const id = want !== "first" && state.legacy.keepsakeOffer.includes(want) ? want : first;
    return [{ type: "chooseKeepsake", id }];
  };

  return {
    act: (state) => {
      const due = clicks(state);
      // A few clicks go to bugs when there are a lot of them.
      const fixing = bugHarm(state) > 0.35 && Math.floor(state.time) % 4 === 0;
      const commands: Command[] = [
        ...keep(state),
        ...Array.from({ length: due }, () => ({ type: fixing ? "fixBug" : "writeCode" }) as const),
      ];
      commands.push(...idlersAtOnce(state, options));
      if (state.time < nextAct) {
        return commands;
      }
      nextAct = state.time + options.actEvery;
      const derived = derive(state);
      if (state.ending !== null) {
        return [];
      }
      if (state.phase > 2) {
        commands.push(...playRecursion(state, options));
        return commands;
      }
      if (state.phase === 2) {
        commands.push(...playPlatform(state));
      } else {
        commands.push(
          ...research(state, options.darkPatterns),
          ...shipAndUpdate(state, derived, options.handUpdates ?? true),
        );
      }
      commands.push(...setGreed(state, derived), ...setCrunch(state));
      if (options.autoUpdates === "state") {
        if (state.time >= nextShare) {
          nextShare = state.time + SHARE_EVERY;
          commands.push(...moveShare(state, derived));
        }
      } else if (options.autoUpdates !== undefined) {
        commands.push(
          options.autoUpdates === "off"
            ? { type: "setAutoUpdates", on: false }
            : { type: "setAutoUpdates", on: true, share: options.autoUpdates },
        );
      }
      commands.push(
        { type: "claimDailyBonus" },
        { type: "clickAd" },
        { type: "openCrate" },
        { type: "buyCrate" },
        { type: "postOnForum" },
      );
      const hires =
        automationOn(state, "hiring") || savesForAnalytics(state)
          ? []
          : hire(state, derived, options.hiring);
      for (let i = 0; i < options.hiresPerAct; i++) {
        commands.push(...hires);
      }
      return commands;
    },
  };
}

// All research in phase 2 needs data, so a studio that spends each dollar on new staff before it has
// Analytics never gets anywhere. Anyone would see that and stop hiring for a moment.
function savesForAnalytics(state: GameState): boolean {
  const def = ONE_OFFS_BY_ID.get("analytics");
  return (
    state.phase === 2 &&
    def !== undefined &&
    ownedCount(state, def.id) === 0 &&
    state.resources.ideas >= (def.cost.ideas ?? 0)
  );
}

const ACTIVE: PlayerOptions = {
  clicksPerSecond: 4,
  actEvery: 0.5,
  hiresPerAct: 1,
  greed: "tuned",
  crunch: "bursts",
  darkPatterns: true,
  trends: "chase",
  trendsEvery: 20,
  allocation: BALANCED,
  cloneHits: false,
  buyRivals: true,
  layOff: true,
  answerEvents: true,
  hiring: "balanced",
  autoUpdates: "state",
  split: "staged",
  idlers: "mix",
  overhead: true,
  prestige: true,
  ending: "wait",
};

export const activePlayer = (changes: Partial<PlayerOptions> = {}): Policy =>
  createPlayer({ ...ACTIVE, ...changes });

export const POLICIES = {
  active: {
    description: "Clicks 4 times per second, buys promptly, tunes greed, uses every dark pattern.",
    create: (changes: Partial<PlayerOptions> = {}) => activePlayer(changes),
  },
  clean: {
    description: "The same as active, but takes the pledge and uses no dark patterns.",
    create: (changes: Partial<PlayerOptions> = {}) =>
      activePlayer({ ...changes, darkPatterns: false }),
  },
  casual: {
    description: "Clicks once per second, looks up every 12 seconds, sets greed once.",
    create: (changes: Partial<PlayerOptions> = {}) =>
      createPlayer({
        clicksPerSecond: 1,
        actEvery: 12,
        hiresPerAct: 3,
        greed: "set once",
        crunch: "never",
        darkPatterns: true,
        trends: "chase",
        trendsEvery: 240,
        allocation: { newGames: 55, liveOps: 15, engine: 15, bugFixing: 15 },
        cloneHits: false,
        buyRivals: true,
        layOff: true,
        answerEvents: true,
        hiring: "balanced",
        // A pitch waits a while for them, and they go by rules of thumb.
        pitches: "simple",
        pitchDelay: 20,
        // They leave the sliders where they were, and bring the idle ones back when they look.
        split: { games: 30, players: 30, build: 40 },
        idlers: "reengage",
        // The drafts of a charter wait a while for them too.
        charters: "simple",
        charterDelay: 20,
        overhead: true,
        prestige: true,
        ending: "wait",
        ...changes,
      }),
  },
  basic: {
    description: "Clicks Write code 4 times per second and ships games. Buys nothing.",
    create: () => {
      const clicks = steadyClicks(4);
      return {
        act: (state) => [
          ...Array.from({ length: clicks(state) }, () => ({ type: "writeCode" }) as const),
          { type: "shipGame" },
        ],
      };
    },
  },
} satisfies Record<string, PolicyDef>;

export type PolicyId = keyof typeof POLICIES;

// Can the player spend code, cash, or ideas on something new right now? Updates do not count, since
// a cheap update of a dying game is not much of a choice.
export function canBuySomething(state: GameState): boolean {
  return (
    canAfford(state, { code: nextGameCode(state) }) ||
    CODERS.some(({ id }) => canApply(state, { type: "buyRepeatable", id, count: 1 })) ||
    [...STAFF_BY_ID.keys()].some((id) =>
      canApply(state, { type: "buyRepeatable", id, count: 1 }),
    ) ||
    RESEARCH.some(({ id }) => canApply(state, { type: "buyOneOff", id }))
  );
}
