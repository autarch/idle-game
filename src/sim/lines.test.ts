import { describe, expect, it } from "vitest";
import { endsWell, problemsIn } from "../../tests/text-checks";
import {
  AD_CLICK_LINES,
  AD_LINES,
  BONUS_LINES,
  CRATE_LEGENDARY_LINES,
  CRATE_RARE_LINE_GAP_SECONDS,
  CRATE_RARE_LINES,
  LOOT,
} from "./content/darkPatterns";
import { EVENTS } from "./content/events";
import { GAME_NAME_MAX } from "./content/gameNames";
import { LAYOFFS } from "./content/generator";
import { STAFF_IDS } from "./content/ids";
import {
  CRUNCH_MACHINES_OFF_LINES,
  CRUNCH_MACHINES_ON_LINES,
  CRUNCH_OFF_LINES,
  CRUNCH_ON_LINES,
  FIRE_LINES,
  FORUM_GAME_LINES,
  FORUM_LINES,
  HIRE_LEADS,
  HIRE_LINES,
  HIRE_MANY_LEADS,
  HIT_LINES,
  PAID_AGAIN_LINES,
  QUIT_LINES,
  RETIRE_LINES,
  SHIP_LINES,
  SHIP_SEQUEL_LINES,
  SHIP_SUBJECT_LINES,
  UNPAID_LINES,
  UPDATE_LEADS,
  UPDATE_NOTES,
  UPDATE_SUBJECT_NOTES,
} from "./content/lines";
import { FIRST_NAMES, LAST_NAMES } from "./content/names";
import { GEM_ITEMS, NOTIFICATION_LINES } from "./content/platformDarkPatterns";
import {
  BATCH_LINES,
  BATCH_ONE_LINES,
  CULL_LINES,
  IDLER_LINE_GAP_SECONDS,
  REENGAGE_LINES,
} from "./content/platformLines";
import { RIVAL_FIRSTS, RIVAL_LASTS, RIVAL_STYLES } from "./content/rivals";
import { STAFF_BY_ID } from "./content/staff";
import {
  adClickLine,
  adLine,
  batchLine,
  bonusLine,
  choiceLine,
  crateLine,
  crunchLine,
  eventLine,
  eventText,
  fireLine,
  forumLine,
  gemLine,
  hireLine,
  hitLine,
  idlerLine,
  LOG_LINE_MAX,
  layoffLine,
  notificationLine,
  payrollLine,
  quitLine,
  retireLine,
  shipLine,
  updateLine,
} from "./lines";
import { subjectOf } from "./names";
import { createGame, createInitialState, type GameState } from "./state";
import { fill } from "./text";

// As long as a name can be, about something, and a sequel of the game before it.
const LONG_NAME = "Discount Puddles Origins Classic";
const titles = STAFF_IDS.map((id) => STAFF_BY_ID.get(id)?.title ?? id);
const longest = (words: readonly string[]) =>
  words.reduce((best, word) => (word.length > best.length ? word : best), "");

function studio(seed: number): GameState {
  const state = createInitialState(seed);
  for (const name of ["Discount Puddles Origins", LONG_NAME]) {
    const id = state.games.length + 1;
    state.games.push(createGame({ id, name, shippedAt: 0, size: 1, quality: 1, updates: 12 }));
  }
  return state;
}

// Every kind of line that the log can say again and again: how to make one, the lists it draws
// from, and the names of its memories.
interface Kind {
  name: string;
  say: (state: GameState, index: number) => string;
  lists: readonly (readonly string[])[];
  memories: readonly string[];
  // The ad is not in the log, and has more room.
  max?: number;
}

