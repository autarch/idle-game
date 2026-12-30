import { type GameState, type LogKind, takeId } from "./state";

export const LOG_LIMIT = 200;

export function addLog(state: GameState, text: string, kind: LogKind = "event"): void {
  state.log.push({ id: takeId(state), time: state.time, kind, text });
  if (state.log.length > LOG_LIMIT) {
    state.log.splice(0, state.log.length - LOG_LIMIT);
  }
}

// Was one of these lines logged in the last `seconds`? It keeps events that can come and go quickly
// from filling the log.
export function loggedLately(state: GameState, lines: readonly string[], seconds: number): boolean {
  return state.log.some(({ time, text }) => time > state.time - seconds && lines.includes(text));
}
