import {
  BLOCKED_ALONE,
  BLOCKED_NAMES,
  CHASE_CHANCE,
  CHASE_SHAPES,
  CHASE_WITHIN_GAMES,
  FACTORY_STEPS,
  FOLLOW_UP_REST,
  FOLLOW_UPS_IN_A_ROW_MAX,
  GAME_NAME_MAX,
  KNOCK_OFF_CHANCE,
  KNOCK_OFF_SHAPES,
  LAYER_COMPRESS_CHANCE_PER_DEPTH,
  LAYER_COMPRESS_FROM_DEPTH,
  LAYER_SHAPE_CHANCE,
  LAYER_SHAPES,
  LAZY_CHANCE,
  LAZY_SHAPES,
  MACHINE_CHANCE,
  MACHINE_SHAPES,
  NAME_ABSTRACTS,
  NAME_CORE_SHAPES,
  NAME_EDITIONS,
  NAME_HONORIFICS,
  NAME_JOBS,
  NAME_MASH_ENDS,
  NAME_NUMBERS,
  NAME_ONE_WORDS,
  NAME_PLACES,
  NAME_PREFIXES,
  NAME_ROMANS,
  NAME_SHAPES,
  NAME_STORY_WORDS,
  NAME_SUBTITLES,
  NAME_SUFFIXES,
  NAME_VERBS,
  RELEASE_SEQUEL_CHANCE,
  RIVAL_STYLE_CHANCE,
  RIVAL_STYLE_SHAPES,
  SEQUEL_AFTER_GAMES,
  SEQUEL_CHANCE,
  SEQUEL_SHAPES,
  type ShapeGroup,
  SUBJECTS,
  THEME_WORDS,
} from "./content/gameNames";
import { HIT_APPEAL } from "./content/games";
import { THEME_IDS, type ThemeId } from "./content/ids";
import {
  FIRST_NAMES,
  LAST_NAMES,
  REVIEWER_ANONS,
  REVIEWER_FIRSTS,
  REVIEWER_LASTS,
} from "./content/names";
import { RIVAL_FIRSTS, RIVAL_LASTS } from "./content/rivals";
import { nextTextRandom, pickText, textChance, textInt } from "./rng";
import { type GameState, ownedCount, type Rival } from "./state";
import { compressText, hashText, pickLine, remember } from "./text";

// Every name in the game is made here, from the lists in content/. All of it draws from the stream
// for words, so that a new word never moves a number.

// What a game is about: one of them, and many of them. Soup is the same both ways.
export interface Subject {
  one: string;
  many: string;
}

function parseSubject(text: string): Subject {
  const [one = text, end] = text.split("/");
  if (end === undefined) {
    return { one, many: one };
  }
  return { one, many: end.length <= 2 ? one + end : end };
}

function forEachTheme<T>(make: (id: ThemeId) => T): Record<ThemeId, T> {
  return Object.fromEntries(THEME_IDS.map((id) => [id, make(id)])) as unknown as Record<ThemeId, T>;
}

const GENERAL_SUBJECTS: readonly Subject[] = SUBJECTS.map(parseSubject);
const THEME_SUBJECTS = forEachTheme<readonly Subject[]>((id) =>
  THEME_WORDS[id].subjects.map(parseSubject),
);
// The longest first, so that "Black Holes" is found before "Holes" would be.
const ALL_SUBJECTS: readonly Subject[] = [
  ...GENERAL_SUBJECTS,
  ...THEME_IDS.flatMap((id) => THEME_SUBJECTS[id]),
].toSorted((a, b) => b.many.length - a.many.length);

// Where each subject shows up in a name as a word of its own, if it does.
const SUBJECT_WORDS = ALL_SUBJECTS.map((subject) => ({
  subject,
  pattern: new RegExp(`(?:^|[^A-Za-z])(?:${subject.many}|${subject.one})(?![a-z])`),
}));
const HONORIFIC = new RegExp(`^(?:${NAME_HONORIFICS.join("|").replaceAll(".", "\\.")}) `);