const game = { name: LONG_NAME, updates: 12 };
const KINDS: readonly Kind[] = [
  {
    name: "ship",
    say: (state) => shipLine(state, game),
    lists: [SHIP_LINES, SHIP_SUBJECT_LINES, SHIP_SEQUEL_LINES],
    memories: ["ship"],
  },
  { name: "hit", say: (state) => hitLine(state, game), lists: [HIT_LINES], memories: ["hit"] },
  {
    name: "update",
    say: (state) => updateLine(state, game),
    lists: [UPDATE_NOTES, UPDATE_SUBJECT_NOTES],
    memories: ["updateNote", "updateLead"],
  },
  {
    name: "retire",
    say: (state) => retireLine(state, game),
    lists: [RETIRE_LINES],
    memories: ["retire"],
  },
  {
    name: "forum",
    say: (state) => forumLine(state),
    lists: [FORUM_LINES, FORUM_GAME_LINES],
    memories: ["forum"],
  },
  ...STAFF_IDS.map((id, at) => ({
    name: `hire ${id}`,
    say: (state: GameState, index: number) =>
      hireLine(state, id, titles[at] ?? id, index % 3 === 0 ? 10 : 1),
    lists: [HIRE_LINES[id]],
    memories: [`hire.${id}`, "hireLead", "hireManyLead"],
  })),
  {
    name: "quit",
    say: (state) => quitLine(state, longest(titles)),
    lists: [QUIT_LINES],
    memories: ["quit"],
  },
  {
    name: "fire",
    say: (state) => fireLine(state, longest(titles)),
    lists: [FIRE_LINES],
    memories: ["fire"],
  },
  {
    name: "crunch on",
    say: (state) => crunchLine(state, true),
    lists: [CRUNCH_ON_LINES],
    memories: ["crunchOn"],
  },
  {
    name: "crunch off",
    say: (state) => crunchLine(state, false),
    lists: [CRUNCH_OFF_LINES],
    memories: ["crunchOff"],
  },
  {
    name: "crunch on with machines",
    say: (state) => crunchLine(state, true, true),
    lists: [CRUNCH_MACHINES_ON_LINES],
    memories: ["crunchMachinesOn"],
  },
  {
    name: "crunch off with machines",
    say: (state) => crunchLine(state, false, true),
    lists: [CRUNCH_MACHINES_OFF_LINES],
    memories: ["crunchMachinesOff"],
  },
  {
    name: "unpaid",
    say: (state) => payrollLine(state, true),
    lists: [UNPAID_LINES],
    memories: ["unpaid"],
  },
  {
    name: "paid again",
    say: (state) => payrollLine(state, false),
    lists: [PAID_AGAIN_LINES],
    memories: ["paidAgain"],
  },
  {
    name: "batch",
    say: (state, index) => batchLine(state, 2 + (index % 40)),
    lists: [BATCH_LINES],
    memories: ["batch"],
  },
  {
    name: "batch of one",
    say: (state) => batchLine(state, 1),
    lists: [BATCH_ONE_LINES],
    memories: ["batchOne"],
  },
  {
    name: "ad",
    say: (state) => adLine(state, LONG_NAME),
    lists: [AD_LINES],
    memories: ["ad"],
    max: 140,
  },
  {
    name: "ad click",
    say: (state) => adClickLine(state),
    lists: [AD_CLICK_LINES],
    memories: ["adClick"],
  },
  {
    name: "bonus",
    say: (state, index) => bonusLine(state, 1 + (index % 30)),
    lists: [BONUS_LINES],
    memories: ["bonus"],
  },
  ...(
    [
      ["rare", CRATE_RARE_LINES],
      ["legendary", CRATE_LEGENDARY_LINES],
    ] as const
  ).map(([rarity, lines]) => ({
    name: `${rarity} crate`,
    say: (state: GameState) => {
      state.time += CRATE_RARE_LINE_GAP_SECONDS;
      return crateLine(state, longest(LOOT.map(({ name }) => name)), rarity) ?? "";
    },
    lists: [lines],
    memories: [`crate.${rarity}`],
  })),
  {
    name: "notification",
    say: (state) => notificationLine(state),
    lists: [NOTIFICATION_LINES],
    memories: ["notification"],
    max: 140,
  },
  {
    name: "idlers brought back",
    say: (state, index) => {
      state.time += IDLER_LINE_GAP_SECONDS;
      return idlerLine(state, false, 10 ** (index % 12)) ?? "";
    },
    lists: [REENGAGE_LINES],
    memories: ["reengage"],
  },
  {
    name: "idlers ended",
    say: (state, index) => {
      state.time += IDLER_LINE_GAP_SECONDS;
      return idlerLine(state, true, 10 ** (index % 12)) ?? "";
    },
    lists: [CULL_LINES],
    memories: ["cull"],
  },
];

