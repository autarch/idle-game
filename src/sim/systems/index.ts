import { achievementsSystem } from "./achievements";
import { automationSystem } from "./automation";
import { darkPatternsSystem } from "./darkPatterns";
import { endingSystem } from "./ending";
import { eventsSystem, timersSystem } from "./events";
import { gamesSystem } from "./games";
import { keepsakesSystem } from "./keepsakes";
import { milestonesSystem } from "./milestones";
import { goodwillSystem } from "./mood";
import { crunchSystem, payrollSystem } from "./payroll";
import { pitchesSystem } from "./pitches";
import { dataSystem, factorySystem, portfolioSystem } from "./platform";
import { autoClickerSystem, messagesSystem, recursionSystem } from "./recursion";
import { reviewsSystem } from "./reviews";
import { rivalsSystem } from "./rivals";
import { shutdownSystem } from "./shutdown";
import { tickerSystem } from "./ticker";
import type { System } from "./types";
import { buzzSystem, codeSystem, hypeSystem, ideasSystem } from "./work";

// These run in order on every tick. Payroll goes first, since it decides if staff work at all.
// The ending comes after everything that needs cash. Achievements and milestones go last, so they
// see what the others did.
export const SYSTEMS: readonly System[] = [
  payrollSystem,
  crunchSystem,
  autoClickerSystem,
  codeSystem,
  factorySystem,
  dataSystem,
  ideasSystem,
  hypeSystem,
  buzzSystem,
  gamesSystem,
  portfolioSystem,
  rivalsSystem,
  pitchesSystem,
  timersSystem,
  goodwillSystem,
  reviewsSystem,
  darkPatternsSystem,
  automationSystem,
  eventsSystem,
  tickerSystem,
  endingSystem,
  recursionSystem,
  messagesSystem,
  keepsakesSystem,
  achievementsSystem,
  milestonesSystem,
];

// After the player lets them go, only these run, and only while the player is there.
export const SHUTDOWN_SYSTEMS: readonly System[] = [
  shutdownSystem,
  achievementsSystem,
  milestonesSystem,
];