function firstSubject(name: string): Subject | undefined {
  let found: Subject | undefined;
  let foundAt = Infinity;
  for (const { subject, pattern } of SUBJECT_WORDS) {
    const at = pattern.exec(name)?.index ?? Infinity;
    // The lists are sorted by length, so the longer word wins when two start at the same place.
    if (at < foundAt) {
      found = subject;
      foundAt = at;
    }
  }
  return found;
}

// What a game is about, going by its name. Nothing is stored for this, so it works for the games of
// an old save too. The first subject in the name counts, since "Cats in Space" is about cats. A
// name with no subject in it, like "Dawdle", gives nothing.
export function subjectOf(name: string): Subject | undefined {
  return (
    // "Uncle Slug" is about a slug.
    firstSubject(name.replace(HONORIFIC, "")) ??
    firstSubject(name) ??
    // One word names like "Slugtopia" start with their subject.
    ALL_SUBJECTS.find(({ one }) => one.length > 2 && !one.includes(" ") && name.startsWith(one))
  );
}

export type FollowUp = "sequel" | "remake" | "spinOff";

const EDITION_WORDS =
  /( Remastered| HD| Deluxe|: Origins| Redux| Remake| Classic|: Definitive.*| \(Fixed\)|, But Good|: .* Edition| DX| Reloaded)$/;
const SPIN_OFF_WORDS =
  / (Kart|Party|Pinball|Tactics|Tennis|Golf|Racing|Puzzle|Trivia|Online|Solitaire|Chess|Bowling|Fishing)$|: The Card Game$/;
const SEQUEL_WORDS =
  / (\d|1\d)(:.*)?$| Returns$|^Return to |^More |^Son of | Again$|: The Sequel$|: Zero$| Jr\.$| (II|III|IV|V|VII|IX|XIV)$/;

// Is this game a follow-up to another one, going by its name?
export function followUpKind(name: string): FollowUp | undefined {
  if (SEQUEL_WORDS.test(name)) {
    return "sequel";
  }
  if (EDITION_WORDS.test(name)) {
    return "remake";
  }
  return SPIN_OFF_WORDS.test(name) ? "spinOff" : undefined;
}

// Does this game follow another one that is in the list? A name can look like a sequel and be the
// first of its line, like "Glaciers 4".
export function followsOneOf(
  name: string,
  earlier: readonly { name: string }[],
): FollowUp | undefined {
  const core = coreOf(name);
  const found =
    core !== name && earlier.some((game) => game.name !== name && coreOf(game.name) === core);
  return found ? followUpKind(name) : undefined;
}

// The name of a game without its number and its edition, to hang a sequel on.
export function coreOf(name: string): string {
  let core = name;
  for (let i = 0; i < 3; i++) {
    core = core
      .replace(EDITION_WORDS, "")
      .replace(SPIN_OFF_WORDS, "")
      .replace(/ (\d|1\d)(:.*)?$/, "")
      .replace(/( Returns| Again| Forever|: The Sequel|: Zero| Jr\.)$/, "")
      .replace(/^(Return to |More |Son of )/, "");
  }
  return core.trim();
}

// The words a name is built from. The factory has a set for each theme.
interface Words {
  // Remembers which subjects were used lately, under this name.
  kind: string;
  subjects: readonly Subject[];
  prefixes: readonly string[];
  verbs: readonly string[];
  places: readonly string[];
  label: string;
  theme: string;
}

const GENERAL_WORDS: Words = {
  kind: "subject",
  subjects: GENERAL_SUBJECTS,
  prefixes: NAME_PREFIXES,
  verbs: NAME_VERBS,
  places: NAME_PLACES,
  label: "Idle",
  theme: "idle",
};

