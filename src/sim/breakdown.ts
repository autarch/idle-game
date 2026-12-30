import {
  BUGS_ROOM_TEXT,
  FACTOR_LABELS,
  type FactorLabel,
  GOODWILL_DIGITS,
  PLUS_SHOWN_FROM,
  PLUS_SHOWN_SHARE,
  TIMES_SHOWN_FROM,
  TOP_LINE_TEXT,
  type TopLineId,
  WARY_SHOWN_BELOW,
} from "./content/topLine";
import { type Derived, derive } from "./derived";
import {
  computeRate,
  dataParts,
  dataRate,
  hardwareParts,
  quietData,
  rebuildParts,
} from "./platform";
import {
  autoClickLines,
  bugParts,
  bugRate,
  cashParts,
  codeParts,
  goodwillParts,
  goodwillTarget,
  hypeParts,
  ideaParts,
  salaryRate,
  storeRate,
  totalPlayers,
} from "./rates";
import {
  charterMult,
  cyclesPerProcess,
  depthMult,
  engagementRate,
  fun,
  skillMult,
  splitShare,
  waryMult,
} from "./recursion";
import { type GameState, hasFlag, reached } from "./state";
import { autoUpdateShare } from "./updates";

// What the numbers at the top of the screen are made of, for the tooltips. Every list here is built
// from the same parts that the rate itself is computed from (codeParts and codeRate, and so on), so
// the tooltip can't tell the player one thing while the game does another. A test plays a whole
// game and checks that each list works out to the real rate, and that the number really moves at
// that rate. For code that is codeKeptRate() in updates.ts: the lines that reach the pile, after
// automatic updates took their share. For compute it is computeKeptRate() in recursion.ts.

export interface Factor {
  // Stable, for the UI to style or to key on.
  id: FactorLabel;
  // For the player.
  label: string;
  value: number;
  // How this one joins the ones before it. "add" adds it to the total so far, and "times"
  // multiplies the total so far by it.
  op: "add" | "times";
}

export interface TopLine {
  id: TopLineId;
  name: string;
  about: string;
  // What the factors work out to, with the ones that are too small to see. For most numbers that is
  // the change per second.
  rate: number;
  // "level" is for goodwill: the factors work out to the level that it is heading for.
  unit: "perSecond" | "level";
  // In order. Start at 0 and take them one at a time. Factors that the player would read as
  // "x1.00" or "+0.00" are left out.
  factors: Factor[];
}

const plus = (id: FactorLabel, value: number): Factor => ({
  id,
  label: FACTOR_LABELS[id],
  value,
  op: "add",
});

const times = (id: FactorLabel, value: number): Factor => ({
  id,
  label: FACTOR_LABELS[id],
  value,
  op: "times",
});

// What a list of factors works out to.
export function combine(factors: readonly Factor[]): number {
  return factors.reduce(
    (total, { op, value }) => (op === "add" ? total + value : total * value),
    0,
  );
}

function codeFactors(state: GameState, derived: Derived): Factor[] {
  const { scripts, staff, generator, research, crunch, boosts, studios } = codeParts(
    state,
    derived,
  );
  return [
    plus("scripts", scripts),
    plus("programmers", staff),
    plus("generator", generator),
    times("research", research),
    times("crunch", crunch),
    times("boosts", boosts),
    times("studios", studios),
    // The part of it that stays. Without this the list would add up to more than the pile grows
    // by, and the player would be left to wonder where the rest went.
    times("updates", 1 - autoUpdateShare(state, derived)),
    plus("autoClicks", autoClickLines(state, derived)),
  ];
}

function cashFactors(state: GameState, derived: Derived): Factor[] {
  const { base, research, greed, boosts, layoffs, economy } = cashParts(state, derived);
  return [
    plus("players", totalPlayers(state)),
    times("cashPerPlayer", base),
    times("research", research),
    times("greed", greed),
    times("boosts", boosts),
    times("layoffs", layoffs),
    times("economy", economy),
    plus("store", storeRate(state, derived)),
    plus("salaries", -salaryRate(state, derived)),
  ];
}

function ideaFactors(state: GameState, derived: Derived): Factor[] {
  const { you, crowd, regulars, designers, research, crunch, paid } = ideaParts(state, derived);
  return reached(state, "ideasRevealed")
    ? [
        plus("designers", designers),
        times("research", research),
        times("crunch", crunch),
        times("unpaid", paid),
        plus("you", you),
        plus("crowd", crowd),
        plus("regulars", regulars),
      ]
    : [];
}

function hypeFactors(state: GameState, derived: Derived): Factor[] {
  const { scripts, marketers, posts, research, fade } = hypeParts(state, derived);
  return [
    plus("marketers", scripts + marketers),
    plus("posts", posts),
    times("research", research),
    plus("fade", fade),
  ];
}

function bugFactors(state: GameState, derived: Derived): Factor[] {
  const { written, research, crunch, machine, testers, slider, retired } = bugParts(state, derived);
  return [
    plus("written", written),
    times("research", research),
    times("crunch", crunch),
    times("machine", machine),
    plus("testers", -testers),
    plus("bugSlider", -slider),
    plus("retired", -retired),
  ];
}

// Rounds the running total after each step and not each step by itself. The player adds up what they
// read, and this way they always get the number at the bottom.
function inTenths(factors: readonly Factor[]): Factor[] {
  const round = (value: number) => Number(value.toFixed(GOODWILL_DIGITS));
  let total = 0;
  return factors.map((factor) => {
    const before = round(total);
    total += factor.value;
    return { ...factor, value: round(round(total) - before) };
  });
}

