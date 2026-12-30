// Ids that more than one table needs. They are here, apart from the tables, so that the tables do
// not have to import each other.
export const STAFF_IDS = ["programmer", "designer", "marketer", "qa"] as const;
export type StaffId = (typeof STAFF_IDS)[number];

// The research that a clean studio does without.
export const DARK_PATTERN_IDS = ["dailyBonus", "interstitialAds", "lootBoxes"] as const;
// The script that posts on the forum by itself.
export const SCHEDULED_POSTS_ID = "scheduledPosts";
export const PLEDGE_ID = "fairPlayPledge";
// The research that adds the greed slider. Greed stays where it starts until the player buys it.
export const PRICE_TAGS_ID = "priceTags";
// The ones that come with the platform. A studio that took the pledge does without these too.
export const PLATFORM_DARK_PATTERN_IDS = [
  "pushNotifications",
  "energyTimers",
  "gemShop",
  "sleepMode",
] as const;

export const THEME_IDS = ["cats", "space", "dungeons", "farming", "robots", "swamps"] as const;
export type ThemeId = (typeof THEME_IDS)[number];

// The kinds of pitch that designers come up with. The table is in content/pitches.ts.
export const PITCH_KIND_IDS = ["sequel", "newGenre", "polish", "tieIn", "survey"] as const;
export type PitchKindId = (typeof PITCH_KIND_IDS)[number];

// The ways the Generator offers to run a layer of the stack, once the studios ship themselves. The
// table is in content/charters.ts. Each is also a kind of studio in content/stackShape.ts, so the
// small screen of a layer shows what was signed for it.
export const CHARTER_IDS = ["crunch", "greedy", "clean", "tiny", "hit"] as const;
export type CharterId = (typeof CHARTER_IDS)[number];

// The things that a player who shipped the game can start the next run with. The table is in
// content/keepsakes.ts. A run offers the first few that the player has not had yet, in this order.
export const KEEPSAKE_IDS = ["team", "prices", "trick"] as const;
export type KeepsakeId = (typeof KEEPSAKE_IDS)[number];
