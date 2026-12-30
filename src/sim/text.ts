import { pickText } from "./rng";
import type { GameState } from "./state";

// Replaces {word} with the value for that word. A name that ends in a period, like "Tea Inc.", does
// not get a second one when it is the last word of a sentence.
export function fill(template: string, words: Record<string, string>): string {
  return template
    .replace(/\{(\w+)\}/g, (whole, word: string) => words[word] ?? whole)
    .replace(/(?<!\.)\.\.(?!\.)/g, ".");
}

// A small number that stands for a text, to remember it by. This is FNV-1a.
export function hashText(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  }
  return hash >>> 0;
}

// How many lines of a kind are remembered when the caller does not say.
export const RECENT_KEPT = 24;

// Was this text used, as far back as the memory of its kind goes, or within the last `within` uses?
export function usedLately(
  state: GameState,
  kind: string,
  text: string,
  within = Infinity,
): boolean {
  const recent = state.text.recent[kind] ?? [];
  return recent.lastIndexOf(hashText(text)) >= Math.max(0, recent.length - within);
}

// Notes that a text was used, and forgets the oldest ones over the limit.
export function remember(state: GameState, kind: string, text: string, keep = RECENT_KEPT): void {
  const recent = state.text.recent[kind] ?? [];
  recent.push(hashText(text));
  recent.splice(0, Math.max(0, recent.length - keep));
  state.text.recent[kind] = recent;
}

// The same choice as pickLine, without the note that it was used.
export function chooseLine(state: GameState, kind: string, lines: readonly string[]): string {
  const recent = state.text.recent[kind] ?? [];
  const fresh = lines.filter((line) => !recent.includes(hashText(line)));
  if (fresh.length > 0) {
    return pickText(state, fresh);
  }
  // Every line was used lately. The one from longest ago comes back, which is the least bad.
  let oldest = lines[0];
  let oldestAt = Infinity;
  for (const line of lines) {
    const at = recent.lastIndexOf(hashText(line));
    if (at < oldestAt) {
      oldest = line;
      oldestAt = at;
    }
  }
  if (oldest === undefined) {
    throw new Error("can't pick from an empty list");
  }
  return oldest;
}

// Picks a line of this kind that was not used lately, and remembers it. Pass the lines with their
// blanks still in them, so that a line counts as used whatever name was put in it. Several lists
// may share a kind, and then they share a memory.
export function pickLine(
  state: GameState,
  kind: string,
  lines: readonly string[],
  keep = RECENT_KEPT,
): string {
  const line = chooseLine(state, kind, lines);
  remember(state, kind, line, keep);
  return line;
}

// Was something of this kind said in the last `seconds`? If not, it counts as said now. For lines
// about things that can happen many times a minute.
export function saidLately(state: GameState, kind: string, seconds: number): boolean {
  const last = state.text.saidAt[kind];
  if (last !== undefined && state.time - last < seconds && state.time >= last) {
    return true;
  }
  state.text.saidAt[kind] = state.time;
  return false;
}

const BIG_NAMES = [
  "million",
  "billion",
  "trillion",
  "quadrillion",
  "quintillion",
  "sextillion",
  "septillion",
  "octillion",
  "nonillion",
  "decillion",
];

// Every digit of a whole number, with commas, like "4,112,907". For numbers that are names.
export function sayDigits(value: number): string {
  return String(Math.floor(Math.max(0, value))).replace(/\B(?=(\d{3})+$)/g, ",");
}

// A number in words that fit in a sentence, like "14,203" or "3.1 trillion". The UI has its own
// formats. This one is for text that the sim writes itself, such as the messages from above.
export function sayNumber(value: number): string {
  const whole = Math.floor(Math.max(0, value));
  if (whole < 1_000_000) {
    return sayDigits(whole);
  }
  const group = Math.min(BIG_NAMES.length, Math.floor(Math.log10(whole) / 3) - 1);
  const short = whole / 1000 ** (group + 1);
  const digits = short >= 100 ? 0 : 1;
  return `${short.toFixed(digits).replace(/\.0$/, "")} ${BIG_NAMES[group - 1]}`;
}

// A length of time the way a report would put it, like "3h 42m".
export function sayTime(seconds: number): string {
  const minutes = Math.floor(Math.max(0, seconds) / 60);
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}

// Text with most of its vowels left out, for a page that has been compressed. The first letter of
// a word stays, and so do words of one or two letters, so that it can still be read. Mostly.
export function compressText(text: string): string {
  return text.replace(
    /[A-Za-z]{3,}/g,
    (word) => word.charAt(0) + word.slice(1).replace(/[aeiou]/gi, ""),
  );
}