const THEMED_WORDS = forEachTheme<Words>((id) => {
  const { label, places, verbs, prefixes } = THEME_WORDS[id];
  return {
    kind: `subject.${id}`,
    subjects: THEME_SUBJECTS[id],
    // The theme's own words come up as often as all the usual ones together.
    prefixes: [
      ...NAME_PREFIXES,
      ...NAME_PREFIXES.map((_, i) => prefixes[i % prefixes.length] as string),
    ],
    verbs: [...verbs, ...verbs, ...NAME_VERBS],
    places: [...places, ...places, ...NAME_PLACES],
    label,
    theme: id,
  };
});

// How many of the last subjects are not used again, as a share of the list.
const SUBJECT_MEMORY_SHARE = 0.4;
const SUBJECT_MEMORY_MAX = 30;
const SHAPE_MEMORY = 16;

// A name that is not checked yet, with the idea it came from and what it is about.
export interface Draft {
  name: string;
  subject: string;
  group: string;
}

// Fills in a shape. A subject is picked the first time the shape asks for one, and it stays the same
// for the rest of the name. `given` has the blanks that the caller already knows.
function expand(
  state: GameState,
  shape: string,
  words: Words,
  given: Record<string, string> = {},
  subject?: Subject,
): Draft | undefined {
  let first = subject;
  let second: Subject | undefined;
  let failed = false;
  const main = (): Subject => {
    if (first === undefined) {
      const keep = Math.min(
        SUBJECT_MEMORY_MAX,
        Math.floor(words.subjects.length * SUBJECT_MEMORY_SHARE),
      );
      const many = pickLine(
        state,
        words.kind,
        words.subjects.map((each) => each.many),
        keep,
      );
      first = words.subjects.find((each) => each.many === many) ?? { one: many, many };
    }
    return first;
  };
  const other = (): Subject => {
    const taken = main();
    second ??= pickText(
      state,
      words.subjects.filter((each) => each !== taken),
    );
    return second;
  };
  const blank = (key: string): string => {
    switch (key) {
      case "S":
        return main().many;
      case "s":
        return main().one;
      case "S2":
        return other().many;
      case "s2":
        return other().one;
      case "P":
        return pickText(state, words.prefixes);
      case "X":
        return pickText(state, NAME_SUFFIXES);
      case "T":
        return pickText(state, NAME_JOBS);
      case "L":
        return pickText(state, words.places);
      case "A":
        return pickText(state, NAME_ABSTRACTS);
      case "U":
        return pickText(state, NAME_SUBTITLES);
      case "J":
        return pickText(state, NAME_STORY_WORDS);
      case "V":
        return pickText(state, words.verbs);
      case "H":
        return pickText(state, NAME_HONORIFICS);
      case "W":
        return pickText(state, NAME_ONE_WORDS);
      case "N":
        return pickText(state, NAME_NUMBERS);
      case "R":
        return pickText(state, NAME_ROMANS);
      case "E":
        return pickText(state, NAME_EDITIONS);
      case "M": {
        // Only short single words can take an ending and still be read.
        const { one } = main();
        failed ||= one.includes(" ") || one.length > 8;
        return pickText(state, NAME_MASH_ENDS);
      }
      case "C":
        return expand(state, pickText(state, NAME_CORE_SHAPES), words, given, main())?.name ?? "";
      case "n":
        return String(textInt(state, 2, 9999));
      case "v":
        return `${textInt(state, 0, 9)}.${textInt(state, 0, 19)}.${textInt(state, 0, 99)}`;
      case "Th":
        return words.label;
      case "th":
        return words.theme;
      default:
        failed ||= given[key] === undefined;
        return given[key] ?? "";
    }
  };
  const name = shape
    .replace(/\{(\w+)\}/g, (_, key: string) => blank(key))
    // The subject comes after "a" in a few shapes, and some subjects start with a vowel.
    .replace(/\b([Aa]) (?=[AEIOU])/g, "$1n ");
  return failed ? undefined : { name, subject: first?.many ?? "", group: "" };
}

