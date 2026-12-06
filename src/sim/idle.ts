import { ZONES } from './content';
import type { GameState } from './types';

export const OFFLINE_CAP_MS = 8 * 60 * 60 * 1000;

/** Essence per hour from patrolling cleared zones: the best cleared zone counts. */
export function idleRatePerHour(state: GameState): number {
  return ZONES.filter((z) => state.clearedZones.includes(z.id)).reduce(
    (best, z) => Math.max(best, z.idleEssencePerHour),
    0,
  );
}

export interface OfflineGains {
  elapsedMs: number;
  essence: number;
  capped: boolean;
}

export function computeOfflineGains(state: GameState, now: number): OfflineGains {
  const raw = Math.max(0, now - state.lastSeen);
  const elapsedMs = Math.min(raw, OFFLINE_CAP_MS);
  const essence = (idleRatePerHour(state) * elapsedMs) / 3_600_000;
  return { elapsedMs, essence, capped: raw > OFFLINE_CAP_MS };
}

export function applyOfflineGains(state: GameState, now: number): { state: GameState; gains: OfflineGains } {
  const gains = computeOfflineGains(state, now);
  return { gains, state: { ...state, essence: state.essence + gains.essence, lastSeen: now } };
}
