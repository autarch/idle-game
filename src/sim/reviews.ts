import { HIT_APPEAL } from "./content/games";
import type { ThemeId } from "./content/ids";
import {
  BIG_STUDIO_STAFF,
  BOT_REPEATS_AFTER,
  BOT_SHARE_END,
  BOT_SHARE_START,
  BOT_VOICE,
  type ByMood,
  FACT_CHANCE,
  FACT_CLAIMS,
  type FactId,
  FRESH_FOR_SECONDS,
  GENEROUS_BELOW_GREED,
  LIFE_CHANCE,
  LIFE_DETAILS,
  type Mood,
  OLD_AFTER_SECONDS,
  OPENING_CHANCE,
  OPENINGS,
  PLAIN_CLAIMS,
  PROLIFIC_GAMES,
  QUIET_FROM,
  QUIETER_FROM,
  REVIEW_MAX_LENGTH,
  REVIEW_MAX_SENTENCES,
  REVIEW_MEMORY,
  REVIEW_TEXT_MEMORY,
  SIGN_OFF_CHANCE,
  SIGN_OFFS,
  SILENT_FROM,
  VOICE_SHARE,
  VOICES,
  WHOLE_SHARE,
} from "./content/reviewParts";
import {
  HATED_BELOW,
  LOVED_ABOVE,
  REVIEW_TOPICS,
  REVIEWS_KEPT,
  type ReviewTopic,
} from "./content/reviews";
import { THEMES } from "./content/themes";
import type { Derived } from "./derived";
import { followsOneOf, newReviewerName, reviewerNameFrom, subjectOf } from "./names";
import { attentionProgress, ratingParts } from "./rates";
import { nextTextRandom, pickText, textChance, textInt } from "./rng";
import { type Game, type GameState, hasFlag, ownedCount, staffCount } from "./state";
import { chooseLine, fill, hashText, remember, usedLately } from "./text";

// Writes the reviews. Which game gets one, and how many stars, is up to the reviews system. This
// only finds the words, and all of it draws from the stream for words.

const STALE_BELOW_FRESHNESS = 0.25;
// How many stars something has to cost before people complain about it.
const COMPLAIN_ABOVE_STARS = 0.4;
// A review that is the same as one on the screen is written again, this many times at most.
const REWRITES = 4;
// The two memories: of parts, and of whole reviews.
const PART_KIND = "review";
const TEXT_KIND = "reviewText";

// What a review needs to know about a game. A game of the factory has a theme, and little else.
export type Reviewed = Pick<Game, "name" | "rating" | "freshness"> &
  Partial<Pick<Game, "shippedAt" | "updates" | "appeal">> & { theme?: ThemeId };

export const moodOf = (stars: number): Mood => (stars >= 4 ? "high" : stars === 3 ? "mid" : "low");

// The whole lines that fit this game and this studio. One of them is picked at random.
export function reviewTopics(
  state: GameState,
  game: Reviewed,
  stars: number,
  derived: Derived,
): ReviewTopic[] {
  const { goodwill } = state.resources;
  const loved = goodwill > LOVED_ABOVE;
  if (stars >= 4) {
    return loved ? ["good", "loved"] : ["good"];
  }
  if (stars === 3) {
    return ["middling"];
  }
  const { greed, bugs } = ratingParts(state, derived);
  const topics: ReviewTopic[] = [];
  if (-greed > COMPLAIN_ABOVE_STARS) {
    topics.push("greedy");
  }
  if (-bugs > COMPLAIN_ABOVE_STARS) {
    topics.push("buggy");
  }
  if (game.freshness < STALE_BELOW_FRESHNESS) {
    topics.push("stale");
  }
  if (hasFlag(state, "interstitialAds")) {
    topics.push("ads");
  }
  if (hasFlag(state, "lootBoxes")) {
    topics.push("loot");
  }
  if (goodwill < HATED_BELOW) {
    topics.push("hated");
  }
  if (loved) {
    topics.push("forgiven");
  }
  return topics.length > 0 ? topics : ["bad"];
}

