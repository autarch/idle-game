import type { ThemeId } from "./ids";

export interface ThemeDef {
  name: string;
  // For lines like "Demand for {noun} is up".
  noun: string;
}

export const THEMES: Readonly<Record<ThemeId, ThemeDef>> = {
  cats: { name: "Cats", noun: "cats" },
  space: { name: "Space", noun: "space" },
  dungeons: { name: "Dungeons", noun: "dungeons" },
  farming: { name: "Farming", noun: "farming" },
  robots: { name: "Robots", noun: "robots" },
  swamps: { name: "Swamps", noun: "swamps" },
};

// Demand is 1 on average. Each theme has a fast wave and a slow one, and these are how far each one
// moves it, up and down.
export const WAVE_SIZE = 0.68;
export const SLOW_WAVE_SIZE = 0.2;
export const WAVE_PERIOD_MIN = 390;
export const WAVE_PERIOD_MAX = 620;
export const SLOW_WAVE_PERIOD_MIN = 1700;
export const SLOW_WAVE_PERIOD_MAX = 2600;

// Demand is multiplied by 1 minus this when all recent work went into one theme. The exponent keeps
// two or three themes at once nearly free, and makes one alone a bad idea.
export const FLOOD_HARM = 0.55;
export const FLOOD_EXPONENT = 2.2;
// The share of the way that the flood level moves toward the work share each second.
export const FLOOD_DRIFT_PER_SECOND = 1 / 100;

// How far ahead market research can see, and the time between the points on its graph.
export const FORECAST_SECONDS = 360;
export const FORECAST_STEP_SECONDS = 15;

// What the Generator is asked to make, for the theme cards. It gets a new one with each training
// run. {noun} is the theme.
export const THEME_PROMPTS: readonly string[] = [
  "make it fun. {noun}.",
  "{noun}, and a number that goes up",
  "the same as the last one, with more {noun}",
  "{noun}, for people who are tired",
  "{noun}. no ending.",
  "a game about {noun} that misses you when you leave",
  "{noun}. they should feel busy.",
  "what did they like about {noun}? only that part.",
  "{noun}, but it is never quite done",
  "{noun}. one more minute. always one more minute.",
  "something with {noun} that they can do with one thumb",
  "{noun}. make them come back tomorrow.",
  "{noun}. skip the game. keep the reward.",
  "you know what they want. {noun}, I guess.",
];
