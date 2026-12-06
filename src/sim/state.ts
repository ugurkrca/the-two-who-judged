import type { GameState } from './types';

export const SAVE_VERSION = 2;

export function newGame(now: number): GameState {
  return {
    version: SAVE_VERSION,
    essence: 0,
    corruption: 0,
    metaLevels: {},
    clearedZones: [],
    lastSeen: now,
    seenScenes: [],
  };
}

export function serialize(state: GameState): string {
  return JSON.stringify(state);
}

/** Older save formats are upgraded step by step to the current one. */
function migrate(data: Record<string, unknown>): Record<string, unknown> {
  if (data.version === 1) {
    // v2 added story scenes. A v1 player has already seen the beginning in spirit,
    // but replaying the prologue is harmless, so start with none seen.
    data = { ...data, version: 2, seenScenes: [] };
  }
  return data;
}

/** Returns null for missing, corrupt or unknown-version saves. */
export function deserialize(raw: string | null): GameState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const data = migrate(parsed as Record<string, unknown>) as Partial<GameState>;
    if (data.version !== SAVE_VERSION) return null;
    if (typeof data.essence !== 'number' || typeof data.corruption !== 'number') return null;
    if (typeof data.lastSeen !== 'number' || !Array.isArray(data.clearedZones)) return null;
    if (typeof data.metaLevels !== 'object' || data.metaLevels === null) return null;
    if (!Array.isArray(data.seenScenes)) return null;
    return data as GameState;
  } catch {
    return null;
  }
}