// Everything that is true of this game and its studio right now, and that a review could be about.
export function reviewFacts(state: GameState, game: Reviewed, derived: Derived): FactId[] {
  const { greed, bugs } = ratingParts(state, derived);
  const { goodwill } = state.resources;
  const age = game.shippedAt === undefined ? undefined : state.time - game.shippedAt;
  const factory = game.theme !== undefined;
  const staff = staffCount(state);
  const world = state.phase === 2 ? attentionProgress(state) : 0;
  const kind = followsOneOf(game.name, factory ? state.portfolio.recent : state.games);
  const facts: Record<FactId, boolean> = {
    greedy: -greed > COMPLAIN_ABOVE_STARS,
    generous: state.greed <= GENEROUS_BELOW_GREED,
    buggy: -bugs > COMPLAIN_ABOVE_STARS,
    stale: game.freshness < STALE_BELOW_FRESHNESS,
    old: age !== undefined && age > OLD_AFTER_SECONDS,
    fresh: age !== undefined && age < FRESH_FOR_SECONDS && !factory,
    updated: (game.updates ?? 0) > 0,
    crunch: state.crunch,
    dailyBonus: hasFlag(state, "dailyBonus"),
    ads: hasFlag(state, "interstitialAds"),
    loot: hasFlag(state, "lootBoxes"),
    notifications: hasFlag(state, "pushNotifications"),
    energy: hasFlag(state, "energy"),
    gems: hasFlag(state, "gemShop"),
    sleepMode: hasFlag(state, "sleepMode"),
    fairPlay: hasFlag(state, "fairPlay"),
    hated: goodwill < HATED_BELOW,
    loved: goodwill > LOVED_ABOVE,
    oneDeveloper: staff === 0 && state.phase === 1,
    bigStudio: staff >= BIG_STUDIO_STAFF,
    prolific: state.stats.gamesShipped >= PROLIFIC_GAMES && !factory,
    subject: subjectOf(game.name) !== undefined,
    sequel: kind === "sequel",
    remake: kind === "remake",
    spinOff: kind === "spinOff",
    hit: (game.appeal ?? 0) >= HIT_APPEAL,
    massProduced: factory,
    theme: factory,
    machineMade: factory && ownedCount(state, "generator") > 0,
    layoffs: state.stats.staffLaidOff > 0,
    quietWorld: world >= QUIET_FROM && world < QUIETER_FROM,
    quieterWorld: world >= QUIETER_FROM && world < SILENT_FROM,
    silentWorld: world >= SILENT_FROM,
  };
  return (Object.keys(facts) as FactId[]).filter((id) => facts[id]);
}

// The words for the blanks. A blank with no word here can't be filled, and its lines are left out.
function blanks(state: GameState, game: Reviewed): Record<string, string> {
  const words: Record<string, string> = {
    game: game.name,
    shipped: String(state.stats.gamesShipped),
  };
  const subject = subjectOf(game.name);
  if (subject !== undefined) {
    words.subject = subject.many.toLowerCase();
  }
  if (game.theme !== undefined) {
    words.theme = THEMES[game.theme].noun;
  }
  if ((game.updates ?? 0) > 0) {
    words.updates = String(game.updates);
  }
  return words;
}

const fits = (line: string, words: Record<string, string>): boolean =>
  (line.match(/\{(\w+)\}/g) ?? []).every((blank) => words[blank.slice(1, -1)] !== undefined);

// One part from the list that was not used lately, or nothing when no line can be filled in.
function pickPart(
  state: GameState,
  lines: readonly string[],
  words: Record<string, string>,
): string | undefined {
  const usable = lines.filter((line) => fits(line, words));
  return usable.length === 0 ? undefined : chooseLine(state, PART_KIND, usable);
}

// A line that is a whole review. These are remembered for much longer than the parts, since the
// same joke told again is noticed, and there is nothing when every line was used lately. Then the
// review is built from parts.
function pickWhole(
  state: GameState,
  lines: readonly string[],
  words: Record<string, string>,
  within?: number,
): string | undefined {
  const fresh = lines.filter(
    (line) => fits(line, words) && !usedLately(state, TEXT_KIND, line, within),
  );
  return fresh.length === 0 ? undefined : pickText(state, fresh);
}

// Notes what was written. A whole line is remembered with its blanks, so that it counts as used
// whatever game it was about, and a built review as it was shown. Both are in one list, which moves
// on by one with each review.
function use(state: GameState, { parts, whole }: Written, text: string): void {
  if (!whole) {
    for (const part of parts) {
      remember(state, PART_KIND, part, REVIEW_MEMORY);
    }
  }
  remember(state, TEXT_KIND, whole ? (parts[0] ?? text) : text, REVIEW_TEXT_MEMORY);
}

// A claim about something that is true of the game. Each fact is as likely as the next, however
// many lines it has, so that the review is not always about the fact with the longest list.
function factClaim(
  state: GameState,
  facts: readonly FactId[],
  mood: Mood,
  words: Record<string, string>,
): string | undefined {
  const recent = state.text.recent[PART_KIND] ?? [];
  const pools = facts
    .map((id) => ((FACT_CLAIMS[id] as ByMood)[mood] ?? []).filter((line) => fits(line, words)))
    .filter((lines) => lines.length > 0);
  if (pools.length === 0) {
    return undefined;
  }
  // The facts that still have something new to say come first.
  const fresh = pools.filter((lines) => lines.some((line) => !recent.includes(hashText(line))));
  return chooseLine(state, PART_KIND, pickText(state, fresh.length > 0 ? fresh : pools));
}

interface Written {
  author: string;
  // The parts with their blanks still in them. They are what is remembered.
  parts: string[];
  // Is it one line that is a review by itself?
  whole: boolean;
}

