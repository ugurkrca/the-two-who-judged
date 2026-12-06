import type { GameState } from './types';

export const SAVE_VERSION = 1;

export function newGame(now: number): GameState {
  return {
    version: SAVE_VERSION,
    essence: 0,
    corruption: 0,
    metaLevels: {},
    clearedZones: [],
    lastSeen: now,
  };
}

export function serialize(state: GameState): string {
  return JSON.stringify(state);
}

/** Returns null for missing, corrupt or unknown-version saves. Migrations go here as versions grow. */
export function deserialize(raw: string | null): GameState | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Partial<GameState>;
    if (data.version !== SAVE_VERSION) return null;
    if (typeof data.essence !== 'number' || typeof data.corruption !== 'number') return null;
    if (typeof data.lastSeen !== 'number' || !Array.isArray(data.clearedZones)) return null;
    if (typeof data.metaLevels !== 'object' || data.metaLevels === null) return null;
    return data as GameState;
  } catch {
    return null;
  }
}
