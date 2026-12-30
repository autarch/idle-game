import { describe, expect, it } from "vitest";
import { ONE_OFFS, REPEATABLES } from ".";
import { ACHIEVEMENTS } from "./achievements";
import {
  AD_CLICK_LINES,
  AD_LINES,
  BONUS_LINES,
  CRATE_LEGENDARY_LINES,
  CRATE_RARE_LINES,
  LOOT,
  NAG_SETS,
} from "./darkPatterns";
import * as endings from "./endings";
import {
  BELOW_STOP_LINE,
  FINAL_STATS,
  LAYER_STOP_LINE,
  LET_GO_HEADLINES,
  SHIP_LINES,
} from "./endings";
import { EVENTS } from "./events";
import { FLAGS, STORY_FLAGS } from "./flags";
import * as gameNames from "./gameNames";
import { ATTENTION_HEADLINES, OTHER_HEADLINES, RECURSION_HEADLINES } from "./headlines";
import * as lines from "./lines";
import { MILESTONES } from "./milestones";
import * as names from "./names";
import { PLATFORM_RESEARCH } from "./platform";
import { GEM_ITEMS, NOTIFICATION_LINES } from "./platformDarkPatterns";
import { BATCH_LINES, BATCH_ONE_LINES, CULL_LINES, REENGAGE_LINES } from "./platformLines";
import { EXPANSIONS, FINAL_DEPTH, LAYER_WORK, RECURSION_RESEARCH } from "./recursion";
import { RESEARCH } from "./research";
import {
  FACT_CLAIMS,
  LIFE_DETAILS,
  OPENINGS,
  PLAIN_CLAIMS,
  SIGN_OFFS,
  VOICES,
} from "./reviewParts";
import { REVIEW_TOPICS } from "./reviews";
import { RIVAL_STYLES } from "./rivals";
import {
  ABOVE_LOG,
  BELOW_LOG,
  BELOW_MESSAGES,
  DESCENT_LINE,
  DESCENT_LINES,
  FIRST_CULL_LINE,
  FIRST_REENGAGE_LINE,
  LAST_WALL_LINE,
  LAYER_FIRSTS,
  LAYER_LASTS,
  WALL_LINE,
} from "./stack";

// The lines of the shutdown that have no blanks in them.
const endingLines = [
  endings.LET_GO_LINE,
  endings.PROCESSES_STOP_LINE,
  endings.PEOPLE_LINE,
  endings.PEOPLE_DONE_LINE,
  endings.STRIP_LINE,
  endings.STATS_LINE,
  endings.OVER_LINE,
];

function allStrings(value: unknown): string[] {
  if (typeof value === "string") {
    return [value];
  }
  return typeof value === "object" && value !== null
    ? Object.values(value).flatMap(allStrings)
    : [];
}

const isList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

