import type { Cost } from "../sim/resources";
import { type AnyResourceId, type GameState, hasFlag } from "../sim/state";

const SUFFIXES = ["", "K", "M", "B", "T"];

// Rounds to the nearest, or down. Flooring value * 100 instead would turn 1.15 into 1.14, because
// the product is a hair below 115.
function fixed(value: number, digits: number, down = false): string {
  const nearest = value.toFixed(digits);
  return down && Number(nearest) > value
    ? (Number(nearest) - 10 ** -digits).toFixed(digits)
    : nearest;
}

function short(value: number, down: boolean, coarse = false): string {
  let scaled = value;
  let index = 0;
  // Compare against the rounded value, or 999,999 would come out as 1000.00K.
  while (Number(fixed(scaled, 2, down)) >= 1000 && index < SUFFIXES.length - 1) {
    scaled /= 1000;
    index += 1;
  }
  if (scaled >= 1000) {
    return value.toExponential(coarse ? 1 : 2);
  }
  // At low resolution there are two digits to go around.
  const digits = coarse ? (scaled < 10 ? 1 : 0) : 2;
  return `${fixed(scaled, digits, down)}${SUFFIXES[index]}`;
}

// A number with a suffix, whatever the player has researched. For the small screens of phase 3,
// whose studios invent number formatting on their own schedule.
export function formatShort(value: number): string {
  const whole = Math.floor(value);
  return Math.abs(whole) >= 1000
    ? `${whole < 0 ? "-" : ""}${short(Math.abs(whole), false)}`
    : String(whole);
}

// Every number the player sees should go through one of these. Until the player researches Number
// formatting they get plain digits, however long. Round down what the player has, so that it never
// looks like enough for something they can't pay.
export function formatNumber(state: GameState, value: number, down = false): string {
  const whole = Math.floor(value);
  return hasFlag(state, "numberFormatting") && Math.abs(whole) >= 1000
    ? `${whole < 0 ? "-" : ""}${short(Math.abs(whole), down, hasFlag(state, "lowResolution"))}`
    : String(whole);
}

// For what one click does. Early on, a part of a line is a big part of the click.
export function formatAmount(state: GameState, value: number): string {
  return value < 100 ? String(Number(value.toFixed(1))) : formatNumber(state, value);
}

export function formatMoney(state: GameState, value: number, down = false): string {
  const size = Math.abs(value);
  const text = size < 100 ? fixed(size, 2, down) : formatNumber(state, size, down);
  return `${value < 0 ? "-" : ""}$${text}`;
}

// How much of a resource the player has.
export function formatResource(state: GameState, id: AnyResourceId, value: number): string {
  if (id === "cash") {
    return formatMoney(state, value, true);
  }
  // Ideas come so slowly that a whole number looks stuck.
  return id === "ideas" && value < 100 ? fixed(value, 1, true) : formatNumber(state, value, true);
}

// Any other resource uses its id, which is a plain word. That includes data and compute.
const COST_UNITS: Readonly<Partial<Record<AnyResourceId, string>>> = { code: " lines", cash: "" };

export function formatCost(state: GameState, cost: Cost): string {
  return (Object.entries(cost) as [AnyResourceId, number][])
    .map(([id, amount]) => {
      const text = id === "cash" ? `$${formatNumber(state, amount)}` : formatNumber(state, amount);
      return `${text}${COST_UNITS[id] ?? ` ${id}`}`;
    })
    .join(" + ");
}

export function formatRate(state: GameState, value: number, unit = ""): string {
  const size = Math.abs(value);
  const text = size < 100 ? size.toFixed(size < 10 ? 2 : 1) : formatNumber(state, size);
  // Something that rounds to nothing should not claim to go down.
  const sign = value < 0 && Number(size.toFixed(2)) > 0 ? "-" : "+";
  return `${sign}${unit}${text}/s`;
}

export function formatSigned(value: number, digits: number): string {
  const text = Math.abs(value).toFixed(digits);
  return `${value < 0 && Number(text) > 0 ? "-" : "+"}${text}`;
}

const HUNDRED = 100;
const MOST_DIGITS = 6;

// A share of something, as a percentage with enough digits to see it move. It rounds down, so that
// 100% only ever means all of it.
export function formatShare(share: number): string {
  const percent = Math.max(0, share) * HUNDRED;
  if (percent >= 10) {
    return `${fixed(percent, 1, true)}%`;
  }
  // Three digits that say something, however many zeros come first.
  const zeros = percent > 0 ? Math.max(0, -Math.floor(Math.log10(percent))) : 0;
  return `${fixed(percent, Math.min(MOST_DIGITS, zeros + 2), true)}%`;
}

export function formatClock(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const pad = (value: number) => String(value).padStart(2, "0");
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor(whole / 60) % 60;
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(whole % 60)}`
    : `${minutes}:${pad(whole % 60)}`;
}

// A clock with tenths, like the ones that people who play fast have on their screen.
export function formatTimer(seconds: number): string {
  const tenths = Math.max(0, Math.floor(seconds * 10));
  return `${formatClock(tenths / 10)}.${tenths % 10}`;
}
