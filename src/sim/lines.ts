import { CHARTER_UNSIGNED_LINES, CHARTERS } from "./content/charters";
import {
  AD_CLICK_LINES,
  AD_LINES,
  BONUS_LINES,
  CRATE_LEGENDARY_LINES,
  CRATE_RARE_LINE_GAP_SECONDS,
  CRATE_RARE_LINES,
} from "./content/darkPatterns";
import { type ChoiceDef, EVENTS, type EventDef } from "./content/events";
import { LAYOFFS } from "./content/generator";
import type { StaffId } from "./content/ids";
import { CHARTER_IDS, type CharterId, PITCH_KIND_IDS, type PitchKindId } from "./content/ids";
import {
  CRUNCH_MACHINES_OFF_LINES,
  CRUNCH_MACHINES_ON_LINES,
  CRUNCH_OFF_LINES,
  CRUNCH_ON_LINES,
  CRUNCH_SOLO_LINES,
  FIRE_LINES,
  FORUM_GAME_LINE_CHANCE,
  FORUM_GAME_LINES,
  FORUM_LINES,
  HIRE_LEADS,
  HIRE_LINES,
  HIRE_MANY_LEADS,
  HIT_LINES,
  PAID_AGAIN_LINES,
  QUIT_LINES,
  RETIRE_LINES,
  SEQUEL_LINE_CHANCE,
  SHIP_LINES,
  SHIP_SEQUEL_LINES,
  SHIP_SUBJECT_LINES,
  SUBJECT_LINE_CHANCE,
  UNPAID_LINES,
  UPDATE_LEADS,
  UPDATE_NOTES,
  UPDATE_SUBJECT_NOTES,
} from "./content/lines";
import { PITCH_AUTO_LINES, PITCH_REDRAW_LINES, PITCHES } from "./content/pitches";
import { GEM_ITEMS, type GemItemDef, NOTIFICATION_LINES } from "./content/platformDarkPatterns";
import {
  BATCH_LINES,
  BATCH_ONE_LINES,
  CULL_LINES,
  IDLER_LINE_GAP_SECONDS,
  REENGAGE_LINES,
} from "./content/platformLines";
import { followsOneOf, newPersonName, subjectOf } from "./names";
import { textChance } from "./rng";
import type { Game, GameState, LootRarity } from "./state";
import { fill, pickLine, saidLately, sayNumber, usedLately } from "./text";

// The lines of the log that come up again and again. Each kind remembers what it said lately and
// does not say it again soon, and all of them draw from the stream for words. To add a kind, put
// its lines in content/ and a function here.

// No line in the log is longer than this. Longer ones wrap badly in the toasts.
export const LOG_LINE_MAX = 110;

