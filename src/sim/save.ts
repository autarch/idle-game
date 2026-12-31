import { ONE_OFFS } from "./content";
import { HIRING_FOCUS_IDS } from "./content/automation";
import { CHARTER_WAIT_SECONDS } from "./content/charters";
import { ENDING_STEPS_MOST, STRIP_SECONDS } from "./content/endings";
import { EVENTS_BY_ID } from "./content/events";
import { AUTO_UPDATE_SHARE_MAX, AUTO_UPDATE_SHARE_MIN } from "./content/games";
import { GATES } from "./content/gates";
import { GOODWILL_MAX } from "./content/goodwill";
import { GREED_MAX } from "./content/greed";
import {
  CHARTER_IDS,
  type CharterId,
  KEEPSAKE_IDS,
  type KeepsakeId,
  PITCH_KIND_IDS,
  type PitchKindId,
  PRICE_TAGS_ID,
  THEME_IDS,
  type ThemeId,
} from "./content/ids";
import { PITCH_AUTO_WAIT_SECONDS } from "./content/pitches";
import { ENERGY_MAX } from "./content/platformDarkPatterns";
import { FINAL_DEPTH, JADED_MAX, MESSAGE_GAP_MOST, WARY_MAX } from "./content/recursion";
import { textSeed } from "./rng";
import {
  type Ad,
  type AnyResourceId,
  type Boost,
  type CharterOffer,
  type CharterOption,
  createGame,
  createInitialState,
  ENDING_STAGES,
  type Ending,
  type EndingStage,
  type GameState,
  IDLE_POLICIES,
  type Layer,
  type LogEntry,
  type LootDrop,
  type OpenEvent,
  ownedCount,
  type PitchOffer,
  type PitchOption,
  type Release,
  type Review,
  type Rival,
  reached,
  SAVE_VERSION,
  type StackMessage,
} from "./state";

type Json = Record<string, unknown>;

export interface SaveFile {
  // Wall clock time in milliseconds, from the caller, because the sim has no clock of its own.
  savedAt: number;
  state: GameState;
}

// Changes a raw state from version `from` to version `from + 1`. It may change its input.
export interface Migration {
  from: number;
  migrate: (raw: Json) => Json;
}

// Version 2 has gates on the attention meter. A studio that was past one before there were any
// has it built, or the meter would fall back to the gate. A studio in phase 3 has them all, so
// that the quiet ending has something to hand over. They count as built long ago: the milestone
// is set too, so that the log does not tell of three new machines on the first tick.
//
// A game that is in its ending past the first stage gets none. Nothing was handed over there, and
// a finished game must stay as it was.
function buildPassedGates(raw: Json): Json {
  const stats = isObject(raw.stats) ? raw.stats : {};
  const most = typeof stats.mostAttention === "number" ? stats.mostAttention : 0;
  const phase = typeof raw.phase === "number" ? raw.phase : 1;
  if (isObject(raw.ending) && raw.ending.stage !== "servers") {
    return raw;
  }
  const owned: Json = isObject(raw.owned) ? raw.owned : {};
  const milestones: Json = isObject(raw.milestones) ? raw.milestones : {};
  const playedAt: Json = isObject(raw.playedAt) ? raw.playedAt : {};
  // The best guess at when: the end of phase 2 for a studio that is past it, and now for the rest.
  const at = typeof milestones.phase3 === "number" ? milestones.phase3 : raw.time;
  for (const { id, level, milestone } of GATES) {
    if (phase > 2 || (phase === 2 && most >= level)) {
      owned[id] = 1;
      milestones[milestone] ??= typeof at === "number" ? at : 0;
      if (typeof playedAt.phase3 === "number") {
        playedAt[milestone] ??= playedAt.phase3;
      }
    }
  }
  return { ...raw, owned, milestones, playedAt };
}

export const MIGRATIONS: readonly Migration[] = [{ from: 1, migrate: buildPassedGates }];

