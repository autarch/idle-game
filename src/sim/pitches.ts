import { addGrudge } from "./boosts";
import { PITCH_KIND_IDS, type PitchKindId, THEME_IDS, type ThemeId } from "./content/ids";
import {
  NEW_GENRE_STOCK_SECONDS,
  NEW_GENRE_THEMES,
  PITCH_AUTO_STRENGTH,
  PITCH_AUTO_WAIT_SECONDS,
  PITCH_BRANDS,
  PITCH_COVERAGE_MAX,
  PITCH_COVERAGE_MIN,
  PITCH_OPTIONS,
  PITCH_REDRAW_IDEA_SECONDS,
  PITCH_SECONDS,
  PITCHES,
  POLISH_BUG_SHARE,
  POLISH_GRUDGE,
  SEQUEL_FLOOD,
  SEQUEL_STOCK_SECONDS,
  SURVEY_DATA_SECONDS,
  TIE_IN_CASH_SECONDS,
  TIE_IN_GRUDGE,
} from "./content/pitches";
import { THEMES } from "./content/themes";
import { type Derived, derive } from "./derived";
import { pitchAutoLine, pitchLine } from "./lines";
import { addLog } from "./log";
import { fitsTheme, newPitchName, newReleaseName } from "./names";
import {
  dataRate,
  designCoverage,
  designRate,
  pullPerLine,
  secondsOfIncome,
  settledPlayers,
  themeAppeal,
} from "./platform";
import { bugHarm, codeRate, factoryRuns, ideaRate } from "./rates";
import { gainCash, gainData } from "./resources";
import { nextRandom, pickText } from "./rng";
import { type GameState, ownedCount, type PitchOffer, type PitchOption, reached } from "./state";
import { fill } from "./text";

// Pitches: the formulas. The numbers and the words are in content/pitches.ts.

// Designers pitch once the player has seen design work. Later the Generator does.
export const pitchesOpen = (state: GameState): boolean =>
  state.phase === 2 && factoryRuns(state) && reached(state, "designRevealed");

// The Generator may answer once it does the design work.
export const pitchAutoUnlocked = (state: GameState): boolean =>
  ownedCount(state, "generatorDesign") > 0;

export const pitchAutoOn = (state: GameState): boolean =>
  pitchAutoUnlocked(state) && state.pitch.auto;

// How fast the next pitch comes, next to a studio with a design coverage of 1. Nobody pitches
// when there is no design work at all.
export function pitchSpeed(state: GameState, derived: Derived = derive(state)): number {
  if (!pitchesOpen(state) || designRate(state, derived) <= 0) {
    return 0;
  }
  const coverage = designCoverage(state, derived);
  return Math.sqrt(Math.min(PITCH_COVERAGE_MAX, Math.max(PITCH_COVERAGE_MIN, coverage)));
}

// The studio as a pitch counts on it: the one of right now, with no crunch. An idea is worth some
// seconds of what the studio makes, and a redraw costs some seconds of ideas. Those seconds must
// not be worth more or less for the instant in which the player presses the button, or crunch on,
// answer, crunch off would be the way to play. Crunch is the only switch that moves these numbers
// at once. The greed slider is kept out by referenceIncome(), and the work sliders, the theme
// targets, the hiring focus, and the update share are in none of them. A test flicks each one.
const calm = (state: GameState): GameState => (state.crunch ? { ...state, crunch: false } : state);

// What the whole factory would add in one second, if all of it made games. The good part of a
// sequel and of a new genre is counted in seconds of this.
export function pitchPull(state: GameState, derived: Derived = derive(state)): number {
  const studio = calm(state);
  return codeRate(studio, derived) * pullPerLine(studio, derived);
}

// One thing a pitch does. `amount` is what is added, so less than 0 takes away.
export interface PitchEffect {
  what: "stock" | "flood" | "bugs" | "grudge" | "cash" | "data";
  amount: number;
  theme: ThemeId | null;
  // Is this one good for the studio? For the UI, to color it.
  good: boolean;
  // Only for "stock": the players that these games would bring in the end, as the studio is right
  // now. A player can't judge an amount of pull, and can judge this. It is null for the rest.
  players: number | null;
}

// How many more players the studio would head for with this much more pull in a theme. It asks
// settledPlayers(), which is what the factory's games go by, so the card and the game agree. It
// counts all the themes, since close to the ceiling new players come out of the other themes.
// The flood that comes with the idea is counted too. A sequel in a crowded theme can lose players,
// and the card must not promise the ones that the crowding takes away.
function playersFromStock(
  state: GameState,
  theme: ThemeId | null,
  stock: number,
  derived: Derived,
  flood = 0,
): number {
  if (theme === null) {
    return 0;
  }
  const { portfolio } = state;
  const now = portfolio.themes[theme];
  const more = {
    ...now,
    stock: now.stock + stock,
    flood: Math.min(1, Math.max(0, now.flood + flood)),
  };
  const themes = { ...portfolio.themes, [theme]: more };
  const after = settledPlayers({ ...state, portfolio: { ...portfolio, themes } }, derived);
  const before = settledPlayers(state, derived);
  return THEME_IDS.reduce((sum, id) => sum + after[id] - before[id], 0);
}

