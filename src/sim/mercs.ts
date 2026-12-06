import mercsJson from '../data/mercs.json';
import type { GameState, Merc, StatEffect } from './types';

export const MERCS = mercsJson as unknown as Merc[];
export const MERC_MAX_LEVEL = 10;
export const trainCost = (m: Merc, level: number) => Math.round(m.cost * 0.4 * 1.45 ** level);

export const getMerc = (id: string) => {
  const m = MERCS.find((x) => x.id === id);
  if (!m) throw new Error(`Unknown merc: ${id}`);
  return m;
};

export const isMercAvailable = (state: GameState, m: Merc) => state.seenScenes.includes(m.unlockScene);

/** Hire once and for good; the new companion takes the place at Aren's side. */
export function hireMerc(state: GameState, id: string): GameState | null {
  const m = getMerc(id);
  if (!isMercAvailable(state, m) || state.mercs.owned.includes(id) || state.essence < m.cost) return null;
  return {
    ...state,
    essence: state.essence - m.cost,
    mercs: { ...state.mercs, owned: [...state.mercs.owned, id], active: id },
  };
}

export function setActiveMerc(state: GameState, id: string | null): GameState {
  if (id && !state.mercs.owned.includes(id)) return state;
  return { ...state, mercs: { ...state.mercs, active: id } };
}

export function trainMerc(state: GameState, id: string): GameState | null {
  const m = getMerc(id);
  const level = state.mercs.levels[id] ?? 0;
  if (!state.mercs.owned.includes(id) || level >= MERC_MAX_LEVEL) return null;
  const cost = trainCost(m, level);
  if (state.essence < cost) return null;
  return {
    ...state,
    essence: state.essence - cost,
    mercs: { ...state.mercs, levels: { ...state.mercs.levels, [id]: level + 1 } },
  };
}

export function activeMerc(state: GameState): Merc | null {
  const id = state.mercs.active;
  return id && state.mercs.owned.includes(id) ? getMerc(id) : null;
}

export function mercEffects(state: GameState): StatEffect[] {
  const m = activeMerc(state);
  if (!m) return [];
  const level = state.mercs.levels[m.id] ?? 0;
  return [
    ...m.effects,
    { stat: 'mercDamage', op: 'add', value: m.attack + m.perLevel * level },
    ...(m.pierce ? [{ stat: 'mercPierce' as const, op: 'add' as const, value: 1 }] : []),
  ];
}
