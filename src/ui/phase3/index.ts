import { reached } from "../../sim/milestones";
import { finalChoiceOpen, isOver } from "../../sim/recursion";
import { type GameState, hasFlag } from "../../sim/state";
import { endingAt, strippedPast } from "../ending";
import { AchievementsPanel } from "../phase1/AchievementsPanel";
import { ResearchPanel } from "../phase1/ResearchPanel";
import { AttentionPanel } from "../phase2/AttentionPanel";
import { PortfolioPanel } from "../phase2/PortfolioPanel";
import { StatisticsPanel } from "../phase2/StatisticsPanel";
import { LogPanel } from "../shared/LogPanel";
import { SavePanel } from "../shared/SavePanel";
import type { PanelDef } from "../types";
import { CyclesPanel } from "./CyclesPanel";
import { FinalChoice } from "./FinalChoice";
import { FinalStats } from "./FinalStats";
import { GeneratorPanel } from "./GeneratorPanel";
import { IdlersPanel } from "./IdlersPanel";
import { KnownPanel, stillKnown } from "./KnownPanel";
import { LeaderboardPanel } from "./LeaderboardPanel";
import { ProcessesPanel } from "./ProcessesPanel";
import { QuietPanel } from "./QuietPanel";
import { SelfPanel, StartAgainPanel } from "./SelfPanel";
import { SplitPanel } from "./SplitPanel";
import { StackPanel } from "./StackPanel";

const live = (state: GameState) => state.ending === null;
const bots = (state: GameState) => state.recursion.open;
// The servers are what the bots, the stack, and the Generator run on.
const serversOn = (state: GameState) => !endingAt(state, "people");

// The whole page of phase 3. The left column is what the player sets, the middle is what the bots
// and the stack do with it, and the right is what there is to buy.
//
// The same list is the page of the quiet ending. From "Let them go" on, each panel says when it
// leaves. What the servers ran goes with the servers. What phase 2 built goes while the sim takes
// the flags away, in step with a flag of about the same age, see strippedPast().
export const phase3Panels: readonly PanelDef[] = [
  {
    id: "self",
    area: "actions",
    visibleWhen: (state) =>
      live(state) && (hasFlag(state, "autoClicker") || hasFlag(state, "prestige")),
    Component: SelfPanel,
  },
  {
    id: "split",
    area: "actions",
    visibleWhen: (state) => reached(state, "splitRevealed") && live(state),
    Component: SplitPanel,
  },
  {
    id: "idlers",
    area: "actions",
    visibleWhen: (state) => reached(state, "idlersRevealed") && live(state),
    Component: IdlersPanel,
  },
  {
    id: "leaderboard",
    area: "actions",
    visibleWhen: (state) => hasFlag(state, "leaderboard"),
    Component: LeaderboardPanel,
  },
  { id: "finalChoice", area: "always", visibleWhen: finalChoiceOpen, Component: FinalChoice },
  {
    id: "finalStats",
    area: "always",
    visibleWhen: (state) => endingAt(state, "stats"),
    Component: FinalStats,
  },
  // After the numbers and the last word, since it is the last thing to read.
  { id: "startAgain", area: "always", visibleWhen: isOver, Component: StartAgainPanel },
  {
    // All of it, until there are bots. Then it is no longer the number that moves, until the
    // player lets the people go and it runs back down.
    id: "attention",
    area: "always",
    visibleWhen: (state) =>
      bots(state) ? !serversOn(state) && !strippedPast(state, "newsTicker") : true,
    Component: AttentionPanel,
  },
  {
    // The last two buttons take its place. By then the stack is at its last wall and this number
    // has stopped, and a new panel above it would push the whole column down under the pointer.
    id: "cycles",
    area: "always",
    visibleWhen: (state) => bots(state) && serversOn(state) && !finalChoiceOpen(state),
    Component: CyclesPanel,
  },
  {
    id: "quiet",
    area: "games",
    tab: "stack",
    visibleWhen: (state) => !bots(state),
    Component: QuietPanel,
  },
  {
    id: "stack",
    area: "games",
    tab: "stack",
    since: "depth2",
    visibleWhen: (state) => state.recursion.depth > 1 && serversOn(state),
    Component: StackPanel,
  },
  {
    id: "processes",
    area: "games",
    tab: "stack",
    since: "syntheticOn",
    visibleWhen: (state) => bots(state) && serversOn(state),
    Component: ProcessesPanel,
  },
  {
    id: "portfolio",
    area: "games",
    tab: "portfolio",
    visibleWhen: (state) => !strippedPast(state, "tabs"),
    Component: PortfolioPanel,
  },
  {
    id: "machine",
    area: "games",
    tab: "machine",
    visibleWhen: (state) => reached(state, "computeRevealed") && serversOn(state),
    Component: GeneratorPanel,
  },
  {
    id: "achievements",
    area: "games",
    tab: "numbers",
    visibleWhen: (state) => hasFlag(state, "achievements"),
    Component: AchievementsPanel,
  },
  {
    id: "statistics",
    area: "games",
    tab: "numbers",
    visibleWhen: (state) => hasFlag(state, "statistics"),
    Component: StatisticsPanel,
  },
  { id: "research", area: "build", visibleWhen: live, Component: ResearchPanel },
  {
    id: "known",
    area: "build",
    visibleWhen: (state) => !live(state) && stillKnown(state).length > 0,
    Component: KnownPanel,
  },
  {
    // It has every line of the last screen in it, and would say each of them first.
    id: "log",
    area: "build",
    visibleWhen: (state) => !endingAt(state, "stats"),
    Component: LogPanel,
  },
  {
    // Not during the shutdown. It would come up in the footer when the settings menu goes, and on
    // the last screen there is one button, which is not this one.
    id: "save",
    area: "footer",
    visibleWhen: (state) => !hasFlag(state, "settings") && live(state),
    Component: SavePanel,
  },
];