function pickGroup(state: GameState, groups: Readonly<Record<string, ShapeGroup>>): string {
  const ids = Object.keys(groups);
  const last = state.text.recent.shapeGroup ?? [];
  // Never the same idea twice in a row, when there is another one.
  const fresh = ids.filter((id) => !last.includes(hashText(id)));
  const from = fresh.length > 0 ? fresh : ids;
  let at = nextTextRandom(state) * from.reduce((sum, id) => sum + (groups[id]?.weight ?? 0), 0);
  const found = from.find((id) => {
    at -= groups[id]?.weight ?? 0;
    return at < 0;
  });
  return found ?? (from[0] as string);
}

// A name in one of the usual shapes.
function shaped(
  state: GameState,
  groups: Readonly<Record<string, ShapeGroup>>,
  words: Words,
  given: Record<string, string> = {},
  subject?: Subject,
): Draft | undefined {
  const group = pickGroup(state, groups);
  remember(state, "shapeGroup", group, 1);
  const shape = pickLine(state, "shape", groups[group]?.shapes ?? [], SHAPE_MEMORY);
  const draft = expand(state, shape, words, given, subject);
  return draft === undefined ? undefined : { ...draft, group };
}

// A name from one flat list of shapes.
function listed(
  state: GameState,
  shapes: readonly string[],
  words: Words,
  given: Record<string, string> = {},
  subject?: Subject,
): Draft | undefined {
  const draft = expand(
    state,
    pickLine(state, "shape", shapes, SHAPE_MEMORY),
    words,
    given,
    subject,
  );
  return draft === undefined ? undefined : { ...draft, group: "list" };
}

// What may follow a word from BLOCKED_ALONE for the name to still be that game: nothing, a number, a
// subtitle, or an edition.
const EDITIONS = [...NAME_SUFFIXES, ...NAME_EDITIONS].map((text) => text.trim());
const ALONE = new RegExp(
  `^(?:the )?(?:${BLOCKED_ALONE.join("|")})(?:$|:| [\\d([]| [ivx]+$| (?:${EDITIONS.filter((text) =>
    /^[A-Z]/i.test(text),
  ).join("|")})$)`,
  "i",
);

// Does the name fit on the screen, and is it nobody's real game?
export function nameAllowed(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    name.length > 0 &&
    name.length <= GAME_NAME_MAX &&
    // "Tea Inc.: Winter Edition" has two marks in a row.
    !/[.:,!?][.:,]/.test(name) &&
    !BLOCKED_NAMES.some((blocked) => lower.includes(blocked)) &&
    !ALONE.test(name)
  );
}

const TRIES = 12;
// A special kind of name, like a sequel, gets this many tries. Then a usual name will do.
const SPECIAL_TRIES = 4;

// Tries `make` until it gives a name that fits and that no game has yet, and puts that name on the
// list of used names. After too many tries it takes a plain name and counts up, which always ends.
function unique(
  state: GameState,
  words: Words,
  make: (special: boolean) => Draft | undefined,
): string {
  const used = state.usedNames.games;
  for (let i = 0; i < TRIES; i++) {
    const name = make(i < SPECIAL_TRIES)?.name;
    if (name !== undefined && nameAllowed(name) && used[name] === undefined) {
      used[name] = 1;
      return name;
    }
  }
  const made = expand(state, "{P} {S}", words)?.name ?? "";
  // A number on the end does not make a real name any less real.
  const plain = nameAllowed(`${made} 999999`) ? made : "Idle Slugs";
  for (let number = 1; ; number++) {
    const name = number === 1 ? plain : `${plain} ${number}`;
    if (used[name] === undefined) {
      used[name] = 1;
      return name;
    }
  }
}