// Every list that a kind draws from. A kind remembers as many uses as it has lines, so that no line
// comes back while there is another one in its list that the player has not read. With a shorter
// memory some lines were said twice in a run before others were said once.
const LISTS: Readonly<Record<string, readonly (readonly string[])[]>> = {
  ship: [SHIP_LINES, SHIP_SUBJECT_LINES, SHIP_SEQUEL_LINES],
  hit: [HIT_LINES],
  updateLead: [UPDATE_LEADS],
  updateNote: [UPDATE_NOTES, UPDATE_SUBJECT_NOTES],
  retire: [RETIRE_LINES],
  forum: [FORUM_LINES, FORUM_GAME_LINES],
  hireLead: [HIRE_LEADS],
  hireManyLead: [HIRE_MANY_LEADS],
  ...Object.fromEntries(Object.entries(HIRE_LINES).map(([id, lines]) => [`hire.${id}`, [lines]])),
  quit: [QUIT_LINES],
  fire: [FIRE_LINES],
  crunchOn: [CRUNCH_ON_LINES],
  crunchOff: [CRUNCH_OFF_LINES],
  crunchMachinesOn: [CRUNCH_MACHINES_ON_LINES],
  crunchMachinesOff: [CRUNCH_MACHINES_OFF_LINES],
  crunchSolo: [CRUNCH_SOLO_LINES],
  unpaid: [UNPAID_LINES],
  paidAgain: [PAID_AGAIN_LINES],
  batch: [BATCH_LINES],
  batchOne: [BATCH_ONE_LINES],
  ad: [AD_LINES],
  adClick: [AD_CLICK_LINES],
  bonus: [BONUS_LINES],
  "crate.rare": [CRATE_RARE_LINES],
  "crate.legendary": [CRATE_LEGENDARY_LINES],
  notification: [NOTIFICATION_LINES],
  cull: [CULL_LINES],
  reengage: [REENGAGE_LINES],
  // All events share one memory for their questions and one for their answers, so that the game
  // state does not grow a list for every choice there is.
  eventText: EVENTS.map(({ text, texts }) => [text, ...texts]),
  eventAnswer: EVENTS.flatMap(({ choices }) => choices.map(({ log, logs }) => [log, ...logs])),
  gemItem: GEM_ITEMS.map(({ log, logs }) => [log, ...logs]),
  layoff: LAYOFFS.map(({ log, logs }) => [log, ...logs]),
  // One memory for all kinds of pitch, like the events.
  pitch: PITCH_KIND_IDS.map((id) => PITCHES[id].taken),
  pitchAuto: [PITCH_AUTO_LINES],
  pitchRedraw: [PITCH_REDRAW_LINES],
  // One memory for the jokes on the drafts and one for what the log says about a signature.
  charterText: CHARTER_IDS.map((id) => CHARTERS[id].texts),
  charter: CHARTER_IDS.map((id) => CHARTERS[id].signed),
  charterUnsigned: [CHARTER_UNSIGNED_LINES],
};

const memoryOf = (kind: string): number | undefined =>
  LISTS[kind]?.reduce((sum, lines) => sum + lines.length, 0);

// The blanks that the name of a game can fill.
function gameWords(name: string): Record<string, string> {
  const subject = subjectOf(name)?.many.toLowerCase();
  return subject === undefined ? { game: name } : { game: name, subject };
}

// Picks a line of this kind that was not used lately and fills it in. A line that would come out
// too long with these words is left out, as long as some other line fits.
function say(
  state: GameState,
  kind: string,
  lines: readonly string[],
  words: Record<string, string> = {},
  room = LOG_LINE_MAX,
): string {
  return fill(pickLine(state, kind, fitting(lines, words, room), memoryOf(kind)), words);
}

// The lines that are short enough with these words in them, or all of them when none is.
function fitting(
  lines: readonly string[],
  words: Record<string, string>,
  room = LOG_LINE_MAX,
): readonly string[] {
  const short = lines.filter((line) => fill(line, words).length <= room);
  return short.length > 0 ? short : lines;
}

// The usual lines, or now and then the special ones, when there are any and when one of them was
// not used lately. The special lists are short, and a game that always fits them would wear them
// out.
function either(
  state: GameState,
  kind: string,
  usual: readonly string[],
  special: readonly string[] | undefined,
  chance: number,
  words: Record<string, string>,
  room = LOG_LINE_MAX,
): readonly string[] {
  const fresh = fitting(special ?? [], words, room).filter(
    (line) => !usedLately(state, kind, line),
  );
  return fresh.length > 0 && textChance(state, chance) ? fresh : usual;
}

export function shipLine(state: GameState, game: Pick<Game, "name">): string {
  const words = gameWords(game.name);
  const sequel = followsOneOf(game.name, state.games) === undefined ? undefined : SHIP_SEQUEL_LINES;
  const about = words.subject === undefined ? undefined : SHIP_SUBJECT_LINES;
  const usual = either(state, "ship", SHIP_LINES, about, SUBJECT_LINE_CHANCE, words);
  return say(state, "ship", either(state, "ship", usual, sequel, SEQUEL_LINE_CHANCE, words), words);
}

export function hitLine(state: GameState, game: Pick<Game, "name">): string {
  return say(state, "hit", HIT_LINES, { game: game.name });
}

