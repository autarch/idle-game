// Each flag turns on one part of the player's own screen or game. The sim sets them and the UI
// reads them, so this list is the contract between the two. Add new flags here first.
export const FLAGS = [
  "numberFormatting",
  "progressBars",
  "bulkBuy",
  "offlineProgress",
  "achievements",
  "color",
  "juice",
  "graphs",
  "tutorial",
  "dailyBonus",
  "interstitialAds",
  "lootBoxes",
  // Per second rates next to each resource.
  "rates",
  // Pointing at a number at the top shows what it is and what it is made of. See breakdown.ts.
  "tooltips",
  // Times in the log.
  "timestamps",
  // A small badge that says there are no dark patterns here.
  "fairPlay",
  // From here on, phase 2. The panels move into tabs.
  "tabs",
  // A bar with headlines along the edge of the screen.
  "newsTicker",
  // A dark color scheme, and a switch for it.
  "darkMode",
  "settings",
  // A page with everything in state.stats.
  "statistics",
  "hotkeys",
  "sound",
  // Marks one thing on the research list as "Recommended for you". See recommendedResearch().
  "recommended",
  // Shows what the player can research next.
  "roadmap",
  // Each theme shows the prompt that the Generator makes its games from. See themePrompt().
  "prompts",
  // The list of research has no end when scrolled.
  "infiniteScroll",
  // Fake notifications in a corner of the screen.
  "pushNotifications",
  "energy",
  "gemShop",
  // The screen dims by itself and asks if the player is still there.
  "sleepMode",
  // From here on, phase 3. The Write code button is on the page again, and clicks itself.
  "autoClicker",
  // A leaderboard with the player in first place. See leaderboard() in recursion.ts.
  "leaderboard",
  // A clock that shows how long the player has been playing.
  "runTimer",
  // Only in a run after "Ship it": the times of the last run next to this one. See ghostInfo().
  "ghost",
  // The three that make a layer cheaper to run. The page gets coarser, redraws less often, and
  // loses the vowels in its headings.
  "lowResolution",
  "frameSkip",
  "compression",
  // The player's own game has prestige. This is what puts "Ship it" among the last buttons.
  "prestige",
  // Cash is over. Strike it out, and then take it off the screen.
  "cashDead",
] as const;

// Turned on by the story and not by research.
export const STORY_FLAGS = ["cashDead"] as const;

export type FlagId = (typeof FLAGS)[number];