// Everything this idea would do if it were taken right now.
export function pitchEffects(
  state: GameState,
  option: Pick<PitchOption, "kind" | "theme">,
  derived: Derived = derive(state),
): PitchEffect[] {
  const { kind, theme } = option;
  const pull = pitchPull(state, derived);
  const stock = (amount: number, flood = 0): PitchEffect => ({
    what: "stock",
    amount,
    theme,
    good: true,
    players: playersFromStock(state, theme, amount, derived, flood),
  });
  const other = (what: PitchEffect["what"], amount: number, good: boolean): PitchEffect => ({
    what,
    amount,
    theme: what === "flood" ? theme : null,
    good,
    players: null,
  });
  switch (kind) {
    case "sequel":
      return [
        stock(pull * SEQUEL_STOCK_SECONDS, SEQUEL_FLOOD),
        other("flood", SEQUEL_FLOOD, false),
      ];
    case "newGenre": {
      // It lands as big as the fashion for it, and then the theme does to it what it does to
      // every game. So what the theme is worth counts twice, on purpose: a theme at its height is
      // worth far more than one that is merely fine, and that is what makes this idea a risk.
      // With a size that was always the same, taking the new genre every time was as good as
      // reading the cards.
      const appeal = theme === null ? 0 : themeAppeal(state, theme);
      return [stock(pull * NEW_GENRE_STOCK_SECONDS * appeal)];
    }
    case "polish":
      return [
        other("bugs", -state.resources.bugs * POLISH_BUG_SHARE, true),
        // Players can only forgive what they hold against the studio. The card must not promise
        // goodwill that a studio with a clean name does not get.
        other("grudge", Math.max(POLISH_GRUDGE, -state.grudge), true),
      ];
    case "tieIn":
      return [
        other("cash", secondsOfIncome(state, TIE_IN_CASH_SECONDS, derived), true),
        other("grudge", TIE_IN_GRUDGE, false),
      ];
    case "survey":
      return [other("data", dataRate(state, derived) * SURVEY_DATA_SECONDS, true)];
  }
}

function applyEffect(state: GameState, effect: PitchEffect, strength: number): void {
  // What is bad about an idea is not made smaller when the Generator picks it.
  const amount = effect.good ? effect.amount * strength : effect.amount;
  const theme = effect.theme === null ? undefined : state.portfolio.themes[effect.theme];
  switch (effect.what) {
    case "stock":
      if (theme !== undefined) {
        theme.stock += amount;
      }
      break;
    case "flood":
      if (theme !== undefined) {
        theme.flood = Math.min(1, Math.max(0, theme.flood + amount));
      }
      break;
    case "bugs":
      state.resources.bugs = Math.max(0, state.resources.bugs + amount);
      break;
    case "grudge":
      addGrudge(state, amount);
      break;
    case "cash":
      gainCash(state, amount);
      break;
    case "data":
      gainData(state, amount);
      break;
  }
}

// The theme where the studio has the most players. A sequel goes there.
function biggestTheme(state: GameState): ThemeId {
  const { themes } = state.portfolio;
  return THEME_IDS.reduce((best, id) => (themes[id].players > themes[best].players ? id : best));
}

// The words on the card. They change nothing, so they come from the stream for words.
function write(state: GameState, kind: PitchKindId, theme: ThemeId | null): PitchOption {
  const def = PITCHES[kind];
  const { recent } = state.portfolio;
  // A card with a theme says where the game will land, so its title must not talk about another
  // theme. Some releases do: a knock-off of a rival's hit is named after a game from over there.
  const old = recent.filter(
    (release) => release.theme === theme && theme !== null && fitsTheme(release.name, theme),
  );
  const game =
    theme === null
      ? newReleaseName(state, biggestTheme(state))
      : kind === "sequel" && old.length > 0
        ? pickText(state, old).name
        : newPitchName(state, theme);
  const words = {
    game,
    theme: theme === null ? "" : THEMES[theme].name,
    noun: theme === null ? "" : THEMES[theme].noun,
    brand: pickText(state, PITCH_BRANDS),
  };
  return {
    kind,
    theme,
    title: fill(pickText(state, def.titles), words),
    text: fill(pickText(state, def.texts), words),
  };
}

// The themes a new genre can be in: the ones where the studio has the fewest games. Games come and
// go slowly, so no switch moves this list in an instant. It must not go by the theme targets. A
// player could then target all but the best theme, ask for other ideas, and switch back.
export function newGenreThemes(state: GameState): ThemeId[] {
  const { themes } = state.portfolio;
  const stocks = THEME_IDS.map((id) => themes[id].stock).sort((a, b) => a - b);
  const most = stocks[NEW_GENRE_THEMES - 1] ?? Infinity;
  // Themes with as many games as the last one on the list all count, so that the order of the ids
  // never decides.
  return THEME_IDS.filter((id) => themes[id].stock <= most);
}

