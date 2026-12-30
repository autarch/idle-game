import type { GameState } from "./state";

// This is mulberry32. All of its state is one 32 bit integer, so it fits in a save.
const advance = (value: number): number => (value + 0x6d2b79f5) >>> 0;

function output(value: number): number {
  let t = value;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// The stream for the rules: anything that changes a number, or when a thing happens.
export function nextRandom(state: GameState): number {
  state.rng = advance(state.rng);
  return output(state.rng);
}

// Both ends are included.
export function randomInt(state: GameState, min: number, max: number): number {
  return min + Math.floor(nextRandom(state) * (max - min + 1));
}

export function pickOne<T>(state: GameState, items: readonly T[]): T {
  if (items.length === 0) {
    throw new Error("can't pick from an empty list");
  }
  return items[Math.floor(nextRandom(state) * items.length)] as T;
}

// Did an event that happens `rate` times per second on average happen in this step? Use this for
// random events in systems, not `nextRandom(state) < rate * dt`, which is wrong for the larger
// steps that catch-up uses.
export function happened(state: GameState, rate: number, dt: number): boolean {
  return nextRandom(state) < 1 - Math.exp(-rate * dt);
}

// The start of the stream for words that goes with a seed. It is mixed, so that the two streams of
// one game are never the same numbers a few steps apart.
export function textSeed(seed: number): number {
  return Math.imul((seed ^ 0x9e3779b9) >>> 0, 0x85ebca6b) >>> 0;
}

// The stream for words: names, reviews, which line the log uses, headlines. It has a state of its
// own, so that a new joke never moves a number. The bots and the pacing tests depend on that. Use
// these four for anything that only changes text, and the ones above for everything else.
export function nextTextRandom(state: GameState): number {
  state.text.rng = advance(state.text.rng);
  return output(state.text.rng);
}

// Both ends are included.
export function textInt(state: GameState, min: number, max: number): number {
  return min + Math.floor(nextTextRandom(state) * (max - min + 1));
}

export function pickText<T>(state: GameState, items: readonly T[]): T {
  if (items.length === 0) {
    throw new Error("can't pick from an empty list");
  }
  return items[Math.floor(nextTextRandom(state) * items.length)] as T;
}

export function textChance(state: GameState, chance: number): boolean {
  return nextTextRandom(state) < chance;
}

// A number from 0 up to 1 that depends only on what is passed in. It reads and moves neither
// stream, so it is for things that are worked out again on every redraw, such as how one studio in
// the stack differs from the next. `index` picks one of many numbers for the same seed.
export function hashUnit(seed: number, index = 0): number {
  return output((Math.imul(index + 1, 0x9e3779b9) ^ seed) >>> 0);
}
