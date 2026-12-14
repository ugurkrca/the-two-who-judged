// The road of the day: one cleared road and one seed per calendar day, the same for
// every player, so a day's gifts and fires come out alike.
import { ZONES } from './content';
import type { GameState } from './types';

/** A small, stable string hash (FNV-1a). */
export function hashString(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** The day's road among the story roads this save has cleared, and its seed. Null before any is cleared. */
export function dailyRoad(state: GameState, day: string): { zoneId: string; seed: number } | null {
  const roads = ZONES.filter((z) => !z.endless && !z.siege && state.clearedZones.includes(z.id));
  if (!roads.length) return null;
  const h = hashString(`road-of-the-day:${day}`);
  return { zoneId: roads[h % roads.length].id, seed: hashString(`seed:${day}`) };
}

/** Today in the player's own calendar, as YYYY-MM-DD. */
export const today = (now = new Date()): string =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