function goodwillFactors(state: GameState, derived: Derived): Factor[] {
  const { base, stars, greed, research, grudge } = goodwillParts(state, derived);
  const sum = base + stars + greed + research + grudge;
  return inTenths([
    plus("base", base),
    plus("stars", stars),
    plus("greed", greed),
    plus("research", research),
    plus("grudge", grudge),
    plus("limit", goodwillTarget(state, derived) - sum),
  ]);
}

function dataFactors(state: GameState, derived: Derived): Factor[] {
  const rate = dataRate(state, derived);
  if (rate === 0) {
    // Nobody is counting yet, or there is nobody left to count.
    return [];
  }
  if (rate === quietData(state)) {
    // In phase 3 there is a trickle of data whatever the players do.
    return [plus("watching", rate)];
  }
  const { players, research, layoffs, trend } = dataParts(state, derived);
  return [
    plus("players", players),
    times("research", research),
    times("layoffs", layoffs),
    times("trend", trend),
  ];
}

function computeFactors(state: GameState, derived: Derived): Factor[] {
  if (!state.recursion.open) {
    const { machines, research, layoffs, boosts } = hardwareParts(state, derived);
    return [
      plus("hardware", machines),
      times("research", research),
      times("layoffs", layoffs),
      times("boosts", boosts),
    ];
  }
  if (computeRate(state, derived) === 0) {
    return [];
  }
  const { counted, rebuilt, places } = rebuildParts(state, derived);
  return [
    plus("hardware", counted),
    times("rebuilt", rebuilt / counted),
    times("places", places),
    // The rest runs games and processes, and never gets to the pile.
    times("bank", splitShare(state, "build")),
  ];
}

function cycleFactors(state: GameState, derived: Derived): Factor[] {
  if (engagementRate(state, derived) === 0) {
    return [];
  }
  const wary = waryMult(state.recursion.wary);
  const charter = charterMult(state);
  const known = fun(state) * skillMult(state) * depthMult(state.recursion.depth) * wary * charter;
  // Wariness fades for a long time. Once it is too small to show as a number, it is part of how
  // well they play, which is what it is. A line that says "times 1.00" explains nothing.
  const shown = wary <= WARY_SHOWN_BELOW;
  return [
    plus("processes", state.recursion.processes),
    times("fun", fun(state)),
    times("skill", skillMult(state) * (shown ? 1 : wary)),
    times("wary", shown ? wary : 1),
    times("depth", depthMult(state.recursion.depth)),
    times("charter", charter),
    // What is left of a process's worth is what research added to it.
    times("research", known > 0 ? cyclesPerProcess(state, derived) / known : 1),
  ];
}

const FACTORS: Readonly<Record<TopLineId, (state: GameState, derived: Derived) => Factor[]>> = {
  code: codeFactors,
  cash: cashFactors,
  ideas: ideaFactors,
  hype: hypeFactors,
  bugs: bugFactors,
  goodwill: goodwillFactors,
  data: dataFactors,
  compute: computeFactors,
  cycles: cycleFactors,
};

// A factor that changes nothing only makes the list longer. That is adding next to 0, multiplying
// by nearly 1, and multiplying a total that is still 0.
function thatMatter(factors: readonly Factor[]): Factor[] {
  let total = 0;
  const steps = factors.map((factor) => {
    const before = total;
    total = factor.op === "add" ? total + factor.value : total * factor.value;
    return { factor, before, after: total };
  });
  const most = Math.max(0, ...steps.map(({ after }) => Math.abs(after)));
  return steps
    .filter(({ factor: { op, value }, before }) =>
      op === "add"
        ? Math.abs(value) >= Math.min(PLUS_SHOWN_FROM, most * PLUS_SHOWN_SHARE) && value !== 0
        : Math.abs(value - 1) >= TIMES_SHOWN_FROM && before !== 0,
    )
    .map(({ factor }) => factor);
}

// The short text for a number. Every player can see this, with the research or without.
export function topLineAbout(state: GameState, id: TopLineId, derived = derive(state)): string {
  const { about, later = {} } = TOP_LINE_TEXT[id];
  const text =
    (state.phase >= 3 ? (later[3] ?? later[2]) : state.phase === 2 ? later[2] : undefined) ?? about;
  // A rate below 0 next to a pile that does not move needs a word.
  const room = id === "bugs" && state.resources.bugs <= 0 && bugRate(state, derived) < 0;
  return room ? `${text} ${BUGS_ROOM_TEXT}` : text;
}

// Everything about one number, whether the player has the research or not. Tests and the bot use
// this. The UI should use topLine.
export function breakdown(state: GameState, id: TopLineId, derived = derive(state)): TopLine {
  const factors = FACTORS[id](state, derived);
  return {
    id,
    name: TOP_LINE_TEXT[id].name,
    about: topLineAbout(state, id, derived),
    rate: combine(factors),
    unit: id === "goodwill" ? "level" : "perSecond",
    factors: thatMatter(factors),
  };
}

// What the tooltip of a number shows, or nothing for a player who has not researched tooltips.
export function topLine(
  state: GameState,
  id: TopLineId,
  derived = derive(state),
): TopLine | undefined {
  return hasFlag(state, "tooltips") ? breakdown(state, id, derived) : undefined;
}
