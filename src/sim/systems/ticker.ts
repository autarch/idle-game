import type { HeadlineShape } from "../content/headlineParts";
import {
  ATTENTION_HEADLINE_SHARE,
  ATTENTION_HEADLINES,
  BUILT_HEADLINE_SHARE,
  HEADLINE_GAP_MAX_SECONDS,
  HEADLINE_GAP_MIN_SECONDS,
  HEADLINE_MEMORY,
  HEADLINE_PART_MEMORY,
  HEADLINE_TRIES,
  HEADLINES_KEPT,
  type HeadlineGroup,
  OTHER_HEADLINES,
  RECURSION_FIRST_HEADLINE,
  RECURSION_HEADLINE_GAP_MULT,
  RECURSION_HEADLINE_NEWEST_SHARE,
  RECURSION_HEADLINES,
} from "../content/headlines";
import { openRivals } from "../platform";
import { attentionProgress } from "../rates";
import { nextTextRandom, pickText, randomInt, textInt } from "../rng";
import { type GameState, hasFlag, takeId } from "../state";
import { chooseLine, fill, pickLine, remember, sayDigits, usedLately } from "../text";
import type { System } from "./types";

// The group that fits how much people play now.
export function attentionGroup(state: GameState): HeadlineGroup {
  const now = attentionProgress(state);
  const group = ATTENTION_HEADLINES.findLast(({ from }) => now >= from) ?? ATTENTION_HEADLINES[0];
  if (group === undefined) {
    throw new Error("there are no headlines");
  }
  return group;
}

// Puts a headline on the ticker, and drops the oldest when there are too many.
export function addHeadline(state: GameState, text: string): void {
  state.headlines.push({ id: takeId(state), time: state.time, text });
  if (state.headlines.length > HEADLINES_KEPT) {
    state.headlines.shift();
  }
}

// A headline made of one part from each list of a shape. The blanks are still in it.
function buildHeadline(state: GameState, shapes: readonly HeadlineShape[]): string {
  let text = "";
  for (let i = 0; i < HEADLINE_TRIES; i++) {
    const parts = pickText(state, shapes).map((list) =>
      // Once every part of a list was used, the oldest one comes back, and lists of the same length
      // would come back in step and build the same headlines again. Later tries leave it to luck.
      i === 0 ? chooseLine(state, "headlinePart", list) : pickText(state, list),
    );
    text = parts.join(" ");
    if (!usedLately(state, "headline", text)) {
      for (const part of parts) {
        remember(state, "headlinePart", part, HEADLINE_PART_MEMORY);
      }
      break;
    }
  }
  remember(state, "headline", text, HEADLINE_MEMORY);
  return text;
}

// A headline that was not on the ticker lately, with its blanks filled in. A line counts as used
// whatever was in its blanks. All of the words come from the stream for words.
function freshLine(state: GameState, group: HeadlineGroup, words: Record<string, string>): string {
  const whole = group.lines.some((line) => !usedLately(state, "headline", line));
  const text =
    whole && nextTextRandom(state) >= BUILT_HEADLINE_SHARE
      ? pickLine(state, "headline", group.lines, HEADLINE_MEMORY)
      : buildHeadline(state, group.shapes);
  return fill(text, words);
}

function newHeadline(state: GameState): string {
  const other = OTHER_HEADLINES.filter(({ when }) => when(state));
  const story = other.length === 0 || nextTextRandom(state) < ATTENTION_HEADLINE_SHARE;
  const group = story ? attentionGroup(state) : pickText(state, other);
  const open = openRivals(state);
  const rival = open.length === 0 ? undefined : pickText(state, open);
  const { recent } = state.portfolio;
  const words = {
    rival: rival?.name ?? "A rival",
    boss: rival?.boss ?? "The boss",
    game: recent.length === 0 ? "Idle Slugs" : pickText(state, recent).name,
  };
  return freshLine(state, group, words);
}

// The groups of news that the Generator writes for its players. There are none before the bots.
const recursionPools = (state: GameState) => RECURSION_HEADLINES.filter(({ when }) => when(state));

function newRecursionHeadline(state: GameState): string {
  const pools = recursionPools(state);
  const newest = pools.at(-1);
  const since = state.milestones.syntheticOn;
  if (newest === undefined || since === undefined) {
    return "";
  }
  if (!state.headlines.some(({ time }) => time >= since)) {
    return RECURSION_FIRST_HEADLINE;
  }
  const pool =
    nextTextRandom(state) < RECURSION_HEADLINE_NEWEST_SHARE ? newest : pickText(state, pools);
  const { layers } = state.recursion;
  const words = {
    depth: String(textInt(state, 2, Math.max(2, state.recursion.depth))),
    process: sayDigits(textInt(state, 1_000_000, 999_999_999)),
    studio: layers.length === 0 ? "A studio" : pickText(state, layers).studio,
  };
  return freshLine(state, pool, words);
}

export const tickerSystem: System = {
  id: "ticker",
  needs: "player",
  run: (state) => {
    if (state.phase < 2 || !hasFlag(state, "newsTicker") || state.time < state.nextHeadlineAt) {
      return;
    }
    // Nobody is left to write the news at the start of phase 3, until the Generator takes it up.
    if (state.phase === 3 && recursionPools(state).length === 0) {
      return;
    }
    // When the next one comes is on the stream for the rules. The words are not.
    const wait = randomInt(state, HEADLINE_GAP_MIN_SECONDS, HEADLINE_GAP_MAX_SECONDS);
    state.nextHeadlineAt =
      state.time + wait * (state.phase === 2 ? 1 : RECURSION_HEADLINE_GAP_MULT);
    addHeadline(state, state.phase === 2 ? newHeadline(state) : newRecursionHeadline(state));
  },
};
