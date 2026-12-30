import { gamesShippedTotal, updatesShippedTotal } from "../platform";
import type { GameState } from "../state";
import { ownedCount, staffCount } from "../state";
import { SHIPPED_ACHIEVEMENT, SHIPPED_TWICE_ACHIEVEMENT } from "./endings";
import { ATTENTION_FULL } from "./factory";
import { DARK_PATTERN_IDS, PLATFORM_DARK_PATTERN_IDS } from "./ids";
import { EXPANSION_IDS, FINAL_DEPTH, OVERHEAD_IDS, PRESTIGE_ID } from "./recursion";

export interface AchievementDef {
  // Saves store this, so never rename one.
  id: string;
  name: string;
  description: string;
  when: (state: GameState) => boolean;
}

// These are tracked from the start, and shown once the player has the achievements flag.
export const ACHIEVEMENTS: readonly AchievementDef[] = [
  {
    id: "helloWorld",
    name: "Hello, world",
    description: "Ship a game. The world did not say hello back.",
    when: (state) => state.stats.gamesShipped >= 1,
  },
  {
    id: "wristStrain",
    name: "Wrist strain",
    description: "Write code by hand 1,000 times.",
    when: (state) => state.stats.clicks >= 1000,
  },
  {
    id: "smallTown",
    name: "Small town",
    description: "Have 1,000 players at once. They need a mayor.",
    when: (state) => state.stats.peakPlayers >= 1000,
  },
  {
    id: "smallCity",
    name: "Small city",
    description: "Have 40,000 players at once. They have formed a council.",
    when: (state) => state.stats.peakPlayers >= 40_000,
  },
  {
    id: "shovelware",
    name: "Shovelware",
    description: "Ship 25 games. Name three.",
    // The factory's games count too, for a studio that left the garage with fewer.
    when: (state) => gamesShippedTotal(state) >= 25,
  },
  {
    id: "hitFactory",
    name: "I meant to do that",
    description: "Have a hit.",
    when: (state) => state.stats.hits >= 1,
  },
  {
    id: "fiveStars",
    name: "Your mother found the site",
    description: "Get a 5 star review.",
    when: (state) => state.stats.fiveStarReviews >= 1,
  },
  {
    id: "oneStar",
    name: "Constructive feedback",
    description: "Get ten 1 star reviews.",
    when: (state) => state.stats.oneStarReviews >= 10,
  },
  {
    id: "exterminator",
    name: "It was a feature",
    description: "Fix 50 bugs by hand.",
    when: (state) => state.stats.bugsFixed >= 50,
  },
  {
    id: "infestation",
    name: "Infestation",
    description: "Have 500 bugs at once. Some of them have bugs.",
    when: (state) => state.resources.bugs >= 500,
  },
  {
    id: "openPlan",
    name: "Open plan",
    description: "Have 20 staff. Nobody can hear themselves think.",
    when: (state) => staffCount(state) >= 20,
  },
  {
    id: "goatFarm",
    name: "The goats are doing well",
    description: "Lose 5 staff to crunch.",
    when: (state) => state.stats.staffQuit >= 5,
  },
  {
    id: "volunteers",
    name: "We are a family here",
    description: "Run out of money for salaries.",
    when: (state) => state.stats.unpaidSeconds > 0,
  },
  {
    id: "patched",
    name: "Living game",
    description: "Update your games 10 times.",
    // Live ops are updates too. Without them this could not be earned after the garage.
    when: (state) => updatesShippedTotal(state) >= 10,
  },
  {
    id: "millionaire",
    name: "Garage with a view",
    description: "Earn $500,000 in total. Round up.",
    when: (state) => state.stats.cashEarned >= 500_000,
  },
  {
    id: "allTheTricks",
    name: "It is what the market wants",
    description: "Research every dark pattern.",
    when: (state) =>
      [...DARK_PATTERN_IDS, ...PLATFORM_DARK_PATTERN_IDS].every((id) => ownedCount(state, id) > 0),
  },
  {
    id: "sleepAtNight",
    name: "Sleeps at night",
    description: "Take the fair play pledge.",
    when: (state) => state.flags.fairPlay === true,
  },
  {
    id: "maximumGreed",
    name: "What does this do",
    description: "Turn greed all the way up.",
    when: (state) => state.stats.mostGreed >= 100,
  },
  {
    id: "beloved",
    name: "Beloved",
    description: "Get goodwill to 85. Someone knitted you something.",
    when: (state) => state.stats.highestGoodwill >= 85,
  },
  {
    id: "factoryFloor",
    name: "Economies of scale",
    description: "Ship 1,000 games. Name three.",
    when: (state) => gamesShippedTotal(state) >= 1000,
  },
  {
    id: "tenThousandGames",
    name: "Who is counting",
    description: "Ship 100,000 games. The Generator is counting.",
    when: (state) => gamesShippedTotal(state) >= 100_000,
  },
  {
    id: "trendy",
    name: "What the kids like",
    description: "Get 1,000,000 players. Some of them are kids.",
    when: (state) => state.stats.peakPlayers >= 1_000_000,
  },
  {
    id: "originalWork",
    name: "Inspired by",
    description: "Clone three hits.",
    when: (state) => state.stats.hitsCloned >= 3,
  },
  {
    id: "nothingCopied",
    name: "Own ideas only",
    description: "Reach 10% of all attention without cloning a hit.",
    // The meter on the screen is full at ATTENTION_FULL, so 10% on it is a little less than a tenth.
    when: (state) =>
      state.stats.mostAttention >= 0.1 * ATTENTION_FULL && state.stats.hitsCloned === 0,
  },
  {
    id: "lastOneStanding",
    name: "Healthy competition",
    description: "Be the only studio left.",
    // Only while there is still a market. At the end of phase 2 every studio closes, and that is
    // not something the player did.
    when: (state) =>
      state.phase === 2 &&
      state.rivals.length > 0 &&
      state.rivals.every(({ status }) => status !== "open"),
  },
  {
    id: "landlord",
    name: "Thirty percent",
    description: "Earn $10,000,000 from your store. You did not make anything.",
    when: (state) => state.stats.storeEarned >= 10_000_000,
  },
  {
    id: "grilled",
    name: "Under oath",
    description: "Go to a hearing about loot boxes.",
    when: (state) => state.stats.hearings >= 1,
  },
  {
    id: "bombed",
    name: "Forty thousand opinions",
    description: "Get review bombed.",
    when: (state) => state.stats.reviewBombs >= 1,
  },
  {
    id: "frontPage",
    name: "Staff pick",
    description: "Get featured three times.",
    when: (state) => state.stats.timesFeatured >= 3,
  },
  {
    id: "noComment",
    name: "No comment",
    description: "Let three events pass without an answer.",
    when: (state) => state.stats.eventsIgnored >= 3,
  },
  {
    id: "goodDog",
    name: "Good dog",
    description: "Open 20 notifications from your own game.",
    when: (state) => state.stats.notificationsOpened >= 20,
  },
  {
    id: "bigSpender",
    name: "The dentist",
    description: "Buy 50 gems from yourself.",
    when: (state) => state.stats.gemsBought >= 50,
  },
  {
    id: "selfTaught",
    name: "Deep learner",
    description: "Do 10 training runs.",
    when: (state) => state.stats.trainingRuns >= 10,
  },
  {
    id: "emptyOffice",
    name: "Room to think",
    description: "Lay off a whole department.",
    when: (state) => state.stats.staffLaidOff > 0,
  },
  {
    id: "stillEmployed",
    name: "Head count",
    description: "Reach the end of cash with 20 people still on staff.",
    when: (state) => state.phase >= 3 && state.stats.staffAtEnd >= 20,
  },
  {
    id: "everyone",
    name: "Everyone",
    description: "Get all of the attention there is.",
    when: (state) => state.phase >= 3,
  },
  {
    id: "scrupulous",
    name: "Clean hands",
    description: "Get all of the attention there is with the fair play badge on.",
    when: (state) => state.phase >= 3 && state.flags.fairPlay === true,
  },
  {
    id: "imaginaryFriends",
    name: "Imaginary friends",
    description: "Start the first synthetic players.",
    when: (state) => state.recursion.open,
  },
  {
    id: "standingRoom",
    name: "Standing room only",
    description: "Run 100 billion processes at once. None of them need a chair.",
    when: (state) => state.stats.mostProcesses >= 100_000_000_000,
  },
  {
    id: "notBeingUsed",
    name: "It was not being used",
    description: "Take every place the Generator found for more compute.",
    when: (state) => EXPANSION_IDS.every((id) => ownedCount(state, id) > 0),
  },
  {
    id: "secondWind",
    name: "One more level",
    description: "Talk idle processes into playing again, 10 times.",
    when: (state) => state.stats.timesReengaged >= 10,
  },
  {
    id: "housekeeping",
    name: "Housekeeping",
    description: "End 100 billion idle processes. They were not doing anything.",
    when: (state) => state.stats.processesEnded >= 100_000_000_000,
  },
  {
    id: "smallerInside",
    name: "Smaller on the inside",
    description: "Open the first studio inside a game.",
    when: (state) => state.recursion.depth >= 2,
  },
  {
    id: "goodEnough",
    name: "Nobody inside checks",
    description: "Do all the research that makes a layer cheaper. Did you check?",
    when: (state) => OVERHEAD_IDS.every((id) => ownedCount(state, id) > 0),
  },
  {
    id: "allTheWayDown",
    name: "All the way down",
    description: "Reach depth 9. It is as far as you can see.",
    when: (state) => state.recursion.depth >= FINAL_DEPTH,
  },
  {
    id: "mail",
    name: "You have mail",
    description: "Get a message from below.",
    when: (state) => state.recursion.below >= 1,
  },
  {
    id: "readReceipt",
    name: "Read receipt",
    description: "Get a message from above. They know you read it.",
    when: (state) => state.recursion.above >= 1,
  },
  {
    id: "nobodyLeftBehind",
    name: "Nobody left behind",
    description: "Get to the last two buttons without ending one idle process.",
    when: (state) => state.recursion.choice && state.stats.timesCulled === 0,
  },
  {
    id: "byHand",
    name: "Every button, pressed",
    description: "Get to the last two buttons without inventing prestige.",
    // Not the flag, since the shutdown takes that away again.
    when: (state) => state.recursion.choice && ownedCount(state, PRESTIGE_ID) === 0,
  },
  {
    // Given by shipIt() in endings.ts, since the run it is earned in ends at that moment.
    id: SHIPPED_ACHIEVEMENT,
    name: "Gold master",
    description: "Ship it.",
    when: (state) => state.legacy.runs >= 1,
  },
  {
    id: SHIPPED_TWICE_ACHIEVEMENT,
    name: ": The Idle Game",
    description: "Ship it twice. The title is getting long.",
    when: (state) => state.legacy.runs >= 2,
  },
  {
    id: "signedOff",
    name: "Signed off",
    description: "Sign a charter. You did not read all of it.",
    when: (state) => state.stats.chartersSigned >= 1,
  },
  {
    id: "blankPage",
    name: "Blank page",
    description: "Let a layer start with no charter. It did what studios do.",
    when: (state) => state.stats.chartersUnsigned >= 1,
  },
  {
    id: "carryOn",
    name: "Carry-on",
    description: "Start a run with one thing from the last one.",
    when: (state) => state.legacy.keepsake !== "",
  },
  {
    id: "outside",
    name: "Outside",
    description: "Let them go.",
    when: (state) => state.ending !== null,
  },
];