// A lead and a note from the patch notes. The note is one that fits on the line after the lead.
export function updateLine(state: GameState, game: Pick<Game, "name" | "updates">): string {
  const words: Record<string, string> = {
    ...gameWords(game.name),
    updates: String(Math.max(1, game.updates)),
  };
  const lead = say(state, "updateLead", UPDATE_LEADS, words);
  const room = LOG_LINE_MAX - lead.length - 1;
  const about = words.subject === undefined ? undefined : UPDATE_SUBJECT_NOTES;
  const notes = either(state, "updateNote", UPDATE_NOTES, about, SUBJECT_LINE_CHANCE, words, room);
  return `${lead} ${say(state, "updateNote", notes, words, room)}`;
}

export function retireLine(state: GameState, game: Pick<Game, "name">): string {
  return say(state, "retire", RETIRE_LINES, { game: game.name });
}

// A post on the forum. Now and then it names the studio's newest game.
export function forumLine(state: GameState): string {
  const newest = state.games.findLast(({ retired }) => !retired)?.name;
  const words = { game: newest ?? "" };
  const about = newest === undefined ? undefined : FORUM_GAME_LINES;
  const lines = either(state, "forum", FORUM_LINES, about, FORUM_GAME_LINE_CHANCE, words);
  return say(state, "forum", lines, words);
}

// Someone new, or several. `title` is what the log calls one of them.
export function hireLine(state: GameState, id: StaffId, title: string, count: number): string {
  const words = { name: newPersonName(state), title, count: String(count - 1) };
  const lead =
    count === 1
      ? say(state, "hireLead", HIRE_LEADS, words)
      : say(state, "hireManyLead", HIRE_MANY_LEADS, words);
  const room = LOG_LINE_MAX - lead.length - 1;
  return `${lead} ${say(state, `hire.${id}`, HIRE_LINES[id], {}, room)}`;
}

export function quitLine(state: GameState, title: string): string {
  return say(state, "quit", QUIT_LINES, { name: newPersonName(state), title });
}

export function fireLine(state: GameState, title: string): string {
  return say(state, "fire", FIRE_LINES, { name: newPersonName(state), title });
}

// `machines` is for a studio where the code comes from machines and nobody is left who writes it.
// The usual lines are about people who work late at their desks.
export function crunchLine(state: GameState, on: boolean, machines = false): string {
  if (machines) {
    return on
      ? say(state, "crunchMachinesOn", CRUNCH_MACHINES_ON_LINES, {})
      : say(state, "crunchMachinesOff", CRUNCH_MACHINES_OFF_LINES, {});
  }
  return on
    ? say(state, "crunchOn", CRUNCH_ON_LINES, {})
    : say(state, "crunchOff", CRUNCH_OFF_LINES, {});
}

// For a studio with no staff, when its crunch ends by itself.
export function soloCrunchLine(state: GameState): string {
  return say(state, "crunchSolo", CRUNCH_SOLO_LINES, {});
}

// The lines for when the money for salaries runs out, and for when it is back.
export const payrollLines = (short: boolean): readonly string[] =>
  short ? UNPAID_LINES : PAID_AGAIN_LINES;

export function payrollLine(state: GameState, short: boolean): string {
  return say(state, short ? "unpaid" : "paidAgain", payrollLines(short), {});
}

// A batch of games shipped by hand in phase 2.
export function batchLine(state: GameState, count: number): string {
  return count <= 1
    ? say(state, "batchOne", BATCH_ONE_LINES, {})
    : say(state, "batch", BATCH_LINES, { count: String(count) });
}

// The words on an ad. The ad has more room than the log.
export function adLine(state: GameState, gameName: string): string {
  return say(state, "ad", AD_LINES, { game: gameName });
}

// What the log says when the player takes a pitch.
export function pitchLine(state: GameState, kind: PitchKindId, title: string): string {
  return say(state, "pitch", PITCHES[kind].taken, { title });
}

