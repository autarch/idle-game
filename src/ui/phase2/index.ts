import { reached } from "../../sim/milestones";
import { automationUnlocked } from "../../sim/platform";
import { factoryRuns } from "../../sim/rates";
import { AUTOMATION_IDS, hasFlag } from "../../sim/state";
import { AchievementsPanel } from "../phase1/AchievementsPanel";
import { CrunchPanel } from "../phase1/CrunchPanel";
import { DailyBonusPanel } from "../phase1/DailyBonusPanel";
import { GreedPanel } from "../phase1/GreedPanel";
import { LootPanel } from "../phase1/LootPanel";
import { ResearchPanel } from "../phase1/ResearchPanel";
import { ReviewsPanel } from "../phase1/ReviewsPanel";
import { StaffPanel } from "../phase1/StaffPanel";
import { HandTools, StudioPanel } from "../phase1/StudioPanel";
import { LogPanel } from "../shared/LogPanel";
import { SavePanel } from "../shared/SavePanel";
import type { PanelDef } from "../types";
import { AllocationPanel } from "./AllocationPanel";
import { AttentionPanel } from "./AttentionPanel";
import { AutomationPanel } from "./AutomationPanel";
import { BoostsPanel } from "./BoostsPanel";
import { GemShopPanel } from "./GemShopPanel";
import { MachinePanel } from "./MachinePanel";
import { PortfolioPanel } from "./PortfolioPanel";
import { RivalsPanel } from "./RivalsPanel";
import { ShiftPanel } from "./ShiftPanel";
import { StatisticsPanel } from "./StatisticsPanel";

// The whole page of phase 2, and not only what is new, since most of the old panels move. The sides
// hold what the player needs all the time. The middle holds the rest, on one long page at first and
// in tabs later.
export const phase2Panels: readonly PanelDef[] = [
  {
    id: "studio",
    area: "actions",
    visibleWhen: (state) => !factoryRuns(state),
    Component: StudioPanel,
  },
  {
    id: "handTools",
    area: "actions",
    visibleWhen: factoryRuns,
    Component: HandTools,
  },
  {
    id: "greed",
    area: "actions",
    visibleWhen: (state) => reached(state, "greedRevealed"),
    Component: GreedPanel,
  },
  {
    id: "dailyBonus",
    area: "actions",
    visibleWhen: (state) => hasFlag(state, "dailyBonus"),
    Component: DailyBonusPanel,
  },
  {
    id: "loot",
    area: "actions",
    visibleWhen: (state) => hasFlag(state, "lootBoxes"),
    Component: LootPanel,
  },
  {
    id: "boosts",
    area: "actions",
    visibleWhen: () => true,
    Component: BoostsPanel,
  },
  {
    id: "attention",
    area: "always",
    visibleWhen: (state) => reached(state, "attentionRevealed"),
    Component: AttentionPanel,
  },
  {
    id: "shift",
    area: "games",
    tab: "portfolio",
    visibleWhen: (state) => !factoryRuns(state),
    Component: ShiftPanel,
  },
  {
    id: "portfolio",
    area: "games",
    tab: "portfolio",
    visibleWhen: () => true,
    Component: PortfolioPanel,
  },
  {
    id: "allocation",
    area: "games",
    tab: "machine",
    since: "slidersRevealed",
    visibleWhen: (state) => factoryRuns(state) && reached(state, "slidersRevealed"),
    Component: AllocationPanel,
  },
  {
    id: "machine",
    area: "games",
    tab: "machine",
    since: "computeRevealed",
    visibleWhen: (state) => reached(state, "computeRevealed"),
    Component: MachinePanel,
  },
  {
    id: "automation",
    area: "games",
    tab: "machine",
    since: "autoGreedOn",
    visibleWhen: (state) => AUTOMATION_IDS.some((id) => automationUnlocked(state, id)),
    Component: AutomationPanel,
  },
  {
    id: "staff",
    area: "games",
    tab: "staff",
    since: "layoffsRevealed",
    visibleWhen: (state) => reached(state, "coderRevealed"),
    Component: StaffPanel,
  },
  {
    id: "crunch",
    area: "games",
    tab: "staff",
    visibleWhen: (state) => reached(state, "crunchRevealed"),
    Component: CrunchPanel,
  },
  {
    id: "rivals",
    area: "games",
    tab: "market",
    since: "rivalsRevealed",
    visibleWhen: (state) => reached(state, "rivalsRevealed"),
    Component: RivalsPanel,
  },
  {
    id: "gemShop",
    area: "games",
    tab: "market",
    since: "gemShopOn",
    visibleWhen: (state) => hasFlag(state, "gemShop"),
    Component: GemShopPanel,
  },
  {
    id: "statistics",
    area: "games",
    tab: "numbers",
    since: "statisticsOn",
    visibleWhen: (state) => hasFlag(state, "statistics"),
    Component: StatisticsPanel,
  },
  {
    id: "achievements",
    area: "games",
    tab: "numbers",
    visibleWhen: (state) => hasFlag(state, "achievements"),
    Component: AchievementsPanel,
  },
  // Last, since there is no end to them.
  {
    id: "reviews",
    area: "games",
    tab: "numbers",
    visibleWhen: (state) => reached(state, "firstReview"),
    Component: ReviewsPanel,
  },
  {
    id: "research",
    area: "build",
    visibleWhen: (state) => reached(state, "researchRevealed"),
    Component: ResearchPanel,
  },
  { id: "log", area: "build", visibleWhen: () => true, Component: LogPanel },
  {
    id: "save",
    area: "footer",
    // Later it is in the settings menu.
    visibleWhen: (state) => !hasFlag(state, "settings"),
    Component: SavePanel,
  },
];
