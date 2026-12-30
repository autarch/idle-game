// What is left of earlier runs after "Ship it". These are in a file of their own, since derive()
// needs them and must not pull in the rest of the endings.

// Each shipped run makes code, cash, ideas, data, compute, and the bots this much faster, as a share.
// Research is paid for with ideas, then data, then compute, so this is also what makes it faster.
export const LEGACY_SPEED_PER_RUN = 0.4;
// Runs after this one add nothing, so that the tenth run is still a game.
export const LEGACY_RUNS_COUNTED = 3;
