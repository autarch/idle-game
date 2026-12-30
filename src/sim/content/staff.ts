import { hireLine } from "../lines";
import { addLog } from "../log";
import type { GameState } from "../state";
import { reached } from "../state";
import type { StaffId } from "./ids";
import type { RepeatableDef } from "./types";

export interface StaffDef extends RepeatableDef {
  id: StaffId;
  // What the log calls one of them.
  title: string;
  salaryPerSecond: number;
}

// What one of each makes in a second, before research. The formulas that ask what one more of them
// would add need these too.
export const PROGRAMMER_LINES_PER_SECOND = 8;
export const DESIGNER_IDEAS_PER_SECOND = 0.05;

// Staff who get at least this share of their pay do not complain. Nobody counts the cents.
export const PAID_SHARE_OK = 0.99;
// A studio that is just about broke goes in and out of being able to pay, many times a minute. The
// log says so at most once in this long.
export const PAYROLL_LINE_GAP_SECONDS = 60;

function hired(id: StaffId, title: string) {
  return (state: GameState, count: number) => {
    state.stats.staffHired += count;
    addLog(state, hireLine(state, id, title, count));
  };
}

function defineStaff(def: Omit<StaffDef, "onBuy">): StaffDef {
  return {
    ...def,
    canBuy: (state) => state.laidOff[def.id] === undefined,
    blockedText: "The Generator does this job now. It did not need an interview.",
    effect: (derived, count) => {
      derived.salaryPerSecond += def.salaryPerSecond * count;
      def.effect?.(derived, count);
    },
    onBuy: hired(def.id, def.title),
  };
}

export const STAFF: readonly StaffDef[] = [
  defineStaff({
    id: "programmer",
    title: "programmer",
    name: "Programmer",
    description: "Writes 8 lines of code per second.",
    flavor: "Some of them work.",
    baseCost: { cash: 150 },
    costGrowth: 1.15,
    salaryPerSecond: 0.8,
    visibleWhen: (state) => reached(state, "programmersRevealed"),
    effect: (derived, count) => {
      derived.staffCodePerSecond += PROGRAMMER_LINES_PER_SECOND * count;
    },
  }),
  defineStaff({
    id: "designer",
    title: "designer",
    name: "Designer",
    description: "Has 3 ideas per minute.",
    flavor: "Draws arrows between them.",
    baseCost: { cash: 220 },
    costGrowth: 1.22,
    salaryPerSecond: 1.2,
    visibleWhen: (state) => reached(state, "designersRevealed"),
    effect: (derived, count) => {
      derived.staffIdeasPerSecond += DESIGNER_IDEAS_PER_SECOND * count;
    },
  }),
  defineStaff({
    id: "marketer",
    title: "marketer",
    name: "Marketer",
    description: "Makes 15 hype per minute.",
    flavor: "Says you do not need to know how.",
    baseCost: { cash: 280 },
    costGrowth: 1.22,
    salaryPerSecond: 1.2,
    visibleWhen: (state) => reached(state, "marketersRevealed"),
    effect: (derived, count) => {
      derived.staffHypePerSecond += 0.25 * count;
    },
  }),
  defineStaff({
    id: "qa",
    title: "tester",
    name: "QA tester",
    description: "Fixes 48 bugs per minute.",
    flavor: "Never smiles.",
    baseCost: { cash: 240 },
    costGrowth: 1.2,
    salaryPerSecond: 0.8,
    visibleWhen: (state) => reached(state, "qaRevealed"),
    effect: (derived, count) => {
      derived.staffFixesPerSecond += 0.8 * count;
    },
  }),
];

export const STAFF_BY_ID: ReadonlyMap<string, StaffDef> = new Map(
  STAFF.map((def) => [def.id, def]),
);
