import { reached } from "../../sim/milestones";
import { hasFlag } from "../../sim/state";
import type { PanelDef } from "../types";
import { AchievementsPanel } from "./AchievementsPanel";
import { CrunchPanel } from "./CrunchPanel";
import { DailyBonusPanel } from "./DailyBonusPanel";
import { GamesPanel } from "./GamesPanel";
import { GreedPanel } from "./GreedPanel";
import { LootPanel } from "./LootPanel";
import { ResearchPanel } from "./ResearchPanel";
import { ReviewsPanel } from "./ReviewsPanel";
import { StaffPanel } from "./StaffPanel";
import { StudioPanel } from "./StudioPanel";

// Within an area these are in the order they show up, so that a new one pushes nothing down.
export const phase1Panels: readonly PanelDef[] = [
  { id: "studio", area: "actions", visibleWhen: () => true, Component: StudioPanel },
  {
    id: "greed",
    area: "actions",
    visibleWhen: (state) => reached(state, "greedRevealed"),
    Component: GreedPanel,
  },
  {
    id: "crunch",
    area: "actions",
    visibleWhen: (state) => reached(state, "crunchRevealed"),
    Component: CrunchPanel,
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
    id: "achievements",
    area: "actions",
    visibleWhen: (state) => hasFlag(state, "achievements"),
    Component: AchievementsPanel,
  },
  {
    id: "games",
    area: "games",
    visibleWhen: (state) => reached(state, "firstGame"),
    Component: GamesPanel,
  },
  {
    id: "staff",
    area: "build",
    visibleWhen: (state) => reached(state, "coderRevealed"),
    Component: StaffPanel,
  },
  {
    id: "research",
    area: "build",
    visibleWhen: (state) => reached(state, "researchRevealed"),
    Component: ResearchPanel,
  },
  {
    id: "reviews",
    area: "feed",
    visibleWhen: (state) => reached(state, "firstReview"),
    Component: ReviewsPanel,
  },
];
