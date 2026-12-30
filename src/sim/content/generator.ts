import { type GameState, ownedCount, reached } from "../state";
import type { StaffId } from "./ids";
import type { RepeatableDef } from "./types";

const has = (state: GameState, id: string) => ownedCount(state, id) > 0;

// Each training run makes the Generator better at three things. It makes better games, it makes
// better use of its own hardware, and it writes more code. The second one is why it runs away.
export const TRAINING_FACTORY_MULT = 1.07;
export const TRAINING_COMPUTE_MULT = 1.25;
export const TRAINING_DATA_MULT = 1.08;
export const TRAINING_CODE = 60;
export const TRAINING_CODE_GROWTH = 1.05;

// The empty desks make room for more hardware. Each role that is gone multiplies compute by this.
export const LAYOFF_COMPUTE_MULT = 2.5;
// The people who leave had a share of the sales. Each role that is gone multiplies cash by this.
export const LAYOFF_CASH_MULT = 1.4;
// Nobody is left to ask what the data is for. Each role that is gone multiplies data by this.
export const LAYOFF_DATA_MULT = 1.4;

export const COOLING_COMPUTE_MULT = 1.15;
export const SATELLITE_PLAYERS_MULT = 1.04;
// Both show up in the middle of a long wait, so that there is something new to spend cash on.
export const COOLING_AFTER_RUNS = 2;
// The first two runs come at once, with the compute that piled up before there was a Generator.
// Cooling waits this long after the first, so that it is something new a little later.
export const COOLING_AFTER_SECONDS = 120;
// Satellites wait for the Generator to take over the design work, and then this long, which is in
// the middle of the wait for the research after it.
export const SATELLITE_AFTER_SECONDS = 180;
// The Generator speaks up a second time this long after infinite scroll, in the long wait before it
// writes its own code. A wait in seconds holds for every kind of player, where a count of runs or
// a price holds for one.
export const READS_AFTER_SECONDS = 210;
// The Generator speaks up once, in the same kind of wait.
export const QUESTION_AFTER_RUNS = 6;

export interface LayoffDef {
  id: StaffId;
  // The research that makes the Generator able to do this job.
  after: string;
  grudge: number;
  log: string;
  // Other ways to say it. The log gets `log` or one of these, through layoffLine.
  logs: readonly string[];
}

export const LAYOFFS: readonly LayoffDef[] = [
  {
    id: "designer",
    after: "generatorDesign",
    grudge: 25,
    log: "You let {count} designers go. The Generator wrote the email. It was a very good email.",
    logs: [
      "{count} designers are let go. The Generator made the goodbye card. Everyone agrees it is nice.",
      "You let {count} designers go. They leave their sketches. The Generator asks to keep them.",
      "The design floor is empty. {count} chairs, pushed in. The Generator has no notes.",
    ],
  },
  {
    id: "programmer",
    after: "generatorCode",
    grudge: 35,
    log: "You let {count} programmers go. One of them wrote the part of it that did this.",
    logs: [
      "{count} programmers are let go. The last commit by a person says 'good luck'.",
      "You let {count} programmers go. The Generator reads their code one more time, for the comments.",
      "The programmers are gone, all {count}. The keyboards go quiet. The fans do not.",
    ],
  },
];

export const MACHINES: readonly RepeatableDef[] = [
  {
    id: "gpu",
    name: "GPU",
    description: "Makes 1 compute per second.",
    flavor: "Was built to draw dragons. Would rather be drawing dragons.",
    baseCost: { cash: 1_500_000 },
    costGrowth: 1.16,
    visibleWhen: (state) => has(state, "dataCenter"),
    effect: (derived, count) => {
      derived.computePerSecond += count;
    },
  },
  {
    id: "trainingRun",
    name: "Training run",
    description:
      "7% better games, 25% more compute, 8% more data, and the Generator writes more code.",
    flavor: "The Generator studies your players. It is a quick learner. They are a short book.",
    baseCost: { compute: 5000, data: 1300 },
    costGrowth: 1.42,
    visibleWhen: (state) => has(state, "generator"),
    // Without this, the last few runs of phase 2 would pile up at the start of phase 3.
    canBuy: (state) => state.phase === 2,
    blockedText: "There is nothing left about people that it does not know.",
    effect: (derived, count) => {
      derived.factoryMult *= TRAINING_FACTORY_MULT ** count;
      derived.computeMult *= TRAINING_COMPUTE_MULT ** count;
      derived.dataMult *= TRAINING_DATA_MULT ** count;
      derived.generatorCodePerSecond += TRAINING_CODE * count * TRAINING_CODE_GROWTH ** count;
    },
    onBuy: (state, count) => {
      state.stats.trainingRuns += count;
    },
  },
  {
    id: "cooling",
    name: "Cooling tower",
    description: "15% more compute.",
    flavor: "Makes its own weather. The weather is always the same.",
    baseCost: { cash: 60_000_000 },
    costGrowth: 1.6,
    visibleWhen: (state) =>
      ownedCount(state, "trainingRun") >= COOLING_AFTER_RUNS && reached(state, "coolingRevealed"),
    effect: (derived, count) => {
      derived.computeMult *= COOLING_COMPUTE_MULT ** count;
    },
  },
  {
    id: "satellite",
    name: "Satellite",
    description: "4% more new players.",
    flavor: "Brings the internet to the last quiet places. They had asked for a road.",
    baseCost: { cash: 600_000_000 },
    costGrowth: 1.5,
    visibleWhen: (state) => reached(state, "satelliteRevealed"),
    effect: (derived, count) => {
      derived.playersMult *= SATELLITE_PLAYERS_MULT ** count;
    },
  },
];