// The lines of games that have had their share of follow-ups for now, going by the names in the
// list. Nothing is stored for this. A line is a game and everything that was hung on it.
function restingLines(earlier: readonly { name: string }[]): ReadonlySet<string> {
  const cores = earlier.map(({ name }) => coreOf(name));
  const sizes = new Map<string, number>();
  for (const core of cores) {
    sizes.set(core, (sizes.get(core) ?? 0) + 1);
  }
  // The lines of the last few follow-ups, newest first. A name can look like a sequel and be the
  // first of its line, so only a game that shares its line with another one counts.
  const latest: string[] = [];
  const wanted = FOLLOW_UPS_IN_A_ROW_MAX + FOLLOW_UP_REST - 1;
  for (let at = earlier.length - 1; at >= 0 && latest.length < wanted; at--) {
    const core = cores[at] ?? "";
    const name = earlier[at]?.name ?? "";
    if (core !== name && (sizes.get(core) ?? 0) > 1 && followUpKind(name) !== undefined) {
      latest.push(core);
    }
  }
  return new Set(
    latest.filter(
      (core) => latest.filter((each) => each === core).length >= FOLLOW_UPS_IN_A_ROW_MAX,
    ),
  );
}

// A sequel, a remake, or a spin-off of one of these games. The ones that did well are picked more
// often, since that is what a studio would do. A line that just had its follow-ups is left out,
// so that the others get a turn.
function followUp(
  state: GameState,
  words: Words,
  games: readonly { name: string; peakPlayers?: number }[],
): Draft | undefined {
  const used = state.usedNames.games;
  const resting = restingLines(games);
  const earlier = games.filter(({ name }) => !resting.has(coreOf(name)));
  let at = nextTextRandom(state) * earlier.reduce((sum, game) => sum + weightOf(game), 0);
  const base = earlier.find((game) => {
    at -= weightOf(game);
    return at < 0;
  });
  const old = coreOf(base?.name ?? "");
  if (old === "") {
    return undefined;
  }
  let number = 2;
  while (used[`${old} ${number}`] !== undefined) {
    number += 1;
  }
  const given = { old, k: String(number), k1: String(number + 1) };
  const draft = shaped(state, SEQUEL_SHAPES, words, given);
  return draft === undefined ? undefined : { ...draft, subject: subjectOf(old)?.many ?? "" };
}

const weightOf = (game: { peakPlayers?: number }): number => 1 + Math.sqrt(game.peakPlayers ?? 0);

// Has the studio run after games about this for long enough? The hit and the games after it count
// alike, so that a game that runs after a hit and is a hit too does not start the run again.
function chasedEnough(games: readonly { name: string }[], subject: Subject): boolean {
  const lately = games.slice(-(CHASE_WITHIN_GAMES + FOLLOW_UPS_IN_A_ROW_MAX));
  const about = lately.filter(({ name }) => subjectOf(name)?.many === subject.many);
  return about.length > FOLLOW_UPS_IN_A_ROW_MAX;
}

// The name of a game that the player ships by hand in the garage. Now and then it follows one of
// the studio's earlier games, or runs after the players of its last hit.
export function newGameName(state: GameState): string {
  const games = state.games;
  const lately = games.slice(-CHASE_WITHIN_GAMES);
  const hit = lately.findLast(({ appeal }) => appeal >= HIT_APPEAL);
  const hitSubject = hit === undefined ? undefined : subjectOf(hit.name);
  const roll = nextTextRandom(state);
  const chase = hitSubject !== undefined && roll < CHASE_CHANCE && !chasedEnough(games, hitSubject);
  const sequel = !chase && games.length >= SEQUEL_AFTER_GAMES && roll > 1 - SEQUEL_CHANCE;
  return unique(state, GENERAL_WORDS, (special) => {
    if (sequel && special) {
      return followUp(state, GENERAL_WORDS, games);
    }
    if (chase && special) {
      return textChance(state, 0.5)
        ? listed(state, CHASE_SHAPES, GENERAL_WORDS, {}, hitSubject)
        : shaped(state, NAME_SHAPES, GENERAL_WORDS, {}, hitSubject);
    }
    return shaped(state, NAME_SHAPES, GENERAL_WORDS);
  });
}