// The same, when the Generator took it for them.
export function pitchAutoLine(state: GameState, title: string): string {
  return say(state, "pitchAuto", PITCH_AUTO_LINES, { title });
}

export function pitchRedrawLine(state: GameState): string {
  return say(state, "pitchRedraw", PITCH_REDRAW_LINES, {});
}

// The joke on a draft of a charter.
export function charterText(state: GameState, kind: CharterId): string {
  return say(state, "charterText", CHARTERS[kind].texts);
}

// What the log says when the player signs a charter. `studio` is the one on show in the new layer.
export function charterLine(state: GameState, kind: CharterId, studio: string): string {
  return say(state, "charter", CHARTERS[kind].signed, { studio });
}

// And when nobody signed, and the layer at this depth started without one.
export function charterUnsignedLine(state: GameState, depth: number): string {
  return say(state, "charterUnsigned", CHARTER_UNSIGNED_LINES, { depth: String(depth) });
}

export function adClickLine(state: GameState): string {
  return say(state, "adClick", AD_CLICK_LINES, {});
}

// `day` is the day of the streak that was just claimed, from 1 up.
export function bonusLine(state: GameState, day: number): string {
  return say(state, "bonus", BONUS_LINES, { day: String(day) });
}

// What the log says about a crate that was opened, or nothing. The crate shows what was in it by
// itself, so junk gets no line, and a rare drop gets one only now and then. A legendary drop is
// news every time.
export function crateLine(state: GameState, item: string, rarity: LootRarity): string | undefined {
  if (rarity === "common") {
    return undefined;
  }
  if (rarity === "rare" && saidLately(state, "rareCrate", CRATE_RARE_LINE_GAP_SECONDS)) {
    return undefined;
  }
  const lines = rarity === "legendary" ? CRATE_LEGENDARY_LINES : CRATE_RARE_LINES;
  return say(state, `crate.${rarity}`, lines, { item });
}

// The wording of the question of an event, for this time. Call it once, when the event opens, and
// keep what it gives in the open event, so that the card and the log say the same thing.
export function eventText(state: GameState, event: Pick<EventDef, "text" | "texts">): string {
  return pickLine(state, "eventText", [event.text, ...event.texts], memoryOf("eventText"));
}

// The line in the log for an event that opens with this wording. The title goes in front when
// both fit on one line.
export function eventLine(event: Pick<EventDef, "title">, text: string): string {
  const titled = `${event.title}. ${text}`;
  return titled.length <= LOG_LINE_MAX ? titled : text;
}

// What the log says about the answer to an event.
export function choiceLine(state: GameState, choice: Pick<ChoiceDef, "log" | "logs">): string {
  return pickLine(state, "eventAnswer", [choice.log, ...choice.logs], memoryOf("eventAnswer"));
}

// What the log says when the player buys something in their own gem shop.
export function gemLine(state: GameState, item: Pick<GemItemDef, "log" | "logs">): string {
  return pickLine(state, "gemItem", [item.log, ...item.logs], memoryOf("gemItem"));
}

// What the log says when everyone with this job is let go. It happens once for each job in a game,
// and the memory makes the next game say it another way.
export function layoffLine(state: GameState, id: StaffId, count: number): string {
  const layoff = LAYOFFS.find((each) => each.id === id);
  const lines = layoff === undefined ? [] : [layoff.log, ...layoff.logs];
  return say(state, "layoff", lines, { count: sayNumber(count) });
}

export function notificationLine(state: GameState): string {
  return say(state, "notification", NOTIFICATION_LINES, {});
}

// What the log says about the idle processes that were brought back or ended, or nothing when it
// said so a moment ago. The policy of phase 3 can act every few seconds.
export function idlerLine(state: GameState, ended: boolean, count: number): string | undefined {
  if (saidLately(state, "idlers", IDLER_LINE_GAP_SECONDS)) {
    return undefined;
  }
  const words = { count: sayNumber(count) };
  return ended
    ? say(state, "cull", CULL_LINES, words)
    : say(state, "reengage", REENGAGE_LINES, words);
}