function wholeReview(
  state: GameState,
  topics: readonly ReviewTopic[],
  words: Record<string, string>,
) {
  const line = pickWhole(state, REVIEW_TOPICS[pickText(state, topics)], words);
  return line === undefined
    ? undefined
    : { author: newReviewerName(state), parts: [line], whole: true };
}

function voiceReview(state: GameState, mood: Mood, words: Record<string, string>) {
  const world = state.phase === 2 ? attentionProgress(state) : 0;
  const bots = BOT_SHARE_START + (BOT_SHARE_END - BOT_SHARE_START) * world;
  const others = Object.keys(VOICES).filter((id) => id !== BOT_VOICE);
  const bot = textChance(state, bots);
  const voice = VOICES[bot ? BOT_VOICE : pickText(state, others)];
  const within = bot ? BOT_REPEATS_AFTER : undefined;
  const line = voice === undefined ? undefined : pickWhole(state, voice.lines[mood], words, within);
  if (voice === undefined || line === undefined) {
    return undefined;
  }
  return { author: reviewerNameFrom(state, voice.authors), parts: [line], whole: true };
}

const sentences = (text: string): number => (text.match(/[.!?]+(?=\s|$)/g) ?? []).length;

function builtReview(
  state: GameState,
  facts: readonly FactId[],
  stars: number,
  words: Record<string, string>,
): Written {
  const mood = moodOf(stars);
  const fact = textChance(state, FACT_CHANCE) ? factClaim(state, facts, mood, words) : undefined;
  const claim = fact ?? chooseLine(state, PART_KIND, PLAIN_CLAIMS[mood]);
  // What still fits after the claim, in sentences and in letters.
  const room = (parts: readonly string[], lines: readonly string[]) =>
    lines.filter((line) => {
      const all = [...parts, line];
      return (
        sentences(all.join(" ")) <= REVIEW_MAX_SENTENCES &&
        fill(all.join(" "), words).length <= REVIEW_MAX_LENGTH
      );
    });
  const roll = nextTextRandom(state);
  // An opinion with nothing behind it is too thin to stand alone, and a claim that was made lately
  // needs something new next to it.
  const needsMore = fact === undefined || usedLately(state, PART_KIND, claim);
  const extra =
    roll < LIFE_CHANCE || (needsMore && roll >= LIFE_CHANCE + SIGN_OFF_CHANCE)
      ? pickPart(state, room([claim], LIFE_DETAILS), words)
      : roll < LIFE_CHANCE + SIGN_OFF_CHANCE
        ? pickPart(state, room([claim], SIGN_OFFS[stars] ?? []), words)
        : undefined;
  const body = extra === undefined ? [claim] : [claim, extra];
  const opening = textChance(state, OPENING_CHANCE)
    ? pickPart(state, room(body, OPENINGS), words)
    : undefined;
  const parts = opening === undefined ? body : [opening, ...body];
  return { author: newReviewerName(state), parts, whole: false };
}

// The author and the text of a review of this game, with this many stars. It is about what is true
// of the game and the studio right now, and it is never the same as a review that is on the screen.
export function writeReview(
  state: GameState,
  game: Reviewed,
  stars: number,
  derived: Derived,
): { author: string; text: string } {
  const mood = moodOf(stars);
  const words = blanks(state, game);
  const topics = reviewTopics(state, game, stars, derived);
  const facts = reviewFacts(state, game, derived);
  const shown = state.reviews.slice(-REVIEWS_KEPT).map(({ text }) => text);
  let written: Written | undefined;
  let text = "";
  for (let i = 0; i < REWRITES; i++) {
    const roll = nextTextRandom(state);
    written =
      (roll < WHOLE_SHARE
        ? wholeReview(state, topics, words)
        : roll < WHOLE_SHARE + VOICE_SHARE
          ? voiceReview(state, mood, words)
          : undefined) ?? builtReview(state, facts, stars, words);
    text = fill(written.parts.join(" "), words);
    // A whole line was checked when it was picked.
    if (!shown.includes(text) && (written.whole || !usedLately(state, TEXT_KIND, text))) {
      break;
    }
  }
  if (shown.includes(text)) {
    // Out of luck every time. A plain opinion and a detail from someone's life can be put together
    // in more ways than there are reviews on the screen, so one of them is free.
    const pairs = PLAIN_CLAIMS[mood].flatMap((claim) =>
      LIFE_DETAILS.map((life) => fill(`${claim} ${life}`, words)),
    );
    // Start somewhere else each time, so that the same pair is not always the way out.
    const from = textInt(state, 0, pairs.length - 1);
    const free = [...pairs.slice(from), ...pairs.slice(0, from)].find(
      (pair) => !shown.includes(pair),
    );
    text = free ?? text;
    written = { author: written?.author ?? newReviewerName(state), parts: [text], whole: false };
  }
  if (written !== undefined) {
    use(state, written, text);
  }
  return { author: written?.author ?? newReviewerName(state), text };
}