// How far the factory has come, from 0 for batches by hand up to FACTORY_STEPS.length.
function factoryLevel(state: GameState): number {
  const next = FACTORY_STEPS.findIndex((id) => ownedCount(state, id) === 0);
  return next === -1 ? FACTORY_STEPS.length : next;
}

// The name of one of the games that the factory ships, for a theme. The further the factory has
// come, the less anyone cares what the games are called.
export function newReleaseName(state: GameState, theme: ThemeId): string {
  const words = THEMED_WORDS[theme];
  const level = factoryLevel(state);
  const machine = MACHINE_CHANCE[level] ?? 0;
  const lazy = machine + (LAZY_CHANCE[level] ?? 0);
  const hits = state.rivals.flatMap(({ status, hit }) =>
    status === "open" && hit !== null ? [hit.name] : [],
  );
  const recent = state.portfolio.recent.filter((release) => release.theme === theme);
  const roll = nextTextRandom(state);
  return unique(state, words, (special) => {
    if (roll < machine) {
      return listed(state, MACHINE_SHAPES, words);
    }
    if (roll < lazy) {
      return listed(state, LAZY_SHAPES, words);
    }
    if (special && hits.length > 0 && roll < lazy + KNOCK_OFF_CHANCE) {
      return listed(state, KNOCK_OFF_SHAPES, words, { hit: pickText(state, hits) });
    }
    if (special && recent.length > 0 && roll > 1 - RELEASE_SEQUEL_CHANCE) {
      return followUp(state, words, recent);
    }
    return shaped(state, NAME_SHAPES, words);
  });
}

// Where the label of each theme or one of its subjects shows up in a name as a word of its own.
const THEME_PATTERNS = forEachTheme<RegExp>((id) => {
  const words = [
    THEME_WORDS[id].label,
    ...THEME_SUBJECTS[id].flatMap(({ one, many }) => [many, one]),
  ].toSorted((a, b) => b.length - a.length);
  return new RegExp(`(?:^|[^A-Za-z])(?:${words.join("|")})(?![a-z])`);
});

// The subjects of a theme, for tests.
export const themeSubjects = (theme: ThemeId): readonly Subject[] => THEME_SUBJECTS[theme];

// The themes that a name talks about, going by the words in it.
export const themesNamed = (name: string): ThemeId[] =>
  THEME_IDS.filter((id) => THEME_PATTERNS[id].test(name));

// Can a game of this theme have this name on a card that says where it will land? A name that
// talks about no theme can. One that talks about another theme can't, such as a knock-off of a
// hit from over there.
export const fitsTheme = (name: string, theme: ThemeId): boolean =>
  themesNamed(name).every((id) => id === theme);

// The name on a pitch for a game in this theme. It is made from the theme's own words and the
// plain shapes, with no knock-offs and no follow-ups, so that the title says where the game goes.
export function newPitchName(state: GameState, theme: ThemeId): string {
  const words = THEMED_WORDS[theme];
  return unique(state, words, () => {
    const draft = shaped(state, NAME_SHAPES, words);
    return draft !== undefined && fitsTheme(draft.name, theme) ? draft : undefined;
  });
}

// The name of a game that everyone is playing, by a rival. Each kind of rival has a way with names.
export function newRivalHitName(state: GameState, rival: Pick<Rival, "style" | "theme">): string {
  const words = THEMED_WORDS[rival.theme];
  const own = RIVAL_STYLE_SHAPES[rival.style];
  const styled = own !== undefined && textChance(state, RIVAL_STYLE_CHANCE);
  return unique(state, words, (special) =>
    styled && special && own !== undefined
      ? listed(state, own, words)
      : shaped(state, NAME_SHAPES, words),
  );
}