// A new set of ideas. Which kinds, and which theme the new genre is in, change what the player can
// get, so those come from the stream for rules.
export function drawPitch(state: GameState): PitchOffer {
  const kinds: PitchKindId[] = [...PITCH_KIND_IDS];
  const picked: { kind: PitchKindId; theme: ThemeId | null }[] = [];
  const others = newGenreThemes(state);
  while (picked.length < PITCH_OPTIONS && kinds.length > 0) {
    const [kind] = kinds.splice(Math.floor(nextRandom(state) * kinds.length), 1);
    if (kind === undefined) {
      break;
    }
    // Always drawn, also when it is not used, so that the next draw does not depend on the kind.
    const roll = nextRandom(state);
    if (kind === "newGenre") {
      picked.push({ kind, theme: others[Math.floor(roll * others.length)] ?? null });
    } else {
      picked.push({ kind, theme: kind === "sequel" ? biggestTheme(state) : null });
    }
  }
  return {
    options: picked.map(({ kind, theme }) => write(state, kind, theme)),
    at: state.time,
    redrawn: false,
  };
}

// What other ideas cost, in ideas.
export function pitchRedrawCost(state: GameState, derived: Derived = derive(state)): number {
  return Math.ceil(ideaRate(calm(state), derived) * PITCH_REDRAW_IDEA_SECONDS);
}

// Takes one of the ideas on the table. `strength` is 1 for the player.
export function takePitch(state: GameState, index: number, strength = 1): void {
  const option = state.pitch.offer?.options[index];
  if (option === undefined) {
    return;
  }
  for (const effect of pitchEffects(state, option)) {
    applyEffect(state, effect, strength);
  }
  state.pitch.offer = null;
  state.pitch.progress = 0;
  state.pitch.waited = 0;
  if (strength < 1) {
    state.stats.pitchesAuto += 1;
    addLog(state, pitchAutoLine(state, option.title));
  } else {
    state.stats.pitchesTaken += 1;
    addLog(state, pitchLine(state, option.kind, option.title));
  }
}

// The Generator answers a pitch that it has waited on for long enough. Its clock only runs while
// it may answer. So a pitch that was on the table before the Generator learned design, or before
// the player switched it back on, still gets the whole wait, and the player sees it count down.
export function runPitchAuto(state: GameState, dt: number): void {
  const { pitch } = state;
  if (pitch.offer === null || !pitchAutoOn(state)) {
    return;
  }
  pitch.waited += dt;
  if (pitch.waited >= PITCH_AUTO_WAIT_SECONDS) {
    takePitch(state, 0, PITCH_AUTO_STRENGTH);
  }
}

export interface PitchOptionInfo extends PitchOption {
  index: number;
  name: string;
  description: string;
  effects: PitchEffect[];
  // What a game in the theme is worth right now, next to a normal one. Only with a theme.
  appeal: number | null;
}

// Everything the screen needs to show pitches.
export interface PitchInfo {
  // False until the designers pitch at all. Then there is nothing to show.
  open: boolean;
  // How far the next pitch is, from 0 to 1, and how long it will take at this speed. The seconds
  // are Infinity when nobody is pitching, and 0 while a pitch waits.
  progress: number;
  secondsLeft: number;
  // Next to a studio with a design coverage of 1.
  speed: number;
  // Empty while the designers are still thinking.
  options: PitchOptionInfo[];
  // Other ideas: what they cost in ideas, if the player may ask now, and if they already did
  // for this pitch.
  redrawCost: number;
  canRedraw: boolean;
  redrawn: boolean;
  // The Generator answering: can it, does it, and when will it, in seconds. The seconds are null
  // when it will not.
  autoUnlocked: boolean;
  auto: boolean;
  autoIn: number | null;
  // The share of an idea that the Generator gets out of it.
  autoStrength: number;
  // How much bugs hurt right now, from 0 to 1. It is what a polish pass is good against.
  bugHarm: number;
}

export function pitchInfo(state: GameState, derived: Derived = derive(state)): PitchInfo {
  const { pitch } = state;
  const speed = pitchSpeed(state, derived);
  const offer = pitch.offer;
  const redrawCost = pitchRedrawCost(state, derived);
  const auto = pitchAutoOn(state);
  return {
    open: pitchesOpen(state),
    progress: pitch.progress,
    secondsLeft:
      offer !== null ? 0 : speed > 0 ? ((1 - pitch.progress) * PITCH_SECONDS) / speed : Infinity,
    speed,
    options: (offer?.options ?? []).map((option, index) => ({
      ...option,
      index,
      name: PITCHES[option.kind].name,
      description: PITCHES[option.kind].description,
      effects: pitchEffects(state, option, derived),
      appeal: option.theme === null ? null : themeAppeal(state, option.theme),
    })),
    redrawCost,
    canRedraw: offer !== null && !offer.redrawn && state.resources.ideas >= redrawCost,
    redrawn: offer?.redrawn === true,
    autoUnlocked: pitchAutoUnlocked(state),
    auto,
    autoIn: offer !== null && auto ? Math.max(0, PITCH_AUTO_WAIT_SECONDS - pitch.waited) : null,
    autoStrength: PITCH_AUTO_STRENGTH,
    bugHarm: bugHarm(state),
  };
}