describe.each(KINDS)("the lines for $name", ({ say, lists, memories, max = LOG_LINE_MAX }) => {
  const state = studio(21);
  const said: string[] = [];
  // Each memory as it was after each line, to see what was said when.
  const picked: number[][] = memories.map(() => []);
  for (let index = 0; index < 400; index++) {
    said.push(say(state, index));
    memories.forEach((memory, at) => {
      const newest = state.text.recent[memory]?.at(-1);
      if (newest !== undefined) {
        picked[at]?.push(newest);
      }
    });
  }

  it("reads right and fits on a line", () => {
    expect(said.flatMap(problemsIn)).toEqual([]);
    expect(said.filter((line) => !endsWell(line))).toEqual([]);
    expect(said.filter((line) => line.length > max)).toEqual([]);
  });

  it("has many lines, and uses all of them", () => {
    const lines = lists.flat();
    // The lists that are small on purpose are the ones the player sees a few times in a game.
    expect(lines.length).toBeGreaterThanOrEqual(6);
    expect(new Set(lines).size).toBe(lines.length);
    expect(new Set(said).size).toBeGreaterThanOrEqual(Math.min(lines.length, 30) * 0.9);
  });

  it("does not say a line again within its last 10 uses", () => {
    // A list of fewer than 14 lines can't wait that long, and waits for most of its length.
    const window = Math.min(10, Math.floor((lists[0]?.length ?? 0) * 0.6));
    const first = picked[0] ?? [];
    // Only the steps where this memory moved on are uses.
    const uses = first.filter((hash, index) => index === 0 || hash !== first[index - 1]);
    expect(uses.length).toBeGreaterThan(40);
    uses.forEach((hash, index) => {
      expect(uses.slice(Math.max(0, index - window), index)).not.toContain(hash);
    });
  });
});

