import { HUMANS } from "../content/factory";
import { THEME_IDS } from "../content/ids";
import {
  FOLDED_PLAYERS_KEPT,
  HIT_SECONDS,
  HITS_PER_SECOND,
  OUTGROWN_AT,
  RIVAL_CHATS_PER_SECOND,
  RIVAL_MIN_PLAYERS,
  RIVAL_STYLES,
} from "../content/rivals";
import { holdAtGate } from "../gates";
import { addLog } from "../log";
import { reached } from "../milestones";
import { newPersonName, newRivalHitName, newRivalName } from "../names";
import { openRivals, rivalStyle } from "../platform";
import { attentionProgress, totalPlayers } from "../rates";
import { happened, pickOne, pickText } from "../rng";
import { type GameState, type Rival, takeId } from "../state";
import { fill, pickLine } from "../text";
import type { System } from "./types";

const words = (rival: Rival) => ({ rival: rival.name, boss: rival.boss });

function addRivals(state: GameState): void {
  const own = totalPlayers(state);
  for (const { id: style, size, lines } of RIVAL_STYLES) {
    const names = state.rivals.map(({ name }) => name);
    const themes = state.rivals.map(({ theme }) => theme);
    const rival: Rival = {
      id: takeId(state),
      name: newRivalName(state, names),
      boss: newPersonName(state),
      style,
      theme: pickOne(
        state,
        THEME_IDS.filter((theme) => !themes.includes(theme)),
      ),
      players: Math.max(RIVAL_MIN_PLAYERS, own * size),
      status: "open",
      hit: null,
      held: 0,
    };
    state.rivals.push(rival);
    addLog(state, fill(lines.arrive, words(rival)));
  }
}

function runRival(state: GameState, rival: Rival, dt: number): void {
  const { growthPerSecond, lines } = rivalStyle(rival);
  const own = totalPlayers(state);
  // They find it harder to grow when nobody has time for them.
  rival.players *= Math.exp(growthPerSecond * (1 - attentionProgress(state)) * dt);
  rival.players = Math.min(rival.players, Math.max(0, HUMANS - own));

  if (own > rival.players * OUTGROWN_AT) {
    const { themes } = state.portfolio;
    themes[rival.theme].players += rival.players * FOLDED_PLAYERS_KEPT;
    holdAtGate(state);
    rival.players = 0;
    rival.status = "folded";
    rival.hit = null;
    state.stats.rivalsFolded += 1;
    addLog(state, fill(lines.folded, words(rival)));
    return;
  }
  if (rival.hit !== null) {
    if (state.time >= rival.hit.until) {
      rival.hit = null;
    }
  } else if (happened(state, HITS_PER_SECOND, dt)) {
    const name = newRivalHitName(state, rival);
    rival.hit = { name, until: state.time + HIT_SECONDS };
    const line = pickLine(state, `rivalHit.${rival.style}`, lines.hit, lines.hit.length);
    addLog(state, fill(line, { ...words(rival), game: name }));
  }
}

export const rivalsSystem: System = {
  id: "rivals",
  needs: "staff",
  run: (state, { dt }) => {
    if (state.phase !== 2 || !reached(state, "rivalsRevealed")) {
      return;
    }
    if (state.rivals.length === 0) {
      addRivals(state);
    }
    for (const rival of openRivals(state)) {
      runRival(state, rival, dt);
    }
    const open = openRivals(state);
    if (open.length > 0 && happened(state, RIVAL_CHATS_PER_SECOND, dt)) {
      // Who talks changes nothing but the log.
      const rival = pickText(state, open);
      const { chat } = rivalStyle(rival).lines;
      const line = pickLine(state, `rivalChat.${rival.style}`, chat, chat.length);
      addLog(state, fill(line, words(rival)));
    }
  },
};
