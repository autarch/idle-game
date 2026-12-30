import { recordMilestones } from "../milestones";
import type { System } from "./types";

export const milestonesSystem: System = {
  id: "milestones",
  run: recordMilestones,
};