function isObject(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function migrate(raw: Json, migrations = MIGRATIONS, target = SAVE_VERSION): Json {
  let current = raw;
  let version = raw.version;
  if (typeof version !== "number" || !Number.isInteger(version)) {
    throw new Error("This save has no version.");
  }
  if (version > target) {
    throw new Error("This save is from a newer version of the game.");
  }
  while (version < target) {
    const migration = migrations.find((candidate) => candidate.from === version);
    if (migration === undefined) {
      throw new Error(`There is no way to update a save from version ${version}.`);
    }
    version += 1;
    current = { ...migration.migrate(current), version };
  }
  return current;
}

// Takes the saved value where it has the same type as the default, and the default where it does
// not. JSON turns NaN and Infinity into null, so this also repairs a number that went bad. Keys that
// have no default are kept, since tables like `owned` and `milestones` start out empty.
function mergeDefaults(defaults: unknown, saved: unknown): unknown {
  if (Array.isArray(defaults)) {
    return Array.isArray(saved) ? saved : defaults;
  }
  if (!isObject(defaults)) {
    return typeof saved === typeof defaults ? saved : defaults;
  }
  if (!isObject(saved)) {
    return defaults;
  }
  const merged: Json = { ...saved };
  for (const [key, value] of Object.entries(defaults)) {
    merged[key] = mergeDefaults(value, saved[key]);
  }
  return merged;
}

const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

// A table with no defaults, such as `owned`. mergeDefaults keeps whatever is in one, so a null or
// a word in it would turn every sum that reads it into NaN.
function numberTable(table: Record<string, unknown>): void {
  for (const [key, value] of Object.entries(table)) {
    if (!isNumber(value)) {
      delete table[key];
    }
  }
}

// A list of records. An entry that is not a record is dropped, and one with a missing or bad field
// gets that field from the blank one.
function records<T extends object>(list: readonly unknown[], blank: T): T[] {
  return list.filter(isObject).map((item) => mergeDefaults(blank, item) as T);
}

// A field that is a record or null. mergeDefaults can't check one, since the default is null.
function recordOrNull<T extends object>(value: unknown, blank: T): T | null {
  return isObject(value) ? (mergeDefaults(blank, value) as T) : null;
}

// A record with a fixed set of keys, such as the themes. mergeDefaults keeps a key that it does
// not know, with whatever is in it, and a loop over the record would then trip over it.
function onlyKeys(record: object, known: object): void {
  for (const key of Object.keys(record)) {
    if (!Object.hasOwn(known, key)) {
      delete (record as Record<string, unknown>)[key];
    }
  }
}

// The kinds of pitch that are about a theme. One of those with no theme would do nothing.
const THEMED_PITCHES: readonly PitchKindId[] = ["sequel", "newGenre"];

// A pitch that waits. An idea of a kind that does not exist is dropped, and so is one about a
// theme that does not exist or about no theme at all. A pitch with no ideas left is no pitch, so
// that the designers start on the next one.
function repairPitch(offer: unknown, now: number): PitchOffer | null {
  if (!isObject(offer) || !Array.isArray(offer.options)) {
    return null;
  }
  const options = offer.options.filter(isObject).flatMap((option): PitchOption[] => {
    const { kind, title, text } = option;
    if (
      !PITCH_KIND_IDS.includes(kind as PitchKindId) ||
      typeof title !== "string" ||
      typeof text !== "string"
    ) {
      return [];
    }
    const themed = THEMED_PITCHES.includes(kind as PitchKindId);
    if (themed && !THEME_IDS.includes(option.theme as ThemeId)) {
      return [];
    }
    const theme = themed ? (option.theme as ThemeId) : null;
    return [{ kind: kind as PitchKindId, theme, title, text }];
  });
  if (options.length === 0) {
    return null;
  }
  return {
    options,
    // No pitch was made in the future. Whoever goes by its age would wait for it for good.
    at: isNumber(offer.at) ? Math.min(now, Math.max(0, offer.at)) : now,
    redrawn: offer.redrawn === true,
  };
}

// The drafts of a charter that wait for a signature. A draft of a kind that does not exist is
// dropped. With none left there is nothing to sign, and the stack draws new ones at its wall.
function repairCharters(offer: unknown, now: number, wary: number): CharterOffer | null {
  if (!isObject(offer) || !Array.isArray(offer.options)) {
    return null;
  }
  const options = offer.options.filter(isObject).flatMap((option): CharterOption[] => {
    const { kind, text } = option;
    return CHARTER_IDS.includes(kind as CharterId) && typeof text === "string"
      ? [{ kind: kind as CharterId, text }]
      : [];
  });
  if (options.length === 0) {
    return null;
  }
  return {
    options,
    at: isNumber(offer.at) ? Math.min(now, Math.max(0, offer.at)) : now,
    // Drafts from before this was kept forgive what there is to forgive now.
    wary: isNumber(offer.wary) ? Math.min(WARY_MAX, Math.max(0, offer.wary)) : wary,
  };
}

const oneOf = <T>(allowed: readonly T[], value: unknown, fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

// Shares that the player sets with sliders. Bad ones go back to where a new game has them.
function repairShares<K extends string>(shares: Record<K, number>, start: Record<K, number>): void {
  const values = Object.values<number>(shares);
  const total = values.reduce((sum, value) => sum + value, 0);
  if (!values.every((value) => isNumber(value) && value >= 0) || !(total > 0)) {
    Object.assign(shares, start);
  }
}

type NumberKey<T> = { [K in keyof T]: T[K] extends number ? K : never }[keyof T];

// Holds numbers between the least and the most that they can be in play. One from outside is a save
// that was edited or went bad, and the closest real value is the best guess there is.
function limit<T>(record: T, keys: readonly NumberKey<T>[], least: number, most = Infinity): void {
  for (const key of keys) {
    record[key] = Math.min(most, Math.max(least, record[key] as number)) as T[NumberKey<T>];
  }
}

const BLANK_LOG: LogEntry = { id: 0, time: 0, kind: "system", text: "" };
const BLANK_REVIEW: Review = { id: 0, time: 0, gameName: "", author: "", stars: 3, text: "" };
const BLANK_AD: Ad = { id: 0, gameId: 0, gameName: "", text: "", shownAt: 0, closableAt: 0 };
const BLANK_DROP: LootDrop = { id: 0, name: "", rarity: "common", text: "" };
const BLANK_RELEASE: Release = { id: 0, time: 0, name: "", theme: THEME_IDS[0] };
const BLANK_RIVAL: Rival = {
  id: 0,
  name: "",
  boss: "",
  style: "",
  theme: THEME_IDS[0],
  players: 0,
  status: "folded",
  hit: null,
  held: 0,
};
const BLANK_BOOST: Boost = { id: 0, label: "", stat: "players", mult: 1, until: 0 };
const BLANK_EVENT: OpenEvent = { id: 0, event: "", openedAt: 0, answerBy: 0 };
const BLANK_NOTE = { id: 0, time: 0, text: "" };
const BLANK_LAYER: Layer = {
  depth: 0,
  studio: "",
  owner: "",
  game: "",
  latest: "",
  nextReleaseAt: 0,
  startedAt: 0,
  charter: "",
};
const BLANK_MESSAGE: StackMessage = { id: 0, time: 0, from: "below", depth: 0, text: "" };

// The shutdown that a save is in the middle of, or null when the save has none that makes sense.
//
// A shutdown with no stage, or with one that does not exist, becomes null: the game runs again,
// with the last two buttons where they were. Nothing says how far such a shutdown had got, so it
// could only be guessed at, and a wrong guess is a game that sits there for good or one that is
// over without having been watched. Refusing the save would cost the player the whole run, and
// this costs them three minutes. The research that the shutdown had taken off the page is put
// back by deserialize(), which does that for every game that is not shutting down.
//
// A stage that does exist is kept, so that a finished game stays finished. Its times are held
// between the start of the run and now. A stage that began in the future would never end.
function repairEnding(raw: unknown, now: number): Ending | null {
  if (!isObject(raw) || !ENDING_STAGES.includes(raw.stage as EndingStage)) {
    return null;
  }
  const moment = (value: unknown) => (isNumber(value) ? Math.min(now, Math.max(0, value)) : now);
  const startedAt = moment(raw.startedAt);
  return {
    startedAt,
    stage: raw.stage as EndingStage,
    stageAt: Math.max(startedAt, moment(raw.stageAt)),
    // Each stage counts its own steps, and none has more than a few. A count far past the end
    // would have the servers wait for a layer that is years away.
    step:
      isNumber(raw.step) && raw.step >= 0 ? Math.min(ENDING_STEPS_MOST, Math.floor(raw.step)) : 0,
    // A save from before the steps had lengths has none of this, and takes its next step at once.
    nextAt: isNumber(raw.nextAt) ? Math.min(now + STRIP_SECONDS, Math.max(0, raw.nextAt)) : 0,
  };
}

// The formulas count on these limits. A share of 900% for updates took more code than was written.
function repairLimits(state: GameState): void {
  const { autoUpdate, loot, portfolio, recursion, resources } = state;
  limit(resources, Object.keys(resources) as AnyResourceId[], 0);
  limit(resources, ["goodwill"], 0, GOODWILL_MAX);
  limit(state.owned, Object.keys(state.owned), 0);
  limit(state, ["greed"], 0, GREED_MAX);
  limit(state, ["tiredness", "staffPaidShare"], 0, 1);
  limit(state, ["energy"], 0, ENERGY_MAX);
  limit(state, ["grudge", "time"], 0);
  limit(autoUpdate, ["share"], AUTO_UPDATE_SHARE_MIN, AUTO_UPDATE_SHARE_MAX);
  limit(autoUpdate, ["pool"], 0);
  limit(loot, ["crates", "gems"], 0);
  for (const game of state.games) {
    limit(game, ["rating"], 1, 5);
    limit(game, ["freshness", "kept"], 0, 1);
    limit(game, ["players", "size", "updates"], 0);
  }
  for (const rival of state.rivals) {
    limit(rival, ["players", "held"], 0);
  }
  limit(portfolio, ["rating"], 1, 5);
  limit(portfolio, ["lines", "engine", "updates"], 0);
  limit(state.pitch, ["progress"], 0, 1);
  limit(state.pitch, ["waited"], 0, PITCH_AUTO_WAIT_SECONDS);
  for (const theme of Object.values(portfolio.themes)) {
    limit(theme, ["stock", "players", "shipped"], 0);
    limit(theme, ["flood"], 0, 1);
  }
  recursion.depth = Math.round(recursion.depth);
  limit(recursion, ["depth"], 1, FINAL_DEPTH);
  limit(recursion, ["skill", "progress", "beyond"], 0, 1);
  limit(recursion, ["wary"], 0, WARY_MAX);
  limit(recursion, ["jaded"], 0, JADED_MAX);
  limit(recursion, ["processes", "idlers", "below", "above", "unseenDescents", "autoClickDue"], 0);
  limit(recursion.charter, ["waited", "owed"], 0, CHARTER_WAIT_SECONDS);
  limit(state.legacy, ["keptAt"], 0, state.time);
}

// Everything that mergeDefaults can't see: tables and lists, fields that may be null, and values
// that have the right type and still make no sense. A save can be edited by hand, cut off, or
// written by a build with a bug in it, and it should still load into a game that runs.
function repair(state: GameState): void {
  const { loot, portfolio, recursion, text, usedNames } = state;
  const tables = [
    state.owned,
    state.milestones,
    state.playedAt,
    state.achievements,
    state.eventsSeen,
    state.laidOff,
    loot.junk,
    usedNames.games,
    usedNames.people,
    text.saidAt,
  ];
  for (const table of tables) {
    numberTable(table);
  }
  for (const [flag, on] of Object.entries(state.flags)) {
    if (typeof on !== "boolean") {
      delete state.flags[flag as keyof GameState["flags"]];
    }
  }
  for (const [kind, recent] of Object.entries(text.recent)) {
    if (!Array.isArray(recent) || !recent.every(isNumber)) {
      delete text.recent[kind];
    }
  }
  // A phase that does not exist is left as it is. There is no telling which phase it was, and the
  // page refuses such a save, which is better than a game that starts over without a word.

  const known = createInitialState(0);
  onlyKeys(portfolio.themes, known.portfolio.themes);
  onlyKeys(state.waves, known.waves);
  onlyKeys(state.allocation, known.allocation);
  onlyKeys(state.automation, known.automation);
  onlyKeys(recursion.split, known.recursion.split);

  const blankGame = createGame({ id: 0, name: "", shippedAt: 0, size: 0, quality: 1 });
  state.games = records(state.games, blankGame);
  state.log = records(state.log, BLANK_LOG).map((entry) => ({
    ...entry,
    kind: oneOf(["story", "event", "system", "achievement"], entry.kind, "system"),
  }));
  state.reviews = records(state.reviews, BLANK_REVIEW);
  state.headlines = records(state.headlines, BLANK_NOTE);
  state.notifications = records(state.notifications, BLANK_NOTE);
  state.boosts = records(state.boosts, BLANK_BOOST).filter(({ stat }) =>
    ["players", "cash", "work", "compute"].includes(stat),
  );
  // A rival or a release with a theme that does not exist would be looked up in a table and not
  // be found.
  state.rivals = records(state.rivals, BLANK_RIVAL)
    .filter(({ theme }) => THEME_IDS.includes(theme))
    .map((rival) => ({
      ...rival,
      status: oneOf(["open", "bought", "folded"], rival.status, "folded"),
      hit: recordOrNull(rival.hit, { name: "", until: 0 }),
    }));
  portfolio.recent = records(portfolio.recent, BLANK_RELEASE).filter(({ theme }) =>
    THEME_IDS.includes(theme),
  );
  // A layer with a charter that does not exist is a plain one.
  recursion.layers = records(recursion.layers, BLANK_LAYER).map((layer) => ({
    ...layer,
    charter: oneOf<CharterId | "">(CHARTER_IDS, layer.charter, ""),
  }));
  recursion.messages = records(recursion.messages, BLANK_MESSAGE).map((message) => ({
    ...message,
    from: oneOf(["below", "above"], message.from, "below"),
  }));
  recursion.idlePolicy = oneOf(IDLE_POLICIES, recursion.idlePolicy, "none");
  state.hiringFocus = oneOf(HIRING_FOCUS_IDS, state.hiringFocus, "balanced");
  state.legacy.achievements = state.legacy.achievements.filter((id) => typeof id === "string");
  state.legacy.games = state.legacy.games.filter((name) => typeof name === "string");
  const isKeepsake = (id: unknown): id is KeepsakeId => KEEPSAKE_IDS.includes(id as KeepsakeId);
  state.legacy.keepsake = oneOf<KeepsakeId | "">(KEEPSAKE_IDS, state.legacy.keepsake, "");
  state.legacy.keepsakeOffer = [...new Set(state.legacy.keepsakeOffer.filter(isKeepsake))];
  state.legacy.kept = [...new Set(state.legacy.kept.filter(isKeepsake))];
  state.legacy.lastMilestones = Object.fromEntries(
    Object.entries(state.legacy.lastMilestones).filter(([, at]) => isNumber(at) && at >= 0),
  );

  state.ad = recordOrNull(state.ad, BLANK_AD);
  loot.lastDrop = recordOrNull(loot.lastDrop, BLANK_DROP);
  if (loot.lastDrop !== null) {
    loot.lastDrop.rarity = oneOf(["common", "rare", "legendary"], loot.lastDrop.rarity, "common");
  }
  // An event that the game does not know has no answers, so nobody could close it.
  const event = recordOrNull(state.event, BLANK_EVENT);
  state.event = event !== null && EVENTS_BY_ID.has(event.event) ? event : null;
  state.ending = repairEnding(state.ending, state.time);
  // The next message is never far off. One that is would keep the final choice away for good.
  recursion.nextMessageAt = Math.min(recursion.nextMessageAt, state.time + MESSAGE_GAP_MOST);

  // The factory has to make something. The command never lets the last theme go.
  const themes = Object.values(portfolio.themes);
  if (themes.every(({ target }) => !target)) {
    for (const theme of themes) {
      theme.target = true;
    }
  }
  repairLimits(state);
  // After the limits, since it goes by the time, and the time is mended there.
  state.pitch.offer = repairPitch(state.pitch.offer, state.time);
  if (state.pitch.offer === null) {
    state.pitch.waited = 0;
  }
  recursion.charter.offer = repairCharters(recursion.charter.offer, state.time, recursion.wary);
  if (recursion.charter.offer === null) {
    recursion.charter.waited = 0;
  }
  const fresh = createInitialState(0);
  repairShares(state.allocation, fresh.allocation);
  repairShares(recursion.split, fresh.recursion.split);
}

export function serialize(state: GameState, savedAt: number): string {
  return JSON.stringify({ savedAt, state } satisfies SaveFile);
}

// Throws an Error with a message fit to show the player if the text is not a save.
export function deserialize(text: string): SaveFile {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    throw new Error("This is not a save.");
  }
  if (!isObject(file) || !isObject(file.state)) {
    throw new Error("This is not a save.");
  }

  const state = mergeDefaults(createInitialState(0), migrate(file.state)) as GameState;
  repair(state);

  // A save from before the words had a random stream of their own. It gets one from the stream it
  // has, so that two old saves do not go on to tell the same jokes.
  if (!isObject(file.state.text)) {
    state.text.rng = textSeed(state.rng);
  }
  // The greed slider used to show up by itself. A player who has it should not have to buy it.
  if (reached(state, "greedRevealed")) {
    state.owned[PRICE_TAGS_ID] = 1;
  }

  // Research that gained a flag after the player bought it should still turn that flag on. Not
  // after the player let them go, though. The shutdown takes the flags away again, for good.
  for (const def of ONE_OFFS) {
    if (state.ending === null && ownedCount(state, def.id) > 0) {
      for (const flag of def.flags ?? []) {
        state.flags[flag] = true;
      }
    }
  }
  // A game that was shipped starts with this one, and no research stands for it. A shutdown that
  // was thrown away as damaged may have taken it already.
  if (state.ending === null && state.legacy.runs > 0) {
    state.flags.autoClicker = true;
  }
  return { savedAt: typeof file.savedAt === "number" ? file.savedAt : 0, state };
}
