import { LINES_PER_GAME, RELEASES_KEPT, RELEASES_PER_SECOND } from "../content/factory";
import { RATING_DRIFT_PER_SECOND } from "../content/games";
import { THEME_IDS } from "../content/ids";
import {
  FLOOD_DRIFT_PER_SECOND,
  SLOW_WAVE_PERIOD_MAX,
  SLOW_WAVE_PERIOD_MIN,
  WAVE_PERIOD_MAX,
  WAVE_PERIOD_MIN,
} from "../content/themes";
import type { Derived } from "../derived";
import { holdAtGate } from "../gates";
import { newReleaseName } from "../names";
import {
  computeRate,
  dataRate,
  portfolioRatingTarget,
  pullPerLine,
  settledPlayers,
  settleRate,
  targetedThemes,
} from "../platform";
import {
  attention,
  bugShareIn,
  cashPerPlayer,
  factoryRuns,
  fadeRate,
  hoursPerPlayer,
  jobShare,
  storeRate,
  totalPlayers,
} from "../rates";
import { gainCash, gainCompute, gainData } from "../resources";
import { happened, nextRandom, pickText, randomInt } from "../rng";
import { type GameState, takeId } from "../state";
import type { System } from "./types";

const DAY_SECONDS = 24 * 60 * 60;

function openPortfolio(state: GameState): void {
  const { portfolio } = state;
  portfolio.open = true;
  portfolio.rating = portfolioRatingTarget(state);
  THEME_IDS.forEach((id, index) => {
    state.waves[id] = {
      period: randomInt(state, WAVE_PERIOD_MIN, WAVE_PERIOD_MAX),
      // Spread around the circle, so that there is always something in fashion and something out of
      // it, with a bit of luck on top.
      phase: ((index + nextRandom(state)) / THEME_IDS.length + 1) % 1,
      slowPeriod: randomInt(state, SLOW_WAVE_PERIOD_MIN, SLOW_WAVE_PERIOD_MAX),
      slowPhase: nextRandom(state),
    };
  });
}

// Turns the studio's work into games, into the engine, and so on. The share for live ops and bug
// fixing is used up by fadeRate() and bugsFixedRate().
function runFactory(state: GameState, dt: number, derived: Derived): void {
  const { portfolio, resources } = state;
  const work = resources.code;
  resources.code = 0;
  const lines = work * jobShare(state, "newGames");
  const targets = targetedThemes(state);
  const pull = (lines * pullPerLine(state, derived)) / targets.length;
  for (const id of targets) {
    portfolio.themes[id].stock += pull;
    portfolio.themes[id].shipped += lines / LINES_PER_GAME / targets.length;
  }
  portfolio.lines += lines;
  portfolio.engine += work * jobShare(state, "engine") * derived.engineMult;
  portfolio.updates += (work * jobShare(state, "liveOps")) / LINES_PER_GAME;

  if (lines > 0 && happened(state, RELEASES_PER_SECOND, dt)) {
    // Which game gets a name is only for show, so it comes from the stream for words.
    const theme = pickText(state, targets);
    portfolio.recent.push({
      id: takeId(state),
      time: state.time,
      name: newReleaseName(state, theme),
      theme,
    });
    if (portfolio.recent.length > RELEASES_KEPT) {
      portfolio.recent.shift();
    }
  }
}

export const factorySystem: System = {
  id: "factory",
  needs: "staff",
  run: (state, { dt, derived }) => {
    if (state.portfolio.open && factoryRuns(state)) {
      runFactory(state, dt, derived);
    }
  },
};

export const portfolioSystem: System = {
  id: "portfolio",
  run: (state, { dt, derived }) => {
    if (state.phase < 2) {
      return;
    }
    if (!state.portfolio.open) {
      openPortfolio(state);
    }
    const { portfolio, resources, stats } = state;
    stats.hoursPlayed += (totalPlayers(state) * hoursPerPlayer(state) * dt) / DAY_SECONDS;
    if (state.phase > 2) {
      // Nobody comes or goes any more.
      return;
    }

    const kept = Math.exp(-fadeRate(state, derived) * dt);
    const linesKept = portfolio.lines * kept;
    // Old games take their bugs with them, as they did in the garage. bugParts() has the rate.
    resources.bugs *= 1 - bugShareIn(state, portfolio.lines - linesKept);
    portfolio.lines = linesKept;

    const target = portfolioRatingTarget(state, derived);
    portfolio.rating =
      target + (portfolio.rating - target) * Math.exp(-RATING_DRIFT_PER_SECOND * dt);

    const targets = targetedThemes(state);
    const floodKept = Math.exp(-FLOOD_DRIFT_PER_SECOND * dt);
    const settled = settledPlayers(state, derived);
    const playersKept = Math.exp(-settleRate(state, derived) * dt);
    for (const id of THEME_IDS) {
      const theme = portfolio.themes[id];
      theme.stock *= kept;
      const share = targets.includes(id) ? 1 / targets.length : 0;
      theme.flood = share + (theme.flood - share) * floodKept;
      theme.players = settled[id] + (theme.players - settled[id]) * playersKept;
    }
    // Players head for a number under the gate, so this does nothing in a game that was played. It
    // is for a state that was put together by other means, so that the rule has no way around it.
    holdAtGate(state);

    const players = THEME_IDS.reduce((sum, id) => sum + portfolio.themes[id].players, 0);
    gainCash(state, players * cashPerPlayer(state, derived) * dt);
    const store = storeRate(state, derived) * dt;
    stats.storeEarned += store;
    gainCash(state, store);
    stats.peakPlayers = Math.max(stats.peakPlayers, totalPlayers(state));
    stats.mostAttention = Math.max(stats.mostAttention, attention(state));
  },
};

export const dataSystem: System = {
  id: "data",
  needs: "staff",
  run: (state, { dt, derived }) => {
    gainData(state, dataRate(state, derived) * dt);
    // Once there are bots, the sliders decide how much compute is left to keep. See recursion.ts.
    if (!state.recursion.open) {
      gainCompute(state, computeRate(state, derived) * dt);
    }
  },
};
