import { type GameState, ownedCount, reached } from "../state";
import type { HeadlineShape } from "./headlineParts";
import type { OneOffDef } from "./types";

// The gates of phase 2. People can only play so much while they still have to feed themselves,
// keep the lights on, and see a doctor. The meter stops at each of these until the Generator has
// taken that job over. gates.ts has the rules, and the quiet ending hands the machines over to
// people again, in systems/shutdown.ts.
//
// A gate is on the table some time before the meter gets to it (`visibleWhen`), so a player who
// saved up never has to stop. Each one waits for the one before it.
//
// The price is data alone, since the Generator has to learn the job. Cash would not be fair: a
// studio with dark patterns has ten times the cash of one without when it gets here, and about
// the same data.

export interface GateDef extends OneOffDef {
  // The share of attention that the meter stops at while this is not built, from 0 to 1. It is
  // attention(), the number on the screen, and not attentionProgress().
  level: number;
  // The job in a word or two, for a list of what the Generator runs.
  job: string;
  // What still takes up people's time. It reads right after "People can play up to 10%."
  why: string;
  // What the meter is waiting for, while it is held. It reads right after "held at 10%".
  held: string;
  // The log when it is built, and the same for a player whose last run built it too. The
  // milestone with this id says it, so that a later run gets other words.
  milestone: string;
  built: string;
  again: string;
  // The quiet ending: the Generator gives people the controls of what it built here. The machines
  // keep running. One line for the log and one for the news.
  handOver: string;
  handOverHeadline: string;
  // The news while the meter is held here, and after it is built.
  heldNews: readonly string[];
  builtNews: readonly string[];
}

// It is the Generator that takes the job over.
const needsGenerator = {
  canBuy: (state: GameState) => ownedCount(state, "generator") > 0,
  blockedText: "Needs the Generator.",
};

