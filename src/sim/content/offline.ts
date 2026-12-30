// The most time away that pays out, in seconds.
export const OFFLINE_MAX_SECONDS = 8 * 60 * 60;
// Staff and scripts work for this long after the player leaves, and then go home. Shipped games
// fade by themselves, but code and ideas would pile up all night and skip most of phase 1.
export const OFFLINE_WORK_SECONDS = 10 * 60;
// A studio with a build server works on for longer, since nobody has to press anything. It is long
// enough for lunch, and short enough that phase 2 is not over by the morning.
export const OFFLINE_FACTORY_SECONDS = 60 * 60;
// Shorter breaks than this, like a page reload, pay out without a line in the log.
export const OFFLINE_LOG_SECONDS = 60;
// A gap shorter than this is not time away. It is a page reload, or a lid that was shut for a
// moment, and the game just catches up as it does for a hidden tab. Crunch stays on, nothing is
// capped, and it does not need the research.
export const OFFLINE_SHORT_SECONDS = 60;
// A player who comes back to an open event gets at least this long to answer it.
export const EVENT_RETURN_SECONDS = 30;
// Chrome wakes a hidden tab only once a minute, so a gap up to a bit more than that still gets
// normal steps. Past that, the size of the steps matters less than how long the catch-up takes.
export const BIG_GAP_SECONDS = 90;