// The first use of a name is plain. After that it gets a number, like "Bob Jones 2".
function makeUnique(used: Record<string, number>, name: string): string {
  const count = (used[name] ?? 0) + 1;
  used[name] = count;
  return count === 1 ? name : `${name} ${count}`;
}

// How many times a new name is tried before a taken one gets a number.
const PERSON_TRIES = 5;

export function newPersonName(state: GameState): string {
  const used = state.usedNames.people;
  let name = "";
  for (let i = 0; i < PERSON_TRIES; i++) {
    name = `${pickText(state, FIRST_NAMES)} ${pickText(state, LAST_NAMES)}`;
    if (used[name] === undefined) {
      break;
    }
  }
  return makeUnique(used, name);
}

// Puts a digit in the place of each #.
const withDigits = (state: GameState, text: string): string =>
  text.replace(/#/g, () => String(textInt(state, 0, 9)));

// Reviewers may share a name. The internet does.
export function newReviewerName(state: GameState): string {
  const roll = nextTextRandom(state);
  if (roll < 0.15) {
    return withDigits(state, pickText(state, REVIEWER_ANONS));
  }
  if (roll < 0.3) {
    // Someone who used their own name, or most of it.
    const first = pickText(state, FIRST_NAMES);
    const last = pickText(state, LAST_NAMES);
    return textChance(state, 0.5) ? `${first} ${last.charAt(0)}.` : `${first.charAt(0)}. ${last}`;
  }
  const name = `${pickText(state, REVIEWER_FIRSTS)}${pickText(state, REVIEWER_LASTS)}`;
  const number = textInt(state, 0, 199);
  return number < 100 ? `${name}${number}` : name;
}

// A reviewer with a name from a list that fits how they write. # is a digit.
export function reviewerNameFrom(state: GameState, names: readonly string[]): string {
  return withDigits(state, pickText(state, names));
}

// The name of a studio: two words, neither of which is in a name that is taken, while there are
// enough words for that.
export function newStudioName(
  state: GameState,
  firsts: readonly string[],
  lasts: readonly string[],
  taken: readonly string[],
): string {
  const free = (words: readonly string[]) => {
    const unused = words.filter((word) => !taken.some((name) => name.includes(word)));
    return unused.length > 0 ? unused : words;
  };
  return `${pickText(state, free(firsts))} ${pickText(state, free(lasts))}`;
}

export function newRivalName(state: GameState, taken: readonly string[]): string {
  return newStudioName(state, RIVAL_FIRSTS, RIVAL_LASTS, taken);
}

// The synthetic player who runs a studio in the stack.
export function newProcessNumber(state: GameState): number {
  return textInt(state, 1_000_000, 999_999_999);
}

// A game inside the stack. These do not go on the list of used names. There are too many of them,
// and no two layers would know about each other anyway. Far down, the names are stored with fewer
// letters, since nobody inside checks.
export function layerGameName(state: GameState, depth = 2): string {
  for (let i = 0; i < TRIES; i++) {
    const draft = textChance(state, LAYER_SHAPE_CHANCE)
      ? listed(state, LAYER_SHAPES, GENERAL_WORDS)
      : shaped(state, NAME_SHAPES, GENERAL_WORDS);
    if (draft !== undefined && nameAllowed(draft.name)) {
      const squeeze = (depth - LAYER_COMPRESS_FROM_DEPTH + 1) * LAYER_COMPRESS_CHANCE_PER_DEPTH;
      return textChance(state, squeeze) ? compressText(draft.name) : draft.name;
    }
  }
  return "Idle Slugs";
}

// A name in one of the usual shapes of the garage, as it comes, before any check. For tests, and
// for counting how the shapes are spread.
export function draftGameName(state: GameState): Draft | undefined {
  return shaped(state, NAME_SHAPES, GENERAL_WORDS);
}