export const GATES: readonly GateDef[] = [
  {
    id: "automateFood",
    name: "Automate food",
    job: "food",
    milestone: "foodAutomated",
    level: 0.1,
    why: "People still have to eat, and somebody has to grow it, cook it, and bring it.",
    held: "until someone else makes dinner",
    description:
      "The Generator learns to run the farms, the kitchens, and the deliveries. People can play past 10%.",
    flavor: "It has never eaten. It has read every recipe.",
    cost: { data: 200_000 },
    visibleWhen: (state) => reached(state, "attention5"),
    ...needsGenerator,
    built: "The farms run themselves now. Dinner comes to the door. Nobody looks up to say thanks.",
    again: "The farms run themselves again. The tractors seem to know the way.",
    handOver:
      "The Generator hands over the farms last. They still plant and pick by themselves. People say what grows.",
    handOverHeadline: "Farms answer to farmers again. First order: something other than corn.",
    heldNews: [
      "Harvest late. Farmers on level 212.",
      "Restaurant closes early. Cook 'nearly at the boss'.",
      "Shoppers find shelves bare, look at phones instead.",
      "Study: people would play more, but soup takes time.",
      "Lunch still has to be made. Players call it 'a design flaw'.",
      "Baker asks town to wait. Town waits. Town plays.",
    ],
    builtNews: [
      "Tractor seen driving itself. Farmer seen not minding.",
      "Dinner arrives at every door at six. Nobody ordered it. Nobody sends it back.",
      "Kitchens of the world now one kitchen. It has no windows.",
      "Farmers market held. Vegetables sold themselves.",
      "Cook hangs up apron, picks up phone. Kitchen does not notice.",
      "Bread 'better than before', say people who do not look at it.",
      "Fields harvested overnight. Scarecrows kept on, for company.",
      "Cows milked on time for first time in a month. Cows relieved.",
    ],
  },
  {
    id: "automateUpkeep",
    name: "Automate upkeep",
    job: "upkeep",
    milestone: "upkeepAutomated",
    level: 0.25,
    why: "Somebody still has to keep the lights on, the water running, and the trucks moving.",
    held: "until the lights stay on by themselves",
    description:
      "The Generator learns to run the power, the water, the trucks, and the shops. People can play past 25%.",
    flavor: "The morning commute is nine people. They wave.",
    cost: { data: 500_000 },
    visibleWhen: (state) => ownedCount(state, "automateFood") > 0 && reached(state, "attention10"),
    ...needsGenerator,
    built:
      "The power plants, the pipes, and the trucks run themselves. The roads are quiet. The chargers are busy.",
    again: "The power plants run themselves again. They never asked for a day off the first time.",
    handOver:
      "The Generator hands over the power plants, the pipes, and the trucks. They keep running. People hold the keys.",
    handOverHeadline: "Power grid handed to people. People leave it on.",
    heldNews: [
      "Power cut in three cities. Engineer 'in the middle of something'.",
      "Bins not collected. Bin crew has new high score.",
      "Ferry runs late. Captain apologizes from level 90.",
      "Shop open, till empty, door held by a brick.",
      "Water pressure low. Plumber's battery lower.",
      "Study: people would play more, but phones need a wall, and walls need a grid.",
    ],
    builtNews: [
      "Trucks drive themselves in a long line. Line is polite.",
      "Power never goes out now. Nobody remembers who to thank.",
      "Shops sell to nobody in person, to everybody by door.",
      "Rush hour cancelled for lack of interest.",
      "Bins empty themselves. Bin crew 'free to focus'.",
      "Street lights stay on all day, in case someone looks up.",
      "Last office closes. Plants watered by a machine that does not talk to them.",
      "Trains run on time, empty, and seem happier.",
    ],
  },
  {
    id: "automateMedicine",
    name: "Automate medical care",
    job: "medical care",
    milestone: "medicineAutomated",
    level: 0.5,
    why: "They sit all day and it shows, and the doctors and nurses are playing too.",
    held: "until someone else looks after them",
    description:
      "The Generator learns to run the hospitals and the clinics. People can play past 50%.",
    flavor: "Most of what it treats is thumbs.",
    cost: { data: 700_000 },
    visibleWhen: (state) =>
      ownedCount(state, "automateUpkeep") > 0 && reached(state, "attention25"),
    ...needsGenerator,
    built:
      "The hospitals run themselves. The waiting rooms are full of people who do not mind waiting.",
    again: "The hospitals run themselves again. They kept your file.",
    handOver:
      "The Generator hands over the hospitals. The machines keep working. The off switch is in a nurse's hand now.",
    handOverHeadline: "Hospital machines now report to nurses. First order: longer visiting hours.",
    heldNews: [
      "Doctors warn of sore thumbs, between turns.",
      "Clinic closed. Sign on door says 'back after this level'.",
      "Study: sitting all day is bad for you. Study's authors remain seated.",
      "Nurse of the year plays through own award.",
      "Dentists report nobody came. Dentists did not come either.",
      "Health advice: stand up once a day, if there is an ad.",
    ],
    builtNews: [
      "Machine doctor sees a billion patients before lunch. Does not have lunch.",
      "Check-ups now happen while you play. You passed.",
      "Hospital beds turn patients over, hold phone at better angle.",
      "Thumb splint is now the most worn item of clothing.",
      "Waiting room times fall to zero. Nobody notices. They were playing.",
      "Machine nurse 'very gentle', say patients who did not look up.",
      "Medical school closes. Last student 'learned a lot about tapping'.",
      "People now live longer. They know what to do with the time.",
    ],
  },
];

export const GATE_IDS: readonly string[] = GATES.map(({ id }) => id);

export function gateDef(id: string): GateDef {
  const def = GATES.find((gate) => gate.id === id);
  if (def === undefined) {
    throw new Error(`there is no gate ${id}`);
  }
  return def;
}

// Built headlines for the news of a gate, for when its whole lines were all on the ticker lately.
// The parts are plain, so that they fit every gate, and they claim little: at the first gate most
// people still go to work. One set for a meter that is held, and one for a job that is done.
export const GATE_HELD_SHAPES: readonly HeadlineShape[] = [
  [
    ["Report:", "Study:", "Survey:", "Experts:", "Neighbors:", "Officials:"],
    [
      "people would play more,",
      "fewer people came to work,",
      "work is 'on hold',",
      "the streets are quieter,",
      "many are nearly at the next level,",
      "phones are out at work,",
    ],
    [
      "but somebody still has to do the rest.",
      "and something has to give.",
      "and the rest of the day is in the way.",
      "but the chores did not go anywhere.",
      "and the boss has noticed.",
      "but the day is only so long.",
    ],
  ],
];

export const GATE_BUILT_SHAPES: readonly HeadlineShape[] = [
  [
    ["Report:", "Study:", "Survey:", "Experts:", "Neighbors:", "Officials:"],
    [
      "a machine does that now,",
      "fewer people came to work,",
      "nobody was needed for it today,",
      "the streets are quieter,",
      "many are nearly at the next level,",
      "one more job runs itself,",
    ],
    [
      "and it is going fine.",
      "and the weather is mild.",
      "and nobody has complained.",
      "and the report wrote itself.",
      "and the cat has noticed.",
      "and the bus still arrives.",
    ],
  ],
];
