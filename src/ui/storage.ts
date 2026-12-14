import { deserialize, newGame, sandboxGame, serialize } from '../sim/state';
import type { GameState } from '../sim/types';

const MAIN_KEY = 'the-two-who-judged:save';
const SANDBOX_KEY = 'the-two-who-judged:sandbox';
const MODE_KEY = 'the-two-who-judged:mode';

/** The sandbox keeps its own save, so trying things never touches the real one. */
export function isSandbox(): boolean {
  try {
    return localStorage.getItem(MODE_KEY) === 'sandbox';
  } catch {
    return false;
  }
}
export function setSandbox(on: boolean): void {
  try {
    if (on) localStorage.setItem(MODE_KEY, 'sandbox');
    else localStorage.removeItem(MODE_KEY);
  } catch {
    // ignore
  }
}
const key = () => (isSandbox() ? SANDBOX_KEY : MAIN_KEY);

export function loadGame(now: number): { state: GameState } {
  let saved: GameState | null = null;
  try {
    saved = deserialize(localStorage.getItem(key()));
  } catch {
    // Storage blocked (private mode, sandboxed iframe): start fresh.
  }
  if (!saved) return { state: isSandbox() ? sandboxGame(now) : newGame(now) };
  return { state: { ...saved, lastSeen: now } };
}

export function saveGame(state: GameState): void {
  try {
    localStorage.setItem(key(), serialize(state));
  } catch {
    // Ignore: the game still runs without persistence.
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(key());
  } catch {
    // Ignore.
  }
}

/** The save as a text code to keep or carry to another browser (base64 of the save). */
export function exportSave(state: GameState): string {
  const bytes = new TextEncoder().encode(serialize(state));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

/** Reads a code made by exportSave (or a raw save). Null if it is not a save. */
export function importSave(code: string): GameState | null {
  const text = code.trim();
  try {
    const json = text.startsWith('{') ? text : new TextDecoder().decode(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)));
    return deserialize(json);
  } catch {
    return null;
  }
}
