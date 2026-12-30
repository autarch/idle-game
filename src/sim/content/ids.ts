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
