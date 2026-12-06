import { deserialize, newGame, serialize } from '../sim/state';
import type { GameState } from '../sim/types';

const SAVE_KEY = 'the-two-who-judged:save';

export function loadGame(now: number): { state: GameState } {
  let saved: GameState | null = null;
  try {
    saved = deserialize(localStorage.getItem(SAVE_KEY));
  } catch {
    // Storage blocked (private mode, sandboxed iframe): start fresh.
  }
  if (!saved) return { state: newGame(now) };
  return { state: { ...saved, lastSeen: now } };
}

export function saveGame(state: GameState): void {
  try {
    localStorage.setItem(SAVE_KEY, serialize(state));
  } catch {
    // Ignore: the game still runs without persistence.
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore.
  }
}
