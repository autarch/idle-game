// Where the sliders of phase 3 start. It is in a file of its own because the starting state needs
// it, and the rest of the numbers of phase 3 need the state.
export const SPLIT_START = { games: 30, players: 30, build: 40 } as const;
// The most that one slider may be set to. The shares are scaled to add up to 100, so the sliders
// only ever send small numbers. Anything far past that is a mistake, or somebody trying things.
export const SHARE_MAX = 1_000_000;