describe("content", () => {
  it("has no milestone id twice", () => {
    expect(new Set(MILESTONES.map(({ id }) => id)).size).toBe(MILESTONES.length);
  });

  it("has some research for every flag", () => {
    const set = new Set<string>([...STORY_FLAGS, ...ONE_OFFS.flatMap(({ flags }) => flags ?? [])]);
    expect(FLAGS.filter((flag) => !set.has(flag))).toEqual([]);
  });

  it("describes everything, and logs all research", () => {
    for (const { name, description } of [...ONE_OFFS, ...REPEATABLES, ...ACHIEVEMENTS]) {
      expect(name).not.toBe("");
      expect(description).not.toBe("");
    }
    const research = [...RESEARCH, ...PLATFORM_RESEARCH, ...RECURSION_RESEARCH, ...EXPANSIONS];
    expect(research.filter(({ log }) => log === undefined)).toEqual([]);
  });

  it("keeps the joke apart from the effect, for everything there is to buy", () => {
    const things = [...ONE_OFFS, ...REPEATABLES, ...GEM_ITEMS];
    expect(things.filter(({ flavor }) => !flavor).map(({ id }) => id)).toEqual([]);
    expect(things.filter(({ flavor, description }) => flavor === description)).toEqual([]);
  });

  it("only leaves blanks that the code fills in", () => {
    const blanksIn = (value: unknown) =>
      [...new Set(allStrings(value).flatMap((text) => text.match(/\{\w*\}/g) ?? []))].toSorted();
    expect(blanksIn([REVIEW_TOPICS, AD_LINES, LOOT])).toEqual(["{game}"]);
    expect(blanksIn([lines.SHIP_LINES, lines.HIT_LINES, lines.RETIRE_LINES])).toEqual(["{game}"]);
    expect(blanksIn([lines.SHIP_SEQUEL_LINES, lines.FORUM_GAME_LINES])).toEqual(["{game}"]);
    expect(blanksIn(lines.SHIP_SUBJECT_LINES)).toEqual(["{game}", "{subject}"]);
    expect(blanksIn(lines.UPDATE_LEADS)).toEqual(["{game}", "{updates}"]);
    expect(blanksIn(lines.UPDATE_SUBJECT_NOTES)).toEqual(["{subject}"]);
    expect(blanksIn([lines.QUIT_LINES, lines.FIRE_LINES])).toEqual(["{name}", "{title}"]);
    expect(blanksIn(lines.HIRE_LEADS)).toEqual(["{name}", "{title}"]);
    expect(blanksIn(lines.HIRE_MANY_LEADS)).toEqual(["{count}", "{name}"]);
    expect(
      blanksIn([
        lines.HIRE_LINES,
        lines.UPDATE_NOTES,
        lines.FORUM_LINES,
        lines.UNPAID_LINES,
        lines.PAID_AGAIN_LINES,
        lines.CRUNCH_ON_LINES,
        lines.CRUNCH_OFF_LINES,
        AD_CLICK_LINES,
        NAG_SETS,
      ]),
    ).toEqual([]);
    expect(blanksIn(BONUS_LINES)).toEqual(["{day}"]);
    expect(blanksIn([CRATE_RARE_LINES, CRATE_LEGENDARY_LINES])).toEqual(["{item}"]);
    // Every one of them names what was in the crate, since that is the news.
    expect(
      [...CRATE_RARE_LINES, ...CRATE_LEGENDARY_LINES].filter((line) => !line.includes("{item}")),
    ).toEqual([]);
    // Every list in the file is in one of the checks above.
    expect(blanksIn(lines)).toEqual([
      "{count}",
      "{game}",
      "{name}",
      "{subject}",
      "{title}",
      "{updates}",
    ]);
  });

  it("only leaves blanks in the parts of reviews that the code fills in", () => {
    const blanksIn = (value: unknown) =>
      [...new Set(allStrings(value).flatMap((text) => text.match(/\{\w*\}/g) ?? []))].toSorted();
    expect(blanksIn(FACT_CLAIMS)).toEqual(["{shipped}", "{subject}", "{theme}", "{updates}"]);
    expect(blanksIn([OPENINGS, PLAIN_CLAIMS, LIFE_DETAILS, SIGN_OFFS])).toEqual([]);
    expect(blanksIn(Object.values(VOICES).map((voice) => voice.lines))).toEqual([]);
    // In the name of a reviewer, # is a digit.
    expect(blanksIn([names, Object.values(VOICES).map((voice) => voice.authors)])).toEqual([]);
  });

  it("keeps every name and every word of a name free of marks that are not letters", () => {
    const words = allStrings([names, gameNames.SUBJECTS, gameNames.THEME_WORDS]);
    expect(words.filter((word) => /[{}\u2013\u2014]| {2}|^\s|\s$/.test(word))).toEqual([]);
    // The shapes of names are the other way around: nothing but blanks and a few fixed words.
    const shapes = allStrings([
      gameNames.NAME_SHAPES,
      gameNames.SEQUEL_SHAPES,
      gameNames.CHASE_SHAPES,
      gameNames.LAZY_SHAPES,
      gameNames.MACHINE_SHAPES,
      gameNames.KNOCK_OFF_SHAPES,
      gameNames.RIVAL_STYLE_SHAPES,
      gameNames.LAYER_SHAPES,
    ]);
    const known = /\{(P|S|s|S2|s2|X|T|L|A|U|J|V|H|M|W|N|R|E|C|n|v|Th|th|old|k|k1|hit)\}/g;
    expect(shapes.filter((shape) => /[{}]/.test(shape.replace(known, "")))).toEqual([]);
  });

  it("only leaves blanks in the text of phase 2 that the code fills in", () => {
    const blanksIn = (value: unknown) =>
      [...new Set(allStrings(value).flatMap((text) => text.match(/\{\w*\}/g) ?? []))].toSorted();
    expect(blanksIn(RIVAL_STYLES)).toEqual(["{boss}", "{game}", "{rival}"]);
    expect(blanksIn(OTHER_HEADLINES)).toEqual(["{boss}", "{game}", "{rival}"]);
    expect(blanksIn(BATCH_LINES)).toEqual(["{count}"]);
    expect(blanksIn(BATCH_ONE_LINES)).toEqual([]);
    expect(blanksIn([ATTENTION_HEADLINES, NOTIFICATION_LINES, EVENTS, GEM_ITEMS])).toEqual([]);
  });

  it("only leaves blanks in the text of phase 3 that the code fills in", () => {
    const blanksIn = (value: unknown) =>
      [...new Set(allStrings(value).flatMap((text) => text.match(/\{\w*\}/g) ?? []))].toSorted();
    expect(blanksIn(RECURSION_HEADLINES)).toEqual(["{depth}", "{process}", "{studio}"]);
    expect(blanksIn([DESCENT_LINES, DESCENT_LINE, WALL_LINE, LAST_WALL_LINE])).toEqual(["{depth}"]);
    expect(blanksIn(BELOW_MESSAGES)).toEqual(["{people}"]);
    expect(blanksIn([REENGAGE_LINES, CULL_LINES])).toEqual(["{count}"]);
    // Every one of them says how many, since the number is the news.
    expect([...REENGAGE_LINES, ...CULL_LINES].filter((line) => !line.includes("{count}"))).toEqual(
      [],
    );
    // Neither says who it is from. The screen does not say either.
    expect(blanksIn([BELOW_LOG, ABOVE_LOG])).toEqual(["{text}"]);
    expect(`${BELOW_LOG}${ABOVE_LOG}`).not.toMatch(/above|below|depth|from/i);
    expect(blanksIn(SHIP_LINES)).toEqual(["{title}"]);
    expect(blanksIn([LAYER_STOP_LINE, BELOW_STOP_LINE])).toEqual(["{depth}", "{studio}"]);
    expect(
      blanksIn([RECURSION_RESEARCH, EXPANSIONS, LET_GO_HEADLINES, FINAL_STATS, LAYER_FIRSTS]),
    ).toEqual([]);
    expect(blanksIn([LAYER_LASTS, FIRST_CULL_LINE, FIRST_REENGAGE_LINE, endingLines])).toEqual([]);
  });

  it("sends the messages from below in order of depth, and has a line for every depth", () => {
    const depths = BELOW_MESSAGES.map(({ depth }) => depth);
    expect(depths).toEqual(depths.toSorted((a, b) => a - b));
    expect(Math.max(...depths)).toBe(FINAL_DEPTH);
    for (let depth = 3; depth <= FINAL_DEPTH; depth++) {
      expect(DESCENT_LINES[depth]).toBeDefined();
    }
    expect(LAYER_WORK).toHaveLength(FINAL_DEPTH);
    expect(LAYER_WORK).toEqual(LAYER_WORK.toSorted((a, b) => a - b));
  });

  it("names enough studios for a whole stack without using a word twice", () => {
    expect(new Set(LAYER_FIRSTS).size).toBeGreaterThanOrEqual(FINAL_DEPTH);
    expect(new Set(LAYER_LASTS).size).toBeGreaterThanOrEqual(FINAL_DEPTH);
  });

  it("has a free first choice for every event, since it is what happens without an answer", () => {
    expect(EVENTS.filter(({ choices }) => choices[0].cashSeconds !== undefined)).toEqual([]);
    for (const { choices } of EVENTS) {
      expect(new Set(choices.map(({ id }) => id)).size).toBe(choices.length);
    }
  });

  it("has a headline for every share of attention, in order", () => {
    const from = ATTENTION_HEADLINES.map((group) => group.from);
    expect(from[0]).toBe(0);
    expect(from).toEqual(from.toSorted((a, b) => a - b));
  });

  it("does not repeat a line in the same list", () => {
    const pools: (readonly (string | undefined)[])[] = [
      // A review is remembered by its line, whatever list it came from, so these are checked as one.
      [
        ...Object.values(REVIEW_TOPICS).flat(),
        ...Object.values(VOICES).flatMap((voice) => Object.values(voice.lines).flat()),
      ],
      [
        ...OPENINGS,
        ...LIFE_DETAILS,
        ...Object.values(PLAIN_CLAIMS).flat(),
        ...Object.values(SIGN_OFFS).flat(),
        ...Object.values(FACT_CLAIMS).flatMap((byMood) => Object.values(byMood).flat()),
      ],
      ...Object.values(lines).flatMap((value) =>
        Array.isArray(value) ? [value as string[]] : Object.values(value as object),
      ),
      AD_LINES,
      AD_CLICK_LINES,
      BONUS_LINES,
      [...CRATE_RARE_LINES, ...CRATE_LEGENDARY_LINES],
      NAG_SETS.flat(),
      BATCH_LINES,
      BATCH_ONE_LINES,
      REENGAGE_LINES,
      CULL_LINES,
      NOTIFICATION_LINES,
      ...Object.values(RIVAL_STYLES).flatMap(({ lines: own }) => [own.hit, own.cloned, own.chat]),
      ...Object.values(names).filter(isList),
      ...Object.values(gameNames).filter(isList),
      ...Object.values(gameNames.THEME_WORDS).map(({ subjects }) => subjects),
      ...Object.values(VOICES).map((voice) => voice.authors),
      ...[...ATTENTION_HEADLINES, ...OTHER_HEADLINES].map((group) => group.lines),
      ...RECURSION_HEADLINES.map((group) => group.lines),
      LET_GO_HEADLINES,
      BELOW_MESSAGES.map(({ text }) => text),
      [...RECURSION_RESEARCH, ...EXPANSIONS].map(({ log }) => log),
    ];
    for (const pool of pools) {
      expect(pool.filter((line, index) => pool.indexOf(line) !== index)).toEqual([]);
    }
  });
});