describe("log lines", () => {
  it("says what a game is about, and that it is a sequel, only when that is true", () => {
    const state = studio(22);
    const plain = { name: "Overtime", updates: 1 };
    expect(subjectOf(plain.name)).toBeUndefined();
    const lines = Array.from({ length: 300 }, (_, index) =>
      index % 2 === 0 ? shipLine(state, plain) : updateLine(state, plain),
    );
    expect(lines.flatMap(problemsIn)).toEqual([]);
    expect(lines.filter((line) => /puddle/i.test(line))).toEqual([]);
    const sequel = Array.from({ length: 300 }, () => shipLine(state, game));
    // The special lists are short, and each of their lines waits for the whole pool to come back.
    expect(sequel.filter((line) => line.includes("puddles")).length).toBeGreaterThan(20);
    expect(
      sequel.filter((line) => SHIP_SEQUEL_LINES.some((each) => line.endsWith(each.slice(-20))))
        .length,
    ).toBeGreaterThan(25);
  });

  it("says every line once before one comes back", () => {
    // Short memories used to bring lines back while others in the list were never used.
    const state = studio(24);
    const quits = Array.from({ length: QUIT_LINES.length }, () => quitLine(state, "programmer"));
    const endings = quits.map((line) => line.slice(-18));
    const known = new Set(QUIT_LINES.map((line) => fill(line, { title: "programmer" }).slice(-18)));
    expect(new Set(endings)).toEqual(known);
    const crunches = CRUNCH_ON_LINES.map(() => crunchLine(state, true));
    expect(new Set(crunches).size).toBe(CRUNCH_ON_LINES.length);
  });

  it("gives an update a lead and a note, with the number of the update", () => {
    const state = studio(23);
    const lines = Array.from({ length: 400 }, () =>
      updateLine(state, { name: "Tea Inc.", updates: 4 }),
    );
    expect(lines.flatMap(problemsIn)).toEqual([]);
    expect(lines.some((line) => line.includes("version 1.4"))).toBe(true);
    expect(new Set(lines).size).toBeGreaterThan(300);
    expect(
      UPDATE_LEADS.length * (UPDATE_NOTES.length + UPDATE_SUBJECT_NOTES.length),
    ).toBeGreaterThan(900);
  });

  it("names the person and the job in a hire, and says how many more came", () => {
    const state = studio(24);
    const one = hireLine(state, "programmer", "programmer", 1);
    expect(HIRE_LEADS.some((lead) => one.includes(lead.split("{")[0] ?? ""))).toBe(true);
    for (let index = 0; index < 50; index++) {
      expect(hireLine(state, "programmer", "programmer", 3)).toContain("2 more");
    }
    expect(HIRE_MANY_LEADS.filter((lead) => !lead.includes("{count} more"))).toEqual([]);
  });

  it("does not fill the log with lines about idle processes", () => {
    const state = studio(25);
    expect(idlerLine(state, true, 12)).toBeDefined();
    expect(idlerLine(state, true, 12)).toBeUndefined();
    expect(idlerLine(state, false, 12)).toBeUndefined();
    state.time += IDLER_LINE_GAP_SECONDS;
    expect(idlerLine(state, false, 3_100_000)).toContain("3.1 million");
  });

  it("keeps game names short enough for the longest line", () => {
    expect(LONG_NAME.length).toBe(GAME_NAME_MAX);
  });

  it("says nothing about junk in a crate, and not much about a rare drop", () => {
    const state = studio(26);
    expect(crateLine(state, "A spoon", "common")).toBeUndefined();
    expect(crateLine(state, "A hat", "rare")).toContain("A hat");
    expect(crateLine(state, "A hat", "rare")).toBeUndefined();
    // A legendary drop is news every time, and does not use up the turn of a rare one.
    expect(crateLine(state, "A crown", "legendary")).toContain("A crown");
    expect(crateLine(state, "A crown", "legendary")).toContain("A crown");
    state.time += CRATE_RARE_LINE_GAP_SECONDS;
    expect(crateLine(state, "A hat", "rare")).toContain("A hat");
    expect(state.rng).toBe(studio(26).rng);
  });

  it("asks the question of each event in several ways, and each one fits on a line", () => {
    const state = studio(27);
    for (const event of EVENTS) {
      const texts = [event.text, ...event.texts];
      expect(texts.length).toBeGreaterThanOrEqual(3);
      expect(new Set(texts).size).toBe(texts.length);
      expect(texts.flatMap(problemsIn)).toEqual([]);
      expect(texts.filter((text) => !endsWell(text))).toEqual([]);
      expect(texts.filter((text) => eventLine(event, text).length > LOG_LINE_MAX)).toEqual([]);
      // The first ones are older than the limit. The others are short enough to have the title.
      expect(
        event.texts.filter((text) => eventLine(event, text) !== `${event.title}. ${text}`),
      ).toEqual([]);
      // All of them come up before one comes back.
      const said = Array.from({ length: texts.length * 3 }, () => eventText(state, event));
      said.forEach((text, index) => {
        expect(said.slice(Math.max(0, index - texts.length + 1), index)).not.toContain(text);
      });
    }
    expect(state.rng).toBe(studio(27).rng);
  });

  it("says what came of each choice in several ways", () => {
    const state = studio(28);
    for (const choice of EVENTS.flatMap(({ choices }) => choices)) {
      const logs = [choice.log, ...choice.logs];
      expect(logs.length).toBeGreaterThanOrEqual(3);
      expect(logs.flatMap(problemsIn)).toEqual([]);
      expect(logs.filter((line) => !endsWell(line) || line.length > LOG_LINE_MAX)).toEqual([]);
      const said = Array.from({ length: logs.length }, () => choiceLine(state, choice));
      expect(new Set(said).size).toBe(logs.length);
    }
    const all = EVENTS.flatMap(({ choices }) => choices.flatMap(({ log, logs }) => [log, ...logs]));
    expect(new Set(all).size).toBe(all.length);
    expect(state.rng).toBe(studio(28).rng);
  });

  it("lets the people of each job go in several ways, and says how many", () => {
    const state = studio(29);
    for (const { id, log, logs } of LAYOFFS) {
      const lines = [log, ...logs];
      expect(lines.length).toBeGreaterThanOrEqual(3);
      expect(lines.filter((line) => !line.includes("{count}"))).toEqual([]);
      const said = Array.from({ length: lines.length }, () => layoffLine(state, id, 1234));
      expect(new Set(said).size).toBe(lines.length);
      expect(said.flatMap(problemsIn)).toEqual([]);
      expect(said.filter((line) => !line.includes("1,234"))).toEqual([]);
      expect(said.filter((line) => !endsWell(line) || line.length > LOG_LINE_MAX)).toEqual([]);
    }
  });

  it("fits every line of a rival on a line of the log, with the longest names", () => {
    const words = {
      rival: `${longest(RIVAL_FIRSTS)} ${longest(RIVAL_LASTS)}`,
      boss: `${longest(FIRST_NAMES)} ${longest(LAST_NAMES)}`,
      game: LONG_NAME,
    };
    const lines = Object.values(RIVAL_STYLES).flatMap(({ lines: own }) => [
      own.arrive,
      own.bought,
      own.folded,
      ...own.hit,
      ...own.cloned,
      ...own.chat,
    ]);
    expect(lines.filter((line) => fill(line, words).length > LOG_LINE_MAX)).toEqual([]);
  });

  it("says it another way each time the same thing is bought in the gem shop", () => {
    const state = createInitialState(1);
    for (const item of GEM_ITEMS) {
      const said = [1, 2, 3, 4].map(() => gemLine(state, item));
      expect(new Set(said).size).toBe(4);
      const lines = [item.log, ...item.logs];
      expect(lines.filter((line) => line.length > LOG_LINE_MAX || !endsWell(line))).toEqual([]);
      expect(lines.flatMap(problemsIn)).toEqual([]);
    }
  });
});
